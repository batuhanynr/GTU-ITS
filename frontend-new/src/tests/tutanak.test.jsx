import { render, screen, fireEvent, waitFor } from './render';
import Tutanak from '../pages/shared/Tutanak';
import api from '../services/api';
vi.mock('../services/api', () => ({ default: { get: vi.fn(), post: vi.fn() } }));
vi.mock('../services/authService', () => ({ default: { getCurrentUser: () => ({ department: { id: 1 } }) } }));

const row = (id, name, isReported) => ({ id, isReported, grade: 'S', internshipOrder: 'STAJ1', student: { id: String(id), name }, company: { name: 'Örnek' } });
const list = { chair: 'Örnek Başkan', members: ['Üye A', 'Üye B'], internships: [row(1, 'Yeni Öğrenci', false), row(2, 'Eski Öğrenci', true)] };
const mock = data => api.get.mockImplementation(async url => ({ data: url === '/terms' ? [{ id: 7, name: 'Yaz' }] : data }));

beforeEach(() => {
    vi.clearAllMocks();
    mock(list);
    api.post.mockResolvedValue({ data: new Blob(['pdf']) });
    URL.createObjectURL = vi.fn(() => 'blob:tutanak');
    URL.revokeObjectURL = vi.fn();
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
});
afterEach(() => vi.restoreAllMocks());

test('preview sends unreported internships and the chosen meeting date', async () => {
    render(<Tutanak />);
    await screen.findByText('1 staj seçildi');
    fireEvent.change(screen.getByLabelText('Toplantı tarihi'), { target: { value: '2027-01-04' } });
    fireEvent.click(screen.getByText('Önizle'));
    await screen.findByTitle('Tutanak önizlemesi');
    expect(api.post.mock.calls[0][1]).toEqual({ termId: 7, departmentId: 1, meetingDate: '2027-01-04', internshipIds: [1], format: 'pdf', preview: true });
    // An outdated preview must not stay next to a new selection.
    fireEvent.click(screen.getByLabelText('Eski Öğrenci, Staj 1'));
    expect(screen.queryByTitle('Tutanak önizlemesi')).not.toBeInTheDocument();
    fireEvent.click(screen.getByText('Word indir'));
    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(2));
    expect(api.post.mock.calls[1][1]).toMatchObject({ internshipIds: [1, 2], format: 'docx', preview: false });
});

test('a failed PDF shows the server message and keeps the selection', async () => {
    const body = JSON.stringify({ error: 'PDF oluşturulamadı.' });
    // jsdom does not implement Blob.text().
    api.post.mockRejectedValue({ response: { data: Object.assign(new Blob([body]), { text: async () => body }) } });
    render(<Tutanak />);
    await screen.findByText('1 staj seçildi');
    fireEvent.click(screen.getByText('PDF indir'));
    expect(await screen.findByRole('alert')).toHaveTextContent('PDF oluşturulamadı.');
    expect(screen.getByText('1 staj seçildi')).toBeInTheDocument();
});

test('a missing commission member is shown before printing', async () => {
    mock({ ...list, chair: null });
    render(<Tutanak />);
    expect(await screen.findByText(/imza alanı boş kalır/)).toBeInTheDocument();
});
