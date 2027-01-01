import { t } from '../../i18n';
import DashboardLayout from '../shared/DashboardLayout';
import UploadInternshipPDF from '../shared/UploadInternshipPDF';
import StudentList from '../shared/StudentList';
import GradeInternship from '../shared/GradeInternship';
import EarlyEvaluation from '../shared/EarlyEvaluation';
import Tutanak from '../shared/Tutanak';
import './MemberDashboard.css';

import Queue from '../../portal/Queue';

const pages = [
    { id: 'home', icon: 'fa-clipboard-check', label: 'Staj değerlendirme', screen: <GradeInternship /> },
    { id: 'applications', icon: 'fa-inbox', label: 'Öğrenci başvuruları', screen: <Queue /> },
    { id: 'upload-pdf', icon: 'fa-file-arrow-up', label: 'Belge yükle', screen: <UploadInternshipPDF /> },
    { id: 'student-list', icon: 'fa-list-ol', label: 'Öğrenciler', screen: <StudentList /> },
    { id: 'tutanak', icon: 'fa-file-signature', label: 'Tutanak', screen: <Tutanak /> },
    { id: 'early-evaluation', icon: 'fa-clock', label: 'Erken değerlendirme', screen: <EarlyEvaluation /> },
];

export default function MemberDashboard() {
    return <DashboardLayout title={t('commissionMember')} pages={pages} />;
}
