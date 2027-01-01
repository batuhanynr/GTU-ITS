import { render, screen, fireEvent, waitFor } from './render';
import Upload from '../pages/shared/UploadInternshipPDF';
import api from '../services/api';
vi.mock('../services/api', () => ({ default: { get: vi.fn(), post: vi.fn() } }));
vi.mock('../services/authService', () => ({ default: { getCurrentUser: () => ({ role: { name: 'Commission Chair' } }), getToken: () => 'test-token' } }));
beforeEach(() => { vi.clearAllMocks(); api.get.mockResolvedValue({ data: [] }); });
async function fill() {
    render(<Upload />);
    fireEvent.click(screen.getByText('Dönem ekle'));
    fireEvent.change(screen.getByLabelText('Dönem adı'), { target: { value: 'Summer 2027' } });
    fireEvent.change(screen.getByLabelText('Başlangıç tarihi'), { target: { value: '2027-06-01' } });
    fireEvent.change(screen.getByLabelText('Bitiş tarihi'), { target: { value: '2027-09-01' } });
    fireEvent.click(screen.getAllByText('Dönem ekle')[1]);
}
test('selects the server-created term after a successful save', async () => {
    api.post.mockResolvedValue({ data: { id: 5, name: 'Summer 2027' } });
    await fill();
    await screen.findByText('Dönem başarıyla eklendi!');
    expect(screen.getByLabelText('Dönem seçimi')).toHaveValue('5');
    expect(api.post).toHaveBeenCalledWith(expect.stringContaining('/terms'), expect.objectContaining({ name: 'Summer 2027' }));
});
test('keeps input open when saving fails and does not show success', async () => {
    api.post.mockRejectedValue({ response: { data: { error: 'Duplicate term' } } });
    await fill();
    await screen.findByText('Duplicate term');
    expect(screen.getByLabelText('Dönem adı')).toHaveValue('Summer 2027');
    expect(screen.queryByText('Dönem başarıyla eklendi!')).not.toBeInTheDocument();
});
