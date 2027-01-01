import { render, screen, fireEvent, waitFor, cleanup } from './render';
import ChairUpload from '../pages/shared/UploadInternshipPDF';
import MemberUpload from '../pages/shared/UploadInternshipPDF';
import api from '../services/api';
vi.mock('../services/api', () => ({ default: { get: vi.fn(), post: vi.fn() } }));
vi.mock('../services/authService', () => ({ default: { getCurrentUser: () => ({ department: { id: 1 } }), getToken: () => 'test-token' } }));
const eligible = {
    status: 'ELIGIBLE', threshold: 70,
    checks: { ects: { completed: 90, status: 'PASS' }, ohs: [{ level: 'I', grade: 'BB', status: 'PASS' }] }
};
const saved = () => api.post.mock.calls.filter(([url]) => url.endsWith('/create')).map(([, form]) => JSON.parse(form.get('data')).studentId);
async function upload(Component, failSecond = false) {
    let parsed = 0;
    api.get.mockResolvedValue({ data: [{ id: 1, name: 'Summer' }] });
    api.post.mockImplementation(async (url, form) => {
        if (url.endsWith('/parse-pdf')) {
            parsed++;
            return { data: { success: true, data: { studentId: String(parsed), studentName: `Student ${parsed}`,
                internshipType: 'STAJ1', startDate: '01.07.2026', endDate: '01.08.2026', duration: 20,
                companyName: 'Company', contactName: '', contactPosition: '' } } };
        }
        if (url.endsWith('/transcript/eligibility')) {
            const studentId = form.get('file').name.split('.')[0];
            return { data: { studentId, eligibility: { STAJ1: eligible } } };
        }
        if (failSecond && JSON.parse(form.get('data')).studentId === '2') throw new Error('Save failed');
        return { data: { success: true } };
    });
    render(<Component />);
    await screen.findByText('Summer', { selector: 'option' });
    fireEvent.change(screen.getByLabelText('Staj Fişlerini Yükle'), { target: { files: [
        new File(['%PDF'], 'one.pdf', { type: 'application/pdf' }), new File(['%PDF'], 'two.pdf', { type: 'application/pdf' })
    ] } });
    await screen.findByDisplayValue('Student 1');
    for (const id of ['1', '2']) {
        fireEvent.change(screen.getByLabelText('Öğrencinin transkript PDF’si'), {
            target: { files: [new File(['%PDF'], `${id}.pdf`, { type: 'application/pdf' })] }
        });
        await screen.findByText(`${id}.pdf`);
        if (id === '1') fireEvent.click(screen.getByText('İleri'));
    }
    fireEvent.click(screen.getByText('Geri'));
}
afterEach(() => { cleanup(); vi.clearAllMocks(); });
describe.each([['chair', ChairUpload], ['member', MemberUpload]])('%s upload', (_, Component) => {
    test('a rejected record is excluded from save all', async () => {
        await upload(Component);
        fireEvent.click(screen.getByText('Reddet'));
        fireEvent.click(screen.getByText('Onayla'));
        await screen.findByDisplayValue('Student 2');
        fireEvent.click(screen.getByText('Tümünü Onayla ve Kaydet'));
        await waitFor(() => expect(saved()).toEqual(['2']));
        await screen.findByText('Adım 1: Staj Belgelerini Yükle');
    });
    test('retry submits only failed records', async () => {
        await upload(Component, true);
        fireEvent.click(screen.getByText('Tümünü Onayla ve Kaydet'));
        await waitFor(() => expect(screen.getByDisplayValue('Student 2')).toBeInTheDocument());
        api.post.mockResolvedValue({ data: { success: true } });
        fireEvent.click(screen.getByText('Tümünü Onayla ve Kaydet'));
        await screen.findByText('Adım 1: Staj Belgelerini Yükle');
        expect(saved()).toEqual(['1', '2', '2']);
    });
});

test('keeps each student’s edits and PDF when switching records', async () => {
    await upload(ChairUpload);
    fireEvent.change(screen.getByDisplayValue('Company'), { target: { value: 'First company' } });
    fireEvent.click(screen.getByRole('button', { name: 'İleri' }));
    fireEvent.change(screen.getByDisplayValue('Company'), { target: { value: 'Second company' } });
    fireEvent.click(screen.getByRole('button', { name: 'Geri' }));
    expect(screen.getByDisplayValue('First company')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Tümünü Onayla ve Kaydet' }));
    await screen.findByText('Adım 1: Staj Belgelerini Yükle');
    const records = api.post.mock.calls.filter(([url]) => url.endsWith('/create'));
    expect(records.map(([, form]) => [
        JSON.parse(form.get('data')).companyName, form.get('file').name, form.get('transcript').name
    ])).toEqual([['First company', 'one.pdf', '1.pdf'], ['Second company', 'two.pdf', '2.pdf']]);
});
