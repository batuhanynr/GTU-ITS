import { t } from '../../i18n';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { memberSchema } from '../../forms/schemas';
import { useQuery, useQueryClient, useMutation } from '@tanstack/react-query';
import { useToast } from '../../hooks/useToast';
import React, { useState } from 'react';
import api from '../../services/api';
import authService from '../../services/authService';
import './AddCommissionMember.css';


const AddCommissionMember = () => {
    const { register, handleSubmit: submit, formState: { errors }, reset } = useForm({
        resolver: zodResolver(memberSchema),
        defaultValues: {
            firstName: '',
            lastName: '',
            email: '',
            temporaryPassword: ''
        },
    });
    const [loading, setLoading] = useState(false);
    const [actionError, setError] = useState('');
    const [success, setSuccess] = useState('');
    const { toast, showToast, dismissToast } = useToast();
    const [confirmDialog, setConfirmDialog] = useState({ show: false, message: '', onConfirm: null });

    const showConfirm = (message, onConfirm) => {
        setConfirmDialog({ show: true, message, onConfirm });
    };

    const department = authService.getCurrentUser()?.department?.id;
    const client = useQueryClient();
    const { data: currentMembers = [], isError } = useQuery({
        queryKey: ['members', department], enabled: Boolean(department),
        queryFn: async () => (await api.get(`/department-members/${department}`)).data,
    });
    const refreshMembers = () => Promise.all([
        client.invalidateQueries({ queryKey: ['members', department] }),
        client.invalidateQueries({ queryKey: ['commission-status'] }),
    ]);
    const { mutateAsync: createMember } = useMutation({
        mutationFn: data => api.post('/create-commission-member', data), onSuccess: refreshMembers,
    });
    const { mutateAsync: removeMember } = useMutation({
        mutationFn: id => api.delete(`/remove-commission-member/${id}`), onSuccess: refreshMembers,
    });
    const error = actionError || (!department && t('noDepartment')) ||
        (isError && t('membersFailed'));

    const handleRemoveMember = async (memberId) => {
        showConfirm(t('confirmRemoveMember'), async () => {
            setLoading(true);
            setError('');
            setSuccess('');

            try {
                await removeMember(memberId);
                showToast(t('memberRemoved'), 'success');
            } catch (error) {
                console.error('Error removing member:', error);
                showToast(error.response?.data?.error || t('removeMemberFailed'), 'error');
            } finally {
                setLoading(false);
            }
        });
    };

    const handleSubmit = async (formData) => {
        setLoading(true);
        setError('');
        setSuccess('');

        try {
            const user = authService.getCurrentUser();
            if (!user || !user.department) {
                setError(t('noDepartment'));
                setLoading(false);
                return;
            }

            const response = await createMember({
                departmentId: user.department.id,
                firstName: formData.firstName,
                lastName: formData.lastName,
                email: formData.email,
                temporaryPassword: formData.temporaryPassword
            });

            showToast(response.data.message || t('memberAdded'), 'success');
            reset();
        } catch (error) {
            console.error('Error creating member:', error);
            showToast(error.response?.data?.error || t('addMemberFailed'), 'error');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div>
            <h2>{t('addMember')}</h2>
            <p>{t('manageMembers')}</p>

            <div className="content-layout">
                {/* Left Side - Form */}
                <div className="form-container-card">
                    <h3>{t('newMemberForm')}</h3>

                    {error && <div className="error-message">{error}</div>}
                    {success && <div className="success-message">{success}</div>}

                    <form noValidate className="formatted-form" onSubmit={submit(handleSubmit)}>
                        <div className="form-group">
                            <label htmlFor="firstName">{t('firstName')}</label>
                            <input
                                type="text"
                                id="firstName"
                                placeholder={t('exampleMemberFirst')}
                                {...register('firstName')}
                                aria-invalid={Boolean(errors.firstName)}
                                required
                                disabled={loading}
                            />
                                {errors.firstName && <span role="alert">{errors.firstName.message}</span>}
                        </div>

                        <div className="form-group">
                            <label htmlFor="lastName">{t('lastName')}</label>
                            <input
                                type="text"
                                id="lastName"
                                placeholder={t('exampleMemberLast')}
                                {...register('lastName')}
                                aria-invalid={Boolean(errors.lastName)}
                                required
                                disabled={loading}
                            />
                                {errors.lastName && <span role="alert">{errors.lastName.message}</span>}
                        </div>

                        <div className="form-group">
                            <label htmlFor="email">{t('emailLabel')}</label>
                            <input
                                type="email"
                                id="email"
                                placeholder={t('exampleMemberEmail')}
                                {...register('email')}
                                aria-invalid={Boolean(errors.email)}
                                required
                                disabled={loading}
                            />
                                {errors.email && <span role="alert">{errors.email.message}</span>}
                        </div>

                        <div className="form-group">
                            <label htmlFor="temporaryPassword">{t('temporaryPassword')}</label>
                            <input
                                type="password"
                                id="temporaryPassword"
                                placeholder={t('chooseTemporaryPassword')}
                                {...register('temporaryPassword')}
                                aria-invalid={Boolean(errors.temporaryPassword)}
                                required
                                disabled={loading}
                            />
                                {errors.temporaryPassword && <span role="alert">{errors.temporaryPassword.message}</span>}
                        </div>

                        <button 
                            type="submit" 
                            className="btn-submit"
                            disabled={loading}
                        >
                            <i className="fa-solid fa-user-plus"></i>
                            {loading ? t('savingAction') : t('saveMember')}
                        </button>
                    </form>
                </div>

                {/* Right Side - Current Members */}
                <div className="table-container-card">
                    <h3>{t('currentMembers')}</h3>
                    <p>{t('memberLimit')}</p>

                    {currentMembers.length === 0 ? (
                        <div className="info-bar">
                            <i className="fa-solid fa-circle-info"></i>{t('noMembers')}</div>
                    ) : (
                        <table className="styled-table stack">
                            <thead>
                                <tr>
                                    <th>{t('fullName')}</th>
                                    <th>{t('email')}</th>
                                    <th>{t('action')}</th>
                                </tr>
                            </thead>
                            <tbody>
                                {currentMembers.map(member => (
                                    <tr key={member.id}>
                                        <td><strong>{member.name}</strong></td>
                                        <td>{member.email}</td>
                                        <td>
                                            <button 
                                                className="btn-sil" 
                                                onClick={() => handleRemoveMember(member.id)}
                                                disabled={loading}
                                            >
                                                <i className="fa-solid fa-trash"></i>{t('removeAction')}</button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    )}

                    {currentMembers.length >= 2 && (
                        <div className="warning-message" style={{ marginTop: '15px' }}>
                            <i className="fa-solid fa-exclamation-triangle"></i>{t('maxMembers')}</div>
                    )}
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

            {/* Confirm Dialog */}
            {confirmDialog.show && (
                <div className="modal-overlay" onClick={() => setConfirmDialog({ show: false, message: '', onConfirm: null })}>
                    <div className="confirm-dialog" onClick={(e) => e.stopPropagation()}>
                        <div className="confirm-header">
                            <i className="fa-solid fa-question-circle"></i>
                            <h3>{t('confirmation')}</h3>
                        </div>
                        <div className="confirm-body">
                            <p>{confirmDialog.message}</p>
                        </div>
                        <div className="confirm-footer">
                            <button 
                                className="btn-modal-cancel" 
                                onClick={() => setConfirmDialog({ show: false, message: '', onConfirm: null })}
                            >{t('cancel')}</button>
                            <button 
                                className="btn-modal-confirm btn-confirm-danger" 
                                onClick={() => {
                                    confirmDialog.onConfirm();
                                    setConfirmDialog({ show: false, message: '', onConfirm: null });
                                }}
                            >
                                <i className="fa-solid fa-check"></i>{t('confirmAction')}</button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default AddCommissionMember;
