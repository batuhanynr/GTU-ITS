import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { changeSchema } from '../../forms/schemas';
import { useToast } from '../../hooks/useToast';
import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Header from '../../components/Header';
import authService from '../../services/authService';
import api from '../../services/api';
import './ChangePassword.css';

const ChangePassword = () => {
    const navigate = useNavigate();
    const { register, handleSubmit: submit, formState: { errors } } = useForm({
        resolver: zodResolver(changeSchema),
        defaultValues: {
            currentPassword: '',
            newPassword: '',
            confirmPassword: ''
        },
    });
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);
    const userEmail = authService.getCurrentUser().email;
    const { toast, showToast, dismissToast } = useToast();

    const handleSubmit = async (formData) => {
        setError('');
        setLoading(true);

        try {
            await api.post('/change-password', {
                email: userEmail,
                currentPassword: formData.currentPassword,
                newPassword: formData.newPassword
            });

            // Update local storage to remove requiresPasswordChange flag
            const user = authService.getCurrentUser();
            user.requiresPasswordChange = false;
            localStorage.setItem('user', JSON.stringify(user));

            // Show success message and redirect
            showToast('Şifreniz başarıyla değiştirildi!', 'success');
            setTimeout(() => {
                if (user.role?.name === 'Commission Chair') {
                    navigate('/chair-dashboard');
                } else if (user.role?.name === 'Commission Member') {
                    navigate('/member-dashboard');
                } else {
                    navigate('/dashboard');
                }
            }, 1500);
        } catch (err) {
            console.error('Password change error:', err);
            setError(err.response?.data?.error || 'Şifre değiştirilirken bir hata oluştu');
        } finally {
            setLoading(false);
        }
    };

    return (
        <>
            <Header />
            <div className="change-password-container">
                <div className="change-password-box">
                    <h2>Şifre Değiştirme</h2>
                    <p className="info-text">
                        Güvenliğiniz için ilk girişte geçici şifrenizi değiştirmeniz gerekmektedir.
                    </p>
                    
                    {error && <div className="error-message">{error}</div>}
                    
                    <form noValidate onSubmit={submit(handleSubmit)}>
                        <div className="input-group">
                            <label htmlFor="currentPassword">Mevcut Şifre (Geçici Şifre)</label>
                            <input
                                type="password"
                                id="currentPassword"
                                placeholder="Geçici şifrenizi giriniz"
                                {...register('currentPassword')}
                                aria-invalid={Boolean(errors.currentPassword)}
                                required
                                disabled={loading}
                            />
                                {errors.currentPassword && <span role="alert">{errors.currentPassword.message}</span>}
                        </div>
                        <div className="input-group">
                            <label htmlFor="newPassword">Yeni Şifre</label>
                            <input
                                type="password"
                                id="newPassword"
                                placeholder="Yeni şifrenizi giriniz (en az 6 karakter)"
                                {...register('newPassword')}
                                aria-invalid={Boolean(errors.newPassword)}
                                required
                                disabled={loading}
                            />
                                {errors.newPassword && <span role="alert">{errors.newPassword.message}</span>}
                        </div>
                        <div className="input-group">
                            <label htmlFor="confirmPassword">Yeni Şifre (Tekrar)</label>
                            <input
                                type="password"
                                id="confirmPassword"
                                placeholder="Yeni şifrenizi tekrar giriniz"
                                {...register('confirmPassword')}
                                aria-invalid={Boolean(errors.confirmPassword)}
                                required
                                disabled={loading}
                            />
                                {errors.confirmPassword && <span role="alert">{errors.confirmPassword.message}</span>}
                        </div>
                        <button 
                            type="submit" 
                            className="btn-primary"
                            disabled={loading}
                        >
                            {loading ? 'Değiştiriliyor...' : 'Şifreyi Değiştir'}
                        </button>
                    </form>
                </div>
            </div>

            {/* Toast Notification */}
            {toast.show && (
                <div className={`toast-notification toast-${toast.type}`}>
                    <div className="toast-content">
                        <i className={`fa-solid fa-${
                            toast.type === 'success' ? 'check-circle' :
                            toast.type === 'error' ? 'exclamation-circle' :
                            toast.type === 'warning' ? 'exclamation-triangle' :
                            'info-circle'
                        }`}></i>
                        <span>{toast.message}</span>
                    </div>
                    <button className="toast-close" onClick={dismissToast}>
                        <i className="fa-solid fa-times"></i>
                    </button>
                </div>
            )}
        </>
    );
};

export default ChangePassword;
