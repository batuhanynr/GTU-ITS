import { render, screen, fireEvent } from '@testing-library/react';
import ForgotPassword from './ForgotPassword';
import authService from '../../services/authService';
vi.mock('react-router-dom', () => ({ useNavigate: () => vi.fn() }));
vi.mock('../../components/Header', () => ({ default: () => null }));
vi.mock('../../services/authService', () => ({ default: { forgotPassword: vi.fn() } }));
test('mail errors keep the user on the email step', async () => {
    authService.forgotPassword.mockRejectedValue({ error: 'E-posta gönderilemedi.' });
    render(<ForgotPassword />);
    fireEvent.change(screen.getByPlaceholderText('ornek@gtu.edu.tr'), { target: { value: 'student@example.org' } });
    fireEvent.submit(screen.getByText('Kod gönder').closest('form'));
    await screen.findByText('E-posta gönderilemedi.');
    expect(screen.getByText('Kod gönder')).toBeInTheDocument();
    expect(screen.queryByLabelText('Doğrulama kodu')).not.toBeInTheDocument();
    expect(screen.queryByText('Doğrulama kodu e-posta adresinize gönderildi.')).not.toBeInTheDocument();
});
