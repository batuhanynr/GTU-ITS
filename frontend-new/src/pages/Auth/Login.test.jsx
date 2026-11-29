import { fireEvent, render, screen } from '@testing-library/react';
import Login from './Login';
import authService from '../../services/authService';

vi.mock('react-router-dom', () => ({ useNavigate: () => vi.fn() }));
vi.mock('../../services/authService', () => ({ default: { login: vi.fn() } }));

test('shows a rejected login and keeps the form available for another attempt', async () => {
    authService.login.mockRejectedValue({ error: 'E-posta veya şifre hatalı' });
    render(<Login />);

    fireEvent.change(screen.getByLabelText('E-posta'), { target: { value: 'test@example.org' } });
    fireEvent.change(screen.getByLabelText('Şifre'), { target: { value: 'wrong-password' } });
    fireEvent.click(screen.getByRole('button', { name: 'Giriş' }));

    expect(await screen.findByText('E-posta veya şifre hatalı')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Giriş' })).toBeEnabled();
});

test('shows field errors before sending an invalid login', async () => {
    authService.login.mockClear();
    render(<Login />);
    fireEvent.change(screen.getByLabelText('E-posta'), { target: { value: 'invalid' } });
    fireEvent.click(screen.getByRole('button', { name: 'Giriş' }));
    expect(await screen.findByText('Geçerli bir e-posta adresi giriniz.')).toBeInTheDocument();
    expect(screen.getByText('Şifrenizi giriniz.')).toBeInTheDocument();
    expect(authService.login).not.toHaveBeenCalled();
});
