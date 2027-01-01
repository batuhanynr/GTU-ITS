import Select from '../../components/Select';
import { t } from '../../i18n';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useToast } from '../../hooks/useToast';
import React, { useState } from 'react';
import api from '../../services/api';
import './CommissionChairAssignment.css';

// API Configuration

const CommissionChairAssignment = () => {
    const [formData, setFormData] = useState({
        departmentId: '',
        firstName: '',
        lastName: '',
        email: '',
        temporaryPassword: ''
    });
    const [loading, setLoading] = useState(false);
    const [actionError, setError] = useState('');
    const [success, setSuccess] = useState('');
    const { toast, showToast, dismissToast } = useToast();
    const [confirmDialog, setConfirmDialog] = useState({ show: false, message: '', onConfirm: null });

    const showConfirm = (message, onConfirm) => {
        setConfirmDialog({ show: true, message, onConfirm });
    };

    const client = useQueryClient();
    const { data: departments = [], isError } = useQuery({
        queryKey: ['departments'], queryFn: async () => (await api.get('/departments')).data,
    });
    const { data: currentChair } = useQuery({
        queryKey: ['chair', formData.departmentId], enabled: Boolean(formData.departmentId),
        queryFn: async () => (await api.get(`/department-chair/${formData.departmentId}`)).data,
    });
    const showWarning = Boolean(currentChair);
    const refreshChair = () => Promise.all([
        client.invalidateQueries({ queryKey: ['chair'] }),
        client.invalidateQueries({ queryKey: ['commission-status'] }),
    ]);
    const error = actionError || (isError && t('departmentsFailed'));

    const handleDepartmentChange = (e) => {
        const deptId = e.target.value;
        setFormData({
            ...formData,
            departmentId: deptId
        });
        setError('');
        setSuccess('');
    };

    const handleChange = (e) => {
        setFormData({
            ...formData,
            [e.target.name]: e.target.value
        });
        setError('');
        setSuccess('');
    };

    const handleRemoveChair = async () => {
        if (!currentChair || !formData.departmentId) return;

        showConfirm(t('confirmRemoveChair'), async () => {
            setLoading(true);
            try {
                await api.delete(`/remove-commission-chair/${currentChair.id}`);
                showToast(t('chairRemoved'), 'success');
                await refreshChair();
            } catch (err) {
                console.error('Error removing chair:', err);
                showToast(err.response?.data?.error || t('removeChairFailed'), 'error');
            } finally {
                setLoading(false);
            }
        });
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setLoading(true);
        setError('');
        setSuccess('');

        // Confirm replacement if there's an existing chair
        if (showWarning && currentChair) {
            showConfirm(
                t('confirmReplaceChair', { name: currentChair.name }),
                async () => {
                    await performSubmit();
                }
            );
            setLoading(false);
            return;
        }

        await performSubmit();
    };

    const performSubmit = async () => {
        setLoading(true);
        try {
            await api.post('/create-commission-chair', {
                departmentId: parseInt(formData.departmentId),
                firstName: formData.firstName,
                lastName: formData.lastName,
                email: formData.email,
                temporaryPassword: formData.temporaryPassword
            });

            showToast(t('chairAssigned'), 'success');
            setFormData({ departmentId: formData.departmentId, firstName: '', lastName: '', email: '', temporaryPassword: '' });
            
            // Refresh current chair
            await refreshChair();
        } catch (err) {
            console.error('Error assigning chair:', err);
            showToast(err.response?.data?.error || t('assignFailed'), 'error');
        } finally {
            setLoading(false);
        }
    };

    const selectedDepartment = departments.find(d => d.id === parseInt(formData.departmentId));

    return (
        <div>
            <h2>{t('assignChair')}</h2>
            <p>{t('manageChairs')}</p>

            <div className="content-layout">
                {/* Left Side - Form */}
                <div className="form-container-card">
                    <h3>{t('newChairForm')}</h3>

                    {error && <div className="error-message">{error}</div>}
                    {success && <div className="success-message">{success}</div>}

                    <form className="formatted-form" onSubmit={handleSubmit}>
                        <div className="form-group">
                            <label htmlFor="departmentId">{t('selectDepartment')}</label>
                            <Select
                                id="departmentId"
                                name="departmentId"
                                value={formData.departmentId}
                                onChange={handleDepartmentChange}
                                required
                                disabled={loading}
                            >
                                <option value="">{t('chooseDepartment')}</option>
                                {departments.map(dept => (
                                    <option key={dept.id} value={dept.id}>
                                        {dept.name}
                                    </option>
                                ))}
                            </Select>
                        </div>

                        <div className="form-group">
                            <label htmlFor="firstName">{t('firstName')}</label>
                            <input
                                type="text"
                                id="firstName"
                                name="firstName"
                                placeholder={t('exampleFirstName')}
                                value={formData.firstName}
                                onChange={handleChange}
                                required
                                disabled={loading}
                            />
                        </div>

                        <div className="form-group">
                            <label htmlFor="lastName">{t('lastName')}</label>
                            <input
                                type="text"
                                id="lastName"
                                name="lastName"
                                placeholder={t('exampleLastName')}
                                value={formData.lastName}
                                onChange={handleChange}
                                required
                                disabled={loading}
                            />
                        </div>

                        <div className="form-group">
                            <label htmlFor="email">{t('emailLabel')}</label>
                            <input
                                type="email"
                                id="email"
                                name="email"
                                placeholder={t('exampleChairEmail')}
                                value={formData.email}
                                onChange={handleChange}
                                required
                                disabled={loading}
                            />
                        </div>

                        <div className="form-group">
                            <label htmlFor="temporaryPassword">{t('temporaryPassword')}</label>
                            <input
                                type="password"
                                id="temporaryPassword"
                                name="temporaryPassword"
                                placeholder={t('chooseTemporaryPassword')}
                                value={formData.temporaryPassword}
                                onChange={handleChange}
                                required
                                disabled={loading}
                            />
                        </div>

                        {showWarning && currentChair && (
                            <div className="error-message" style={{ marginBottom: '20px' }}>
                                <strong>{t('warning')}</strong>{t('chairReplacement')}</div>
                        )}

                        <button 
                            type="submit" 
                            className="btn-submit"
                            disabled={loading}
                        >
                            <i className="fa-solid fa-user-plus"></i>
                            {loading ? t('savingAction') : t('saveChair')}
                        </button>
                    </form>
                </div>

                {/* Right Side - Current Chair */}
                <div className="table-container-card">
                    <h3>{t('currentCommission')}{selectedDepartment ? `(${selectedDepartment.name})` : ''}</h3>
                    <p>{t('chairLimit')}</p>

                    {!formData.departmentId ? (
                        <div className="info-bar">
                            <i className="fa-solid fa-circle-info"></i>{t('selectDepartmentFirst')}</div>
                    ) : currentChair ? (
                        <table className="styled-table stack">
                            <thead>
                                <tr>
                                    <th>{t('fullName')}</th>
                                    <th>{t('email')}</th>
                                    <th>{t('action')}</th>
                                </tr>
                            </thead>
                            <tbody>
                                <tr>
                                    <td>{currentChair.name}</td>
                                    <td>{currentChair.email}</td>
                                    <td>
                                        <button 
                                            className="btn-sil" 
                                            onClick={handleRemoveChair}
                                            disabled={loading}
                                        >
                                            <i className="fa-solid fa-trash"></i>{t('removeAction')}</button>
                                    </td>
                                </tr>
                            </tbody>
                        </table>
                    ) : (
                        <div className="info-bar">
                            <i className="fa-solid fa-circle-info"></i>{t('noChair')}</div>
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

export default CommissionChairAssignment;