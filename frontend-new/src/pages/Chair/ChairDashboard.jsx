import DashboardLayout from '../shared/DashboardLayout';
import AddCommissionMember from './AddCommissionMember';
import UploadInternshipPDF from '../shared/UploadInternshipPDF';
import StudentList from '../shared/StudentList';
import GradeInternship from '../shared/GradeInternship';
import EarlyEvaluation from '../shared/EarlyEvaluation';
import './ChairDashboard.css';

const pages = [
    { id: 'home', icon: 'fa-house', label: 'Ana Sayfa' },
    { id: 'add-member', icon: 'fa-user-plus', label: 'Komisyon Üyesi Ekleme', screen: <AddCommissionMember /> },
    { id: 'upload-pdf', icon: 'fa-file-arrow-up', label: 'Staj PDF Yükleme', screen: <UploadInternshipPDF /> },
    { id: 'student-list', icon: 'fa-list-ol', label: 'Öğrenci Listesi', screen: <StudentList /> },
    { id: 'grade-internship', icon: 'fa-star', label: 'Staj Puanlandır', screen: <GradeInternship /> },
    { id: 'early-evaluation', icon: 'fa-clock', label: 'Erken Değerlendirme', screen: <EarlyEvaluation /> },
];

export default function ChairDashboard() {
    return <DashboardLayout title="Komisyon Başkanı" pages={pages} />;
}
