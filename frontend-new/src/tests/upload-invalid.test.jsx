import { render, screen, fireEvent, waitFor } from './render';
import ChairUpload from '../pages/shared/UploadInternshipPDF';
import MemberUpload from '../pages/shared/UploadInternshipPDF';
import api from '../services/api';
vi.mock('../services/api', () => ({ default: { get: vi.fn(), post: vi.fn() } }));
vi.mock('../services/authService', () => ({ default: { getCurrentUser: () => ({ department: { id: 1 } }), getToken: () => 'token' } }));
test.each([ChairUpload, MemberUpload])('unread fields stay in review and are not submitted', async Component => {
    vi.clearAllMocks();
    api.get.mockResolvedValue({ data: [{ id: 1, name: 'Summer' }] });
    api.post.mockResolvedValue({ data: { success: true, data: { studentId: 'NOT FOUND', studentName: 'Student', internshipType: 'STAJ1',
        startDate: '01.07.2026', endDate: '01.08.2026', duration: 20, companyName: 'Company', contactName: '', contactPosition: '' } } });
    render(<Component />);
    await screen.findByText('Summer', { selector: 'option' });
    fireEvent.change(screen.getByLabelText('Staj fişlerini yükle'), { target: { files: [new File(['%PDF'], 'one.pdf', { type: 'application/pdf' })] } });
    await screen.findByDisplayValue('NOT FOUND');
    fireEvent.click(screen.getByText('Tümünü onayla ve kaydet'));
    await screen.findByText('Hiçbir öğrenci kaydedilemedi!');
    expect(api.post).toHaveBeenCalledTimes(1);
    expect(screen.getByDisplayValue('NOT FOUND')).toBeInTheDocument();
});
