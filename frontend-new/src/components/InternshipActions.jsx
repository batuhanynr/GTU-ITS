import DateField from './DateField';
import { t } from '../i18n';
import React, { useState } from 'react';
import api from '../services/api';
import authService from '../services/authService';
import './InternshipActions.css';


export default function InternshipActions({ internship, onSaved }) {
    const [editing, setEditing] = useState(false);
    const [form, setForm] = useState(null);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const canDelete = ['General Admin', 'Commission Chair'].includes(authService.getCurrentUser()?.role?.name);
    const open = () => {
        setForm({ companyName: internship.company, startDate: internship.startDate.slice(0, 10),
            endDate: internship.endDate.slice(0, 10), durationDays: internship.durationDays });
        setError('');
        setEditing(true);
    };
    const save = async event => {
        event.preventDefault();
        setBusy(true);
        setError('');
        try {
            await api.put(`/internship/${internship.id}`, { ...form, durationDays: Number(form.durationDays) });
            setEditing(false);
            await onSaved();
        } catch (err) { setError(err.response?.data?.error || t('updateFailed')); }
        finally { setBusy(false); }
    };
    const remove = async () => {
        // Require confirmation because deleting a record also removes its grade.
        if (!window.confirm(t('confirmDelete'))) return;
        setBusy(true);
        setError('');
        try {
            await api.delete(`/internship/${internship.id}`);
            await onSaved();
        } catch (err) { setError(err.response?.data?.error || t('deleteFailed')); }
        finally { setBusy(false); }
    };
    return <div className="internship-actions">
        <div className="internship-actions-buttons">
            <button disabled={busy} onClick={open}>{t('edit')}</button>
            {canDelete && <button disabled={busy} onClick={remove}>{t('remove')}</button>}
        </div>
        {editing && <div className="internship-edit-overlay" role="dialog" aria-modal="true" aria-label={t('editInternship')}><form className="internship-edit" onSubmit={save} aria-label={t('editInternship')}
            onKeyDown={event => { if (event.key === 'Escape' && !busy) setEditing(false); }}>
            <h3>{t('editInternship')}</h3>
            <label>{t('company')}<input autoFocus required value={form.companyName} onChange={e => setForm({ ...form, companyName: e.target.value })} /></label>
            <label>{t('start')}<DateField required value={form.startDate} onChange={e => setForm({ ...form, startDate: e.target.value })} /></label>
            <label>{t('end')}<DateField required min={form.startDate} value={form.endDate} onChange={e => setForm({ ...form, endDate: e.target.value })} /></label>
            <label>{t('workDays')}<input required type="number" min="1" value={form.durationDays} onChange={e => setForm({ ...form, durationDays: e.target.value })} /></label>
            <div className="internship-edit-buttons">
                <button disabled={busy} type="submit">{t('save')}</button>
                <button disabled={busy} type="button" onClick={() => setEditing(false)}>{t('cancel')}</button>
            </div>
            {error && <p role="alert" className="internship-edit-error">{error}</p>}
        </form></div>}
        {error && !editing && <p role="alert" className="internship-edit-error">{error}</p>}
    </div>;
}
