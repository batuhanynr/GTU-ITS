import { t } from '../../i18n';
import DashboardLayout from '../shared/DashboardLayout';
import AddCommissionMember from './AddCommissionMember';
import UploadInternshipPDF from '../shared/UploadInternshipPDF';
import StudentList from '../shared/StudentList';
import GradeInternship from '../shared/GradeInternship';
import EarlyEvaluation from '../shared/EarlyEvaluation';
import './ChairDashboard.css';

const pages = [
    { id: 'home', icon: 'fa-house', label: t('home') },
    { id: 'add-member', icon: 'fa-user-plus', label: t('addMember'), screen: <AddCommissionMember /> },
    { id: 'upload-pdf', icon: 'fa-file-arrow-up', label: t('uploadPdf'), screen: <UploadInternshipPDF /> },
    { id: 'student-list', icon: 'fa-list-ol', label: t('studentList'), screen: <StudentList /> },
    { id: 'grade-internship', icon: 'fa-star', label: t('gradeInternships'), screen: <GradeInternship /> },
    { id: 'early-evaluation', icon: 'fa-clock', label: t('earlyEvaluation'), screen: <EarlyEvaluation /> },
];

export default function ChairDashboard() {
    return <DashboardLayout title={t('commissionChair')} pages={pages} />;
}
