import DepartmentRules from './DepartmentRules';
import { t } from '../../i18n';
import DashboardLayout from '../shared/DashboardLayout';
import CommissionChairAssignment from './CommissionChairAssignment';
import CommissionStatus from './CommissionStatus';
import './AdminDashboard.css';

const pages = [
    { id: 'home', icon: 'fa-house', label: t('home') },
    { id: 'assign-chair', icon: 'fa-users-gear', label: t('assignChair'), screen: <CommissionChairAssignment /> },
    { id: 'view-status', icon: 'fa-list-check', label: t('commissionStatus'), screen: <CommissionStatus /> },
    ...(import.meta.env.DEV && import.meta.env.VITE_PILOT === 'true' ? [
        { id: 'rules', icon: 'fa-sliders', label: 'Bölüm kuralları', screen: <DepartmentRules /> },
    ] : []),
];

export default function AdminDashboard() {
    return <DashboardLayout title="Genel yönetici" pages={pages} isAdmin />;
}
