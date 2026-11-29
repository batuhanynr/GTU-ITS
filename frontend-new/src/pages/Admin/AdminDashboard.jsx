import DashboardLayout from '../shared/DashboardLayout';
import CommissionChairAssignment from './CommissionChairAssignment';
import CommissionStatus from './CommissionStatus';
import './AdminDashboard.css';

const pages = [
    { id: 'home', icon: 'fa-house', label: 'Ana Sayfa' },
    { id: 'assign-chair', icon: 'fa-users-gear', label: 'Komisyon Başkanı Atama', screen: <CommissionChairAssignment /> },
    { id: 'view-status', icon: 'fa-list-check', label: 'Komisyon Durumu Görüntüle', screen: <CommissionStatus /> },
];

export default function AdminDashboard() {
    return <DashboardLayout title="Staj Takip Sistemi" pages={pages} isAdmin />;
}
