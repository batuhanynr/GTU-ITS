import { render, screen, fireEvent, waitFor } from './render';
import Upload from '../pages/shared/UploadInternshipPDF';
import api from '../services/api';

vi.mock('../services/api', () => ({ default: { get: vi.fn(), post: vi.fn() } }));
vi.mock('../services/authService', () => ({ default: { getCurrentUser: () => ({ department: { id: 1 } }), getToken: () => 'token' } }));

const eligibility = (status, threshold) => ({
    status, threshold,
    checks: {
        ects: { completed: 100, status: threshold === 120 ? 'FAIL' : 'PASS' },
        ohs: [{ level: 'I', grade: 'BB', status: 'PASS' }, { level: 'II', grade: null, status: 'REVIEW' }]
    }
});
const file = name => new File(['%PDF'], name, { type: 'application/pdf' });

test('the current student and internship type control the transcript result and save', async () => {
    api.get.mockResolvedValue({ data: [{ id: 1, name: 'Summer' }] });
    api.post.mockImplementation(async (url, body) => {
        if (url.endsWith('/parse-pdf')) {
            return { data: { success: true, data: {
                studentId: '123', studentName: 'Test Student', internshipType: 'STAJ1',
                startDate: '01.07.2026', endDate: '01.08.2026', duration: 20, companyName: 'Test Company'
            } } };
        }
        if (url.endsWith('/transcript/eligibility')) {
            return { data: {
                studentId: body.get('file').name === 'wrong.pdf' ? '456' : '123',
                eligibility: { STAJ1: eligibility('MANUAL_REVIEW', 70), STAJ2: eligibility('NOT_ELIGIBLE', 120) }
            } };
        }
        return { data: { success: true } };
    });
    render(<Upload />);
    await screen.findByText('Summer', { selector: 'option' });
    fireEvent.change(screen.getByLabelText('Staj fişlerini yükle'), { target: { files: [file('staj.pdf')] } });
    await screen.findByDisplayValue('Test Student');
    const input = screen.getByLabelText('Öğrencinin transkript PDF’si');
    fireEvent.change(input, { target: { files: [file('wrong.pdf')] } });
    await screen.findByText('Transkriptteki öğrenci numarası staj kaydıyla eşleşmiyor.');
    fireEvent.click(screen.getByText('Tümünü onayla ve kaydet'));
    await screen.findByText('Hiçbir öğrenci kaydedilemedi!');
    fireEvent.change(input, { target: { files: [file('transcript.pdf')] } });

    const review = await screen.findByLabelText('AKTS ve İSG koşullarının sağlandığını transkriptten doğruladım.');
    fireEvent.click(review);
    const internshipType = screen.getByDisplayValue('Zorunlu staj 1');
    fireEvent.change(internshipType, { target: { value: 'STAJ2' } });
    await screen.findByText('100 / 120');
    expect(screen.queryByLabelText(/AKTS ve İSG koşullarının sağlandığını/)).not.toBeInTheDocument();
    fireEvent.click(screen.getByText('Tümünü onayla ve kaydet'));
    await screen.findByText(/transkriptteki AKTS veya İSG koşulunu karşılamıyor/);
    expect(api.post.mock.calls.some(([url]) => url.endsWith('/create'))).toBe(false);

    fireEvent.change(internshipType, { target: { value: 'STAJ1' } });
    const newReview = await screen.findByLabelText(/AKTS ve İSG koşullarının sağlandığını/);
    expect(newReview).not.toBeChecked();
    fireEvent.click(newReview);
    fireEvent.click(screen.getByText('Tümünü onayla ve kaydet'));
    await waitFor(() => expect(api.post.mock.calls.some(([url]) => url.endsWith('/create'))).toBe(true));
    const [, form] = api.post.mock.calls.find(([url]) => url.endsWith('/create'));
    expect(form.get('transcript').name).toBe('transcript.pdf');
    expect(JSON.parse(form.get('data')).transcriptReviewed).toBe(true);
});
