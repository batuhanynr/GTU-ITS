import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { loginSchema } from '../../forms/schemas';
import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Header from '../../components/Header';
import authService from '../../services/authService';
import './Login.css';

const Login = () => {
    const navigate = useNavigate();
    const { register, handleSubmit: submit, formState: { errors } } = useForm({
        resolver: zodResolver(loginSchema),
        defaultValues: {
            email: '',
            password: ''
        },
    });
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);

    const handleSubmit = async (formData) => {
        setError('');
        setLoading(true);

        try {
            const response = await authService.login(formData.email, formData.password);
            console.log('Login successful:', response);
            
            // Check if user needs to change password
            if (response.user.requiresPasswordChange) {
                navigate('/change-password');
            } else {
                // Redirect based on role
                if (response.user.role?.name === 'Commission Chair') {
                    navigate('/chair-dashboard');
                } else if (response.user.role?.name === 'Commission Member') {
                    navigate('/member-dashboard');
                } else {
                    navigate('/dashboard');
                }
            }
        } catch (err) {
            console.error('Login error:', err);
            setError(err.error || 'Giriş yapılırken bir hata oluştu');
        } finally {
            setLoading(false);
        }
    };

    const handleForgotPassword = () => {
        navigate('/forgot-password');
    };

    return (
        <>
            <Header />
            <div className="login-container">
                <h1 className="system-title">Staj Takip Sistemi</h1>
                <div className="login-box">
                    <h2>Giriş Yap</h2>
                    
                    {error && <div className="error-message">{error}</div>}
                    
                    <form noValidate onSubmit={submit(handleSubmit)}>
                        <div className="input-group">
                            <label htmlFor="email">E-posta</label>
                            <input
                                type="email"
                                id="email"
                                placeholder="E-posta adresinizi giriniz"
                                {...register('email')}
                                aria-invalid={Boolean(errors.email)}
                                required
                                disabled={loading}
                            />
                                {errors.email && <span role="alert">{errors.email.message}</span>}
                        </div>
                        <div className="input-group">
                            <label htmlFor="password">Şifre</label>
                            <input
                                type="password"
                                id="password"
                                placeholder="Şifrenizi giriniz"
                                {...register('password')}
                                aria-invalid={Boolean(errors.password)}
                                required
                                disabled={loading}
                            />
                                {errors.password && <span role="alert">{errors.password.message}</span>}
                        </div>
                        <div className="forgot-password">
                            <a href="#!" onClick={handleForgotPassword}>Şifremi unuttum</a>
                        </div>
                        <button 
                            type="submit" 
                            className="login-button"
                            disabled={loading}
                        >
                            {loading ? 'Giriş yapılıyor...' : 'Giriş'}
                        </button>
                    </form>
                </div>
                {(window.location.hostname === 'gtu-its.com.tr' || import.meta.env.VITE_STAGING === 'true') &&
                    <p className="login-environment">Staging ortamı</p>}
            </div>
        </>
    );
};

export default Login;
