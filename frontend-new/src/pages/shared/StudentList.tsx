import { matchesStudent } from '../../services/matchesStudent';
import type { ReportRequest } from '../../services/models';
import { reportError } from '../../services/reportError';
import { t } from '../../i18n';
import { useMutation } from '@tanstack/react-query';
import { useTerms } from '../../hooks/useTerms';
import { useDepartmentStudents } from '../../hooks/useDepartmentStudents';
import { useState } from 'react';
import api from '../../services/api';
import authService from '../../services/authService';
import './StudentList.css';
import OriginalDocument from '../../components/OriginalDocument';
import InternshipActions from '../../components/InternshipActions';


const StudentList = () => {
    const { mutateAsync: generateReport } = useMutation({
        mutationFn: (data: ReportRequest) => api.post<Blob>('/internship/generate-report', data, { responseType: 'blob' }),
    });
    const [query, setQuery] = useState('');
    const [gradeFilter, setGradeFilter] = useState('all');
    const [studentTypeFilter, setStudentTypeFilter] = useState('all');
    const [busy, setLoading] = useState(false);
    const [actionError, setError] = useState('');

    const { terms, selectedTerm, setSelectedTerm, termsError } = useTerms();
    const { students = [], fetchStudents, fetching, studentsError } = useDepartmentStudents(selectedTerm, gradeFilter, studentTypeFilter);
    const visible = students.filter(student => matchesStudent(student, query));
    const loading = busy || fetching;
    const error = actionError || termsError || studentsError;

    // Get term dates for the selected term
    const getSelectedTermDates = () => {
        const term = terms.find(t => t.id.toString() === selectedTerm);
        if (term) {
            return {
                start: new Date(term.startDate).toISOString().split('T')[0],
                end: new Date(term.endDate).toISOString().split('T')[0]
            };
        }
        return { start: '', end: '' };
    };

    // Tarihin dönem dışında olup olmadığını kontrol et
    const isOutOfTermRange = (startDate: string, endDate: string) => {
        const termDates = getSelectedTermDates();
        if (!termDates.start || !termDates.end) return false;
        
        const start = new Date(startDate).toISOString().split('T')[0];
        const end = new Date(endDate).toISOString().split('T')[0];
        return start < termDates.start || end > termDates.end;
    };

    const getGradeBadgeClass = (grade: string | null) => {
        if (grade === 'S') return 'grade-s';
        if (grade === 'U') return 'grade-u';
        return 'grade-ungraded';
    };

    const getGradeDisplay = (grade: string | null) => {
        if (grade === 'S') return 'S';
        if (grade === 'U') return 'U';
        return '-';
    };

    const handleGenerateReport = async (includeReported = false) => {
        try {
            const user = authService.getCurrentUser();
            if (!user || !user.department) {
                setError(t('noDepartment'));
                return;
            }

            setLoading(true);
            setError('');

            const response = await generateReport({
                    termId: parseInt(selectedTerm),
                    departmentId: user.department.id,
                    gradeFilter: gradeFilter === 'all' ? null : gradeFilter,
                    studentTypeFilter: studentTypeFilter === 'all' ? null : studentTypeFilter,
                    // When regenerating, include already-reported internships too.
                    includeReported
                });

            // Create download link
            const url = window.URL.createObjectURL(new Blob([response.data]));
            const link = document.createElement('a');
            link.href = url;
            
            const termName = terms.find(t => t.id.toString() === selectedTerm)?.name || 'Donem';
            link.setAttribute('download', `Komisyon_Degerlendirme_Tutanagi_${termName.replace(/\s/g, '_')}.docx`);
            
            document.body.appendChild(link);
            link.click();
            link.remove();
            window.URL.revokeObjectURL(url);

        } catch (error) {
            console.error('Error generating report:', error);

            setError(await reportError(error, t('reportFailed')));
        } finally {
            setLoading(false);
        }
    };

    return (
        <div>
            <h2>{t('studentList')}</h2>
            <p>{t('listDescription')}</p>

            {error && <div className="error-message" style={{ marginBottom: '20px' }}>{error}</div>}

            {/* Filtreler */}
            <div className="filters-card">
                <input className="find-student" type="search" aria-label="Öğrenci ara" placeholder={t('studentSearch')}
                    value={query} onChange={event => setQuery(event.target.value)} />
                <div className="filter-row">
                    <div className="filter-group">
                        <label htmlFor="term-select">{t('selectTerm')}</label>
                        <select 
                            id="term-select"
                            value={selectedTerm}
                            onChange={(e) => setSelectedTerm(e.target.value)}
                            disabled={loading || terms.length === 0}
                        >
                            {terms.length === 0 ? (
                                <option>{t('noTerm')}</option>
                            ) : (
                                terms.map(term => (
                                    <option key={term.id} value={term.id}>
                                        {term.name}
                                    </option>
                                ))
                            )}
                        </select>
                    </div>

                    <div className="filter-group">
                        <label htmlFor="grade-filter">{t('filterGrade')}</label>
                        <select 
                            id="grade-filter"
                            value={gradeFilter}
                            onChange={(e) => setGradeFilter(e.target.value)}
                            disabled={loading}
                        >
                            <option value="all">{t('all')}</option>
                            <option value="S">{t('passed')}</option>
                            <option value="U">{t('failed')}</option>
                            <option value="ungraded">{t('ungraded')}</option>
                        </select>
                    </div>

                    <div className="filter-group">
                        <label htmlFor="type-filter">{t('typeLabel')}</label>
                        <select 
                            id="type-filter"
                            value={studentTypeFilter}
                            onChange={(e) => setStudentTypeFilter(e.target.value)}
                            disabled={loading}
                        >
                            <option value="all">{t('all')}</option>
                            <option value="first">{t('internshipOne')}</option>
                            <option value="second">{t('internshipTwo')}</option>
                        </select>
                    </div>
                </div>
            </div>

            {/* Öğrenci Listesi Tablosu */}
            <div className="table-container-card">
                <div className="table-header-info">
                    <h3>{terms.find(t => t.id.toString() === selectedTerm)?.name || t('selectedTerm')}{t('listHeading')}</h3>
                    <span className="student-count">
                        {loading ? t('loading') : t('studentCount', { length: visible.length })}
                    </span>
                </div>
                
                <div className="info-legend">
                    <span className="legend-item">
                        <span className="legend-box out-of-range"></span>{t('outsideTerm')}</span>
                </div>

                <table className="styled-table">
                    <thead>
                        <tr>
                            <th>{t('number')}</th>
                            <th>{t('name')}</th>
                            <th>{t('previousCompany')}</th>
                            <th>{t('currentCompany')}</th>
                            <th>{t('startDate')}</th>
                            <th>{t('endDate')}</th>
                            <th>{t('grade')}</th>
                            <th>{t('originalPdf')}</th>
                            <th>{t('actions')}</th>
                        </tr>
                    </thead>
                    <tbody>
                        {loading ? (
                            <tr>
                                <td colSpan={9} style={{ textAlign: 'center', padding: '30px' }}>
                                    <i className="fa-solid fa-spinner fa-spin"></i>{t('loadingRows')}</td>
                            </tr>
                        ) : visible.length === 0 ? (
                            <tr>
                                <td colSpan={9} style={{ textAlign: 'center', padding: '30px' }}>
                                    <i className="fa-solid fa-circle-info"></i>{t('noMatches')}</td>
                            </tr>
                        ) : (
                            visible.map(student => {
                                if (!student.currentInternship) return null;
                                
                                const outOfRange = isOutOfTermRange(
                                    student.currentInternship.startDate,
                                    student.currentInternship.endDate
                                );
                                
                                return (
                                    <tr key={`${student.id}-${student.currentInternship.id}`} className={outOfRange ? 'out-of-term-range' : ''}>
                                        <td>{student.studentNumber}</td>
                                        <td>{student.name}</td>
                                        <td>
                                            {student.previousInternship 
                                                ? student.previousInternship.company 
                                                : <span className="no-data">-</span>
                                            }
                                        </td>
                                        <td>{student.currentInternship.company}</td>
                                        <td>{new Date(student.currentInternship.startDate).toLocaleDateString('tr-TR')}</td>
                                        <td>{new Date(student.currentInternship.endDate).toLocaleDateString('tr-TR')}</td>
                                        <td>
                                            <span className={`grade-badge ${getGradeBadgeClass(student.currentInternship.grade)}`}>
                                                {getGradeDisplay(student.currentInternship.grade)}
                                            </span>
                                        </td>
                                        <td><OriginalDocument internship={student.currentInternship} /></td>
                                        <td><InternshipActions internship={student.currentInternship} onSaved={fetchStudents} /></td>
                                    </tr>
                                );
                            })
                        )}
                    </tbody>
                </table>
                
                {query && <p>Arama yalnızca listeyi daraltır. Rapor, seçili dönem ve filtrelere göre hazırlanır.</p>}
                <div className="table-footer">
                    <button
                        className="btn-generate-report"
                        onClick={() => handleGenerateReport(false)}
                        disabled={loading || students.length === 0}
                    >
                        <i className="fa-solid fa-file-signature"></i>{t('generateReport')}</button>
                    {/* Regenerate includes already-reported internships, e.g. after a lost file or grade fix. */}
                    <button
                        className="btn-generate-report"
                        onClick={() => handleGenerateReport(true)}
                        disabled={loading || students.length === 0}
                    >
                        <i className="fa-solid fa-rotate-right"></i>{t('regenerateReport')}</button>
                </div>
            </div>
        </div>
    );
};

export default StudentList;
