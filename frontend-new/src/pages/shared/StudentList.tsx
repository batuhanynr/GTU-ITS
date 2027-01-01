import Select from '../../components/Select';
import { matchesStudent } from '../../services/matchesStudent';
import { t } from '../../i18n';
import { useTerms } from '../../hooks/useTerms';
import { useDepartmentStudents } from '../../hooks/useDepartmentStudents';
import { useState } from 'react';
import './StudentList.css';
import OriginalDocument from '../../components/OriginalDocument';
import GradePill from '../../components/GradePill';
import InternshipActions from '../../components/InternshipActions';


const StudentList = () => {
    const [query, setQuery] = useState('');
    const [gradeFilter, setGradeFilter] = useState('all');
    const [studentTypeFilter, setStudentTypeFilter] = useState('all');

    const { terms, selectedTerm, setSelectedTerm, termsError } = useTerms();
    const { students = [], fetchStudents, fetching: loading, studentsError } = useDepartmentStudents(selectedTerm, gradeFilter, studentTypeFilter);
    const visible = students.filter(student => matchesStudent(student, query));
    const error = termsError || studentsError;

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
                        <Select 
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
                        </Select>
                    </div>

                    <div className="filter-group">
                        <label htmlFor="grade-filter">{t('filterGrade')}</label>
                        <Select 
                            id="grade-filter"
                            value={gradeFilter}
                            onChange={(e) => setGradeFilter(e.target.value)}
                            disabled={loading}
                        >
                            <option value="all">{t('all')}</option>
                            <option value="S">{t('passed')}</option>
                            <option value="U">{t('failed')}</option>
                            <option value="ungraded">{t('ungraded')}</option>
                        </Select>
                    </div>

                    <div className="filter-group">
                        <label htmlFor="type-filter">{t('typeLabel')}</label>
                        <Select 
                            id="type-filter"
                            value={studentTypeFilter}
                            onChange={(e) => setStudentTypeFilter(e.target.value)}
                            disabled={loading}
                        >
                            <option value="all">{t('all')}</option>
                            <option value="first">{t('internshipOne')}</option>
                            <option value="second">{t('internshipTwo')}</option>
                        </Select>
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
                
                <table className="styled-table">
                    <thead>
                        <tr>
                            <th>Öğrenci</th>
                            <th>Staj yeri ve tarihleri</th>
                            <th>{t('previousCompany')}</th>
                            <th>{t('grade')}</th>
                            <th>{t('originalPdf')}</th>
                            <th>{t('actions')}</th>
                        </tr>
                    </thead>
                    <tbody>
                        {loading ? (
                            <tr>
                                <td colSpan={6} style={{ textAlign: 'center', padding: '30px' }}>
                                    <i className="fa-solid fa-spinner fa-spin"></i>{t('loadingRows')}</td>
                            </tr>
                        ) : visible.length === 0 ? (
                            <tr>
                                <td colSpan={6} style={{ textAlign: 'center', padding: '30px' }}>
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
                                        <td><strong>{student.name}</strong><small>{student.studentNumber}</small></td>
                                        <td>
                                            {student.currentInternship.company}
                                            <small>{[student.currentInternship.startDate, student.currentInternship.endDate]
                                                .map(date => new Date(date).toLocaleDateString('tr-TR')).join(' – ')}</small>
                                            {outOfRange && <strong className="date-warning">Dönem dışı tarih</strong>}
                                        </td>
                                        <td>{student.previousInternship?.company ?? <span className="no-data">Yok</span>}</td>
                                        <td><GradePill grade={student.currentInternship.grade} /></td>
                                        <td><OriginalDocument internship={student.currentInternship} /></td>
                                        <td><InternshipActions internship={student.currentInternship} onSaved={fetchStudents} /></td>
                                    </tr>
                                );
                            })
                        )}
                    </tbody>
                </table>
            </div>
        </div>
    );
};

export default StudentList;
