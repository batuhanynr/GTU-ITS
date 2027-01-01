import { t } from '../../i18n';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { loginSchema } from '../../forms/schemas';
import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import ReleaseNotes, { useEnvironment } from '../../components/ReleaseNotes';
import Ribbon from '../../components/Ribbon';
import { ArrowRight, Eye, EyeOff, GraduationCap } from 'lucide-react';
import authService from '../../services/authService';
import './Login.css';

const Login = () => {
    const navigate = useNavigate();
    const environment = useEnvironment();
    const { register, handleSubmit: submit, formState: { errors } } = useForm({
        resolver: zodResolver(loginSchema),
        defaultValues: {
            email: '',
            password: ''
        },
    });
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);
    const [showPassword, setShowPassword] = useState(false);

    const handleSubmit = async (formData) => {
        setError('');
        setLoading(true);

        try {
            const response = await authService.login(formData.email, formData.password);

            
            // Check if user needs to change password
            if (response.user.requiresPasswordChange) {
                navigate('/personel/sifre-degistir');
            } else {
                // Redirect based on role
                if (response.user.role?.name === 'Commission Chair') {
                    navigate('/personel/baskan');
                } else if (response.user.role?.name === 'Commission Member') {
                    navigate('/personel/uye');
                } else {
                    navigate('/personel/yonetim');
                }
            }
        } catch (err) {
            console.error('Login error:', err);
            setError(err.error || t('loginFailed'));
        } finally {
            setLoading(false);
        }
    };

    return (
        <main className="entry">
            <section className="entry-brand">
                <div className="entry-brand-heading">
                    <img src="/gtu-logo.png" alt={t('universityLogo')} />
                    <ReleaseNotes environment={environment} />
                </div>
                <h1>Staj Takip<br />Sistemi</h1>
                <Ribbon />
            </section>
            <div className="entry-form">
                <div className="login-box">
                    <h2>Personel girişi</h2>
                    
                    {error && <div role="alert" className="error-message">{error}</div>}
                    
                    <form aria-busy={loading} noValidate onSubmit={submit(handleSubmit)}>
                        <div className="input-group">
                            <label htmlFor="email">{t('email')}</label>
                            <input
                                type="email"
                                id="email" autoComplete="username"
                                placeholder={t('emailHint')}
                                {...register('email')}
                                aria-invalid={Boolean(errors.email)}
                                required
                                disabled={loading}
                            />
                                {errors.email && <span role="alert">{errors.email.message}</span>}
                        </div>
                        <div className="input-group">
                            <label htmlFor="password">{t('password')}</label>
                            <div className="password-field">
                                <input
                                    type={showPassword ? 'text' : 'password'}
                                    id="password" autoComplete="current-password"
                                    placeholder={t('passwordHint')}
                                    {...register('password')}
                                    aria-invalid={Boolean(errors.password)}
                                    required
                                    disabled={loading}
                                />
                                <button
                                    type="button"
                                    className="password-toggle"
                                    onClick={() => setShowPassword(value => !value)}
                                    aria-label={showPassword ? t('hidePassword') : t('showPassword')}
                                    disabled={loading}
                                >
                                    {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
                                </button>
                            </div>
                            {errors.password && <span role="alert">{errors.password.message}</span>}
                        </div>
                        <div className="forgot-password">
                            <a href="/personel/sifremi-unuttum">{t('forgotPassword')}</a>
                        </div>
                        <button
                            type="submit"
                            className="login-button"
                            disabled={loading}
                        >
                            {loading
                                ? t('signingIn')
                                : <>{t('login')} <ArrowRight size={19} aria-hidden /></>}
                        </button>
                    </form>
                    <section className="pilot-links"><a href="/ogrenci"><GraduationCap /> Öğrenci girişi <ArrowRight /></a></section>
                    {import.meta.env.DEV && import.meta.env.VITE_PILOT === 'true' && (
                        <section className="pilot-links">
                            <h3>Pilot ekranları</h3>
                            <a href="/pilot"><GraduationCap /> Örnek öğrenci <ArrowRight /></a>
                            {import.meta.env.VITE_DEMO_PASSWORD && (
                                <div>{[['Komisyon', 'ceng_chair'], ['Üye', 'ceng_member1'], ['Yönetici', 'admin1']].map(([role, account]) =>
                                    <button type="button" key={account} disabled={loading}
                                        onClick={() => handleSubmit({ email: account + '@example.com', password: import.meta.env.VITE_DEMO_PASSWORD })}>
                                        {role}
                                    </button>)}</div>
                            )}
                        </section>
                    )}
                </div>
            </div>
        </main>
    );
};

export default Login;
