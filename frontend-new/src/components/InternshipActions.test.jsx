import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import InternshipActions from './InternshipActions';
import axios from 'axios';
import authService from '../services/authService';
vi.mock('axios', () => ({ default: { put: vi.fn(), delete: vi.fn() } }));
vi.mock('../services/authService', () => ({ default: { getCurrentUser: vi.fn(), getToken: () => 'test-token' } }));
const internship = { id: 42, company: 'Old company', startDate: '2026-07-01', endDate: '2026-08-01', durationDays: 20 };
beforeEach(() => {
    vi.clearAllMocks();
    authService.getCurrentUser.mockReturnValue({ role: { name: 'Commission Chair' } });
});
test('edits the selected internship and refreshes the list', async () => {
    const refresh = vi.fn();
    axios.put.mockResolvedValue({});
    render(<InternshipActions internship={internship} onSaved={refresh} />);
    fireEvent.click(screen.getByText('Düzenle'));
    fireEvent.change(screen.getByLabelText('Kurum'), { target: { value: 'Correct company' } });
    fireEvent.submit(screen.getByRole('form'));
    await waitFor(() => expect(refresh).toHaveBeenCalledTimes(1));
    expect(axios.put).toHaveBeenCalledWith(expect.stringContaining('/internship/42'), expect.objectContaining({ companyName: 'Correct company', durationDays: 20 }), expect.any(Object));
});
test('cancelled deletion sends no request', () => {
    vi.spyOn(window, 'confirm').mockReturnValue(false);
    render(<InternshipActions internship={internship} onSaved={vi.fn()} />);
    fireEvent.click(screen.getByText('Sil'));
    expect(axios.delete).not.toHaveBeenCalled();
    window.confirm.mockRestore();
});
test('members can edit but cannot delete', () => {
    authService.getCurrentUser.mockReturnValue({ role: { name: 'Commission Member' } });
    render(<InternshipActions internship={internship} onSaved={vi.fn()} />);
    expect(screen.getByText('Düzenle')).toBeInTheDocument();
    expect(screen.queryByText('Sil')).not.toBeInTheDocument();
});
