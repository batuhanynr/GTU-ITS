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
    const error = actionError || (!department && 'Kullanıcı bölümü bulunamadı.') ||
        (isError && 'Komisyon üyeleri yüklenirken hata oluştu.');

    const handleRemoveMember = async (memberId) => {
        showConfirm('Bu komisyon üyesini kaldırmak istediğinizden emin misiniz?', async () => {
            setLoading(true);
            setError('');
            setSuccess('');

            try {
                await removeMember(memberId);
                showToast('Komisyon üyesi başarıyla kaldırıldı.', 'success');
            } catch (error) {
                console.error('Error removing member:', error);
                showToast(error.response?.data?.error || 'Üye kaldırılırken hata oluştu.', 'error');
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
                setError('Kullanıcı bölümü bulunamadı.');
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

            showToast(response.data.message || 'Komisyon üyesi başarıyla eklendi!', 'success');
            reset();
        } catch (error) {
            console.error('Error creating member:', error);
            showToast(error.response?.data?.error || 'Üye eklenirken hata oluştu.', 'error');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div>
            <h2>Komisyon Üyesi Ekleme</h2>
            <p>Yeni komisyon üyelerini atayın veya mevcut üyeleri yönetin.</p>

            <div className="content-layout">
                {/* Left Side - Form */}
                <div className="form-container-card">
                    <h3>Yeni Üye Ekleme Formu</h3>

                    {error && <div className="error-message">{error}</div>}
                    {success && <div className="success-message">{success}</div>}

                    <form noValidate className="formatted-form" onSubmit={submit(handleSubmit)}>
                        <div className="form-group">
                            <label htmlFor="firstName">İsim:</label>
                            <input
                                type="text"
                                id="firstName"
                                placeholder="Örn: Ali"
                                {...register('firstName')}
                                aria-invalid={Boolean(errors.firstName)}
                                required
                                disabled={loading}
                            />
                                {errors.firstName && <span role="alert">{errors.firstName.message}</span>}
                        </div>

                        <div className="form-group">
                            <label htmlFor="lastName">Soyisim:</label>
                            <input
                                type="text"
                                id="lastName"
                                placeholder="Örn: Yılmaz"
                                {...register('lastName')}
                                aria-invalid={Boolean(errors.lastName)}
                                required
                                disabled={loading}
                            />
                                {errors.lastName && <span role="alert">{errors.lastName.message}</span>}
                        </div>

                        <div className="form-group">
                            <label htmlFor="email">E-posta:</label>
                            <input
                                type="email"
                                id="email"
                                placeholder="Örn: ali.yilmaz@gtu.edu.tr"
                                {...register('email')}
                                aria-invalid={Boolean(errors.email)}
                                required
                                disabled={loading}
                            />
                                {errors.email && <span role="alert">{errors.email.message}</span>}
                        </div>

                        <div className="form-group">
                            <label htmlFor="temporaryPassword">Geçici Şifre:</label>
                            <input
                                type="password"
                                id="temporaryPassword"
                                placeholder="Geçici şifre belirleyin"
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
                            {loading ? ' Kaydediliyor...' : ' Üyeyi Kaydet'}
                        </button>
                    </form>
                </div>

                {/* Right Side - Current Members */}
                <div className="table-container-card">
                    <h3>Mevcut Komisyon Üyeleri</h3>
                    <p>Her bölümde en fazla 2 üye bulunabilir.</p>

                    {currentMembers.length === 0 ? (
                        <div className="info-bar">
                            <i className="fa-solid fa-circle-info"></i>
                            Bu bölümde henüz komisyon üyesi atanmamış.
                        </div>
                    ) : (
                        <table className="styled-table">
                            <thead>
                                <tr>
                                    <th>İsim Soyisim</th>
                                    <th>E-posta</th>
                                    <th>İşlem</th>
                                </tr>
                            </thead>
                            <tbody>
                                {currentMembers.map(member => (
                                    <tr key={member.id}>
                                        <td>{member.name}</td>
                                        <td>{member.email}</td>
                                        <td>
                                            <button 
                                                className="btn-sil" 
                                                onClick={() => handleRemoveMember(member.id)}
                                                disabled={loading}
                                            >
                                                <i className="fa-solid fa-trash"></i> Sil
                                            </button>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    )}

                    {currentMembers.length >= 2 && (
                        <div className="warning-message" style={{ marginTop: '15px' }}>
                            <i className="fa-solid fa-exclamation-triangle"></i>
                            Maksimum üye sayısına ulaşıldı. Yeni üye eklemek için mevcut bir üyeyi kaldırın.
                        </div>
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
                            <h3>Onay</h3>
                        </div>
                        <div className="confirm-body">
                            <p>{confirmDialog.message}</p>
                        </div>
                        <div className="confirm-footer">
                            <button 
                                className="btn-modal-cancel" 
                                onClick={() => setConfirmDialog({ show: false, message: '', onConfirm: null })}
                            >
                                İptal
                            </button>
                            <button 
                                className="btn-modal-confirm btn-confirm-danger" 
                                onClick={() => {
                                    confirmDialog.onConfirm();
                                    setConfirmDialog({ show: false, message: '', onConfirm: null });
                                }}
                            >
                                <i className="fa-solid fa-check"></i> Onayla
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default AddCommissionMember;
