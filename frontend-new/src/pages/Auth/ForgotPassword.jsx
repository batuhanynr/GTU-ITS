import { t } from '../../i18n';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { resetSteps } from '../../forms/schemas';
import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Header from '../../components/Header';
import authService from '../../services/authService';
import './ForgotPassword.css';

const ForgotPassword = () => {
    const navigate = useNavigate();
    // Step 1: Email, Step 2: Code, Step 3: New Password
    const [step, setStep] = useState(1); 
    
    const { register, handleSubmit: submit, formState: { errors }, watch } = useForm({
        resolver: zodResolver(resetSteps[step - 1]),
        defaultValues: {
            email: '',
            code: '',
            newPassword: '',
            confirmPassword: ''
        },
    });
    
    const [error, setError] = useState('');
    const [success, setSuccess] = useState('');
    const [loading, setLoading] = useState(false);

    // Step 1: Send Email with Code
    const handleEmailSubmit = async (formData) => {
        setError('');
        
        setLoading(true);
        try {
            await authService.forgotPassword(formData.email);
            setSuccess(t('codeSent'));
            setStep(2); // Move to code verification
        } catch (err) {
            setError(err.error || t('tryAgain'));
        } finally {
            setLoading(false);
        }
    };

    // Step 2: Verify Code
    const handleCodeSubmit = async (formData) => {
        setError('');

        setLoading(true);
        try {
            await authService.verifyResetCode(formData.email, formData.code);
            setSuccess(t('codeVerified'));
            setStep(3); // Move to password reset
        } catch (err) {
            setError(err.error || t('badCode'));
        } finally {
            setLoading(false);
        }
    };

    // Step 3: Set New Password
    const handlePasswordSubmit = async (formData) => {
        setError('');

        setLoading(true);
        try {
            await authService.resetPasswordSecure(formData.email, formData.code, formData.newPassword);
            setSuccess(t('resetComplete'));
            setTimeout(() => {
                navigate('/personel');
            }, 3000);
        } catch (err) {
            console.error('Password reset error:', err);
            setError(err.error || t('resetFailed'));
        } finally {
            setLoading(false);
        }
    };

    const handleBackToLogin = () => {
        navigate('/personel');
    };

    return (
        <>
            <Header />
            <div className="forgot-password-container">
                <div className="forgot-password-box">
                    <h2>{t('resetPassword')}</h2>
                    
                    {error && <div className="error-message">{error}</div>}
                    {success && <div className="success-message">{success}</div>}
                    
                    {/* STEP 1: Email Input */}
                    {step === 1 && (
                        <>
                            <p className="reset-info">{t('resetInstructions')}</p>
                            <form key="handleEmailSubmit" noValidate onSubmit={submit(handleEmailSubmit)}>
                                <div className="input-group">
                                    <label htmlFor="email">{t('email')}</label>
                                    <input
                                        type="email"
                                        id="email"
                                        placeholder={t('emailExample')}
                                        {...register('email')}
                                        aria-invalid={Boolean(errors.email)}
                                        required
                                        disabled={loading}
                                    />
                                {errors.email && <span role="alert">{errors.email.message}</span>}
                                </div>
                                <button type="submit" className="btn-primary" disabled={loading}>
                                    {loading ? t('sending') : t('sendCode')}
                                </button>
                                <div className="back-to-login">
                                    <a href="#!" onClick={handleBackToLogin}>{t('returnToLogin')}</a>
                                </div>
                            </form>
                        </>
                    )}

                    {/* STEP 2: Code Input */}
                    {step === 2 && (
                        <>
                            <p className="reset-info">{t('please')}<strong>{watch('email')}</strong>{t('codeSentTo')}</p>
                            <form key="handleCodeSubmit" noValidate onSubmit={submit(handleCodeSubmit)}>
                                <div className="input-group">
                                    <label htmlFor="code">{t('verificationCode')}</label>
                                    <input
                                        type="text"
                                        id="code"
                                        maxLength="6"
                                        placeholder="123456"
                                        {...register('code')}
                                        aria-invalid={Boolean(errors.code)}
                                        required
                                        disabled={loading}
                                        style={{ letterSpacing: '2px', fontSize: '1.2rem', textAlign: 'center' }}
                                    />
                                {errors.code && <span role="alert">{errors.code.message}</span>}
                                </div>
                                <button type="submit" className="btn-primary" disabled={loading}>
                                    {loading ? t('verifying') : t('confirmCode')}
                                </button>
                                <div className="back-to-login">
                                    <a href="#!" onClick={() => setStep(1)}>{t('changeEmail')}</a>
                                </div>
                            </form>
                        </>
                    )}

                    {/* STEP 3: New Password */}
                    {step === 3 && (
                        <>
                            <p className="reset-info">{t('choosePassword')}</p>
                            <form key="handlePasswordSubmit" noValidate onSubmit={submit(handlePasswordSubmit)}>
                                <div className="input-group">
                                    <label htmlFor="newPassword">{t('newPassword')}</label>
                                    <input
                                        type="password"
                                        id="newPassword"
                                        placeholder={t('newPasswordHint')}
                                        {...register('newPassword')}
                                        aria-invalid={Boolean(errors.newPassword)}
                                        required
                                        disabled={loading}
                                    />
                                {errors.newPassword && <span role="alert">{errors.newPassword.message}</span>}
                                </div>
                                <div className="input-group">
                                    <label htmlFor="confirmPassword">{t('repeatPassword')}</label>
                                    <input
                                        type="password"
                                        id="confirmPassword"
                                        placeholder={t('repeatPasswordHint')}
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
                                    {loading ? t('saving') : t('changePassword')}
                                </button>
                            </form>
                        </>
                    )}
                </div>
            </div>
        </>
    );
};

export default ForgotPassword;
