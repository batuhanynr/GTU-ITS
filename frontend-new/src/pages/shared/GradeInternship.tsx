import Select from '../../components/Select';
import { Check, X } from 'lucide-react';
import { isAxiosError } from 'axios';
import type { GradeUpdate, Student } from '../../services/models';
import { t } from '../../i18n';
import { useDepartmentStudents } from '../../hooks/useDepartmentStudents';
import { useTerms } from '../../hooks/useTerms';
import { gradeBaseline, useBulkGradeSave } from '../../hooks/useBulkGradeSave';
import { useToast } from '../../hooks/useToast';
import { useEffect, useState } from 'react';
import './GradeInternship.css';
import OriginalDocument from '../../components/OriginalDocument';
import { matchesStudent } from '../../services/matchesStudent';


const GradeInternship = () => {
    const saveGrades = useBulkGradeSave();
    const { terms, selectedTerm: selectedTermId, setSelectedTerm: setSelectedTermId, termsError } = useTerms();
    const [gradeFilter, setGradeFilter] = useState('ungraded');
    const [studentTypeFilter, setStudentTypeFilter] = useState('all');
    const [searchQuery, setSearchQuery] = useState('');
    const [studentGrades, setStudentGrades] = useState<Record<number, string>>({});
    const [studentNotes, setStudentNotes] = useState<Record<number, string>>({});
    const { toast, showToast, dismissToast } = useToast();
    // Tracks unsaved grade/note edits so we can warn before they are discarded.
    const [isDirty, setIsDirty] = useState(false);
    // Internship ids the user actually edited, so only those are submitted (not unchanged rows).
    const [editedIds, setEditedIds] = useState(() => new Set<number>());
    // True while a save is in flight, to block double submits and term/filter changes.
    const [saving, setSaving] = useState(false);

    const { students: rows, fetching: loading, studentsError, fetchStudents } =
        useDepartmentStudents(selectedTermId, gradeFilter, studentTypeFilter);
    const [snapshot, setSnapshot] = useState<Student[] | null>(null);
    const students = snapshot || rows || [];
    const error = termsError || studentsError;

    const changeFilter = (setter: (value: string) => void, value: string) => {
        if (!confirmDiscardIfDirty()) return;
        setSnapshot(null);
        setStudentGrades({});
        setStudentNotes({});
        setEditedIds(new Set<number>());
        setIsDirty(false);
        setter(value);
    };

    useEffect(() => {
        if (!isDirty) return;
        const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = true; };
        window.addEventListener('beforeunload', warn);
        return () => window.removeEventListener('beforeunload', warn);
    }, [isDirty]);

    const filteredStudents = students.filter(student => matchesStudent(student, searchQuery));

    const markEdited = (internshipId: number) => setEditedIds(prev => new Set(prev).add(internshipId));

    const handleGradeChange = (internshipId: number, grade: string) => {
        setStudentGrades(prev => ({
            ...prev,
            [internshipId]: grade
        }));
        setSnapshot(students);
        setIsDirty(true);
        markEdited(internshipId);
    };

    const handleNoteChange = (internshipId: number, note: string) => {
        setStudentNotes(prev => ({
            ...prev,
            [internshipId]: note
        }));
        setSnapshot(students);
        setIsDirty(true);
        markEdited(internshipId);
    };

    // Warn before an action that would reload the list and discard unsaved edits.
    const confirmDiscardIfDirty = () =>
        !isDirty || window.confirm(t('discardEdits'));

    const handleSaveGrades = async () => {
        if (saving) return; // a save is already in flight; do not submit the same edits twice
        try {
            // Collect all modified grades from the full loaded list, not just search-visible rows.
            const gradesToSubmit: GradeUpdate[] = [];
            if (students.some(student => editedIds.has(student.currentInternship?.id) && !getGradeValue(student))) {
                showToast('Açıklama eklediğiniz öğrencilerin notunu da seçin.', 'warning');
                return;
            }

            students.forEach(student => {
                const internshipId = student.currentInternship?.id;
                if (!internshipId) return;

                // Only submit rows the user actually edited, so unchanged rows can't overwrite others.
                if (!editedIds.has(internshipId)) return;

                const grade = studentGrades[internshipId] ?? student.currentInternship.grade;
                const gradeComment = (studentNotes[internshipId] ?? student.currentInternship.gradeComment)?.trim();

                // Only submit if grade is set
                if (grade && (grade === 'S' || grade === 'U')) {
                    const gradeData: GradeUpdate = {
                        // Send internshipId so the exact internship is graded, not the first match.
                        internshipId,
                        studentId: student.id,
                        internshipOrder: student.currentInternship.internshipOrder,
                        grade,
                        // Optimistic lock: the grade and comment the user started from; reject if changed since.
                        ...gradeBaseline(student.currentInternship)
                    };

                    // Only add gradeComment if it has content
                    if (gradeComment) {
                        gradeData.gradeComment = gradeComment;
                    }

                    gradesToSubmit.push(gradeData);
                }
            });

            if (gradesToSubmit.length === 0) {
                showToast(t('noGrades'), 'warning');
                return;
            }

            setSaving(true);

            // Submit bulk grades
            const response = await saveGrades(gradesToSubmit);

            const { successCount, errorCount, errors } = response.data;
            if (errorCount > 0) {
                // Name the records that failed so they are not silently dropped.
                const failed = errors.map(e => {
                    const s = students.find(st => st.currentInternship?.id === e.internshipId);
                    return s ? `${s.name} (${s.id})` : (e.studentId || e.internshipId);
                }).join(', ');
                showToast(t('gradesPartlySaved', { successCount, errorCount, failed }), 'warning');
            } else {
                showToast(t('gradesSaved', { successCount }), 'success');
            }

            const refreshResponse = await fetchStudents({ throwOnError: true });
            // Keep failed/conflicting rows visible even if the refreshed filter now excludes them.
            const failedIds = new Set((errors || []).map(e => e.internshipId).filter((id): id is number => id !== undefined));
            const refreshed = refreshResponse.data ?? [];
            const refreshedIds = new Set(refreshed.map(s => s.currentInternship?.id));
            const keptFailedRows = students.filter(s => {
                const id = s.currentInternship?.id;
                return id && failedIds.has(id) && !refreshedIds.has(id);
            });
            const combined = [...refreshed, ...keptFailedRows];
            setSnapshot(errorCount ? combined : null);

            // Keep pending edits for failed rows (independent of the filter); clear saved rows.
            const grades: Record<number, string> = {}, notes: Record<number, string> = {};
            combined.forEach(student => {
                const id = student.currentInternship?.id;
                if (!id) return;
                if (failedIds.has(id)) {
                    if (studentGrades[id] !== undefined) grades[id] = studentGrades[id];
                    if (studentNotes[id] !== undefined) notes[id] = studentNotes[id];
                } else {
                    if (student.currentInternship.grade) grades[id] = student.currentInternship.grade;
                    if (student.currentInternship.gradeComment) notes[id] = student.currentInternship.gradeComment;
                }
            });
            setStudentGrades(grades);
            setStudentNotes(notes);
            setIsDirty(errorCount > 0); // remaining failed edits are still unsaved
            setEditedIds(failedIds); // only failed/conflicting rows stay pending for retry
        } catch (err) {
            console.error('Full error object:', err);

            let errorMessage = t('gradeSaveFailed');
            
            if (isAxiosError(err) && err.response) {
                // Server responded with error
                errorMessage = err.response.data?.error || err.response.data?.message || `Server error: ${err.response.status}`;
                console.error('Server error data:', err.response.data);
            } else if (isAxiosError(err) && err.request) {
                // Request made but no response
                errorMessage = t('serverUnavailable');
                console.error('No response received:', err.request);
            } else if (err instanceof Error) {
                // Error in request setup
                errorMessage = err.message;
            }
            
            showToast(t('errorDetail', { errorMessage }), 'error');
            // Edits are preserved (editedIds untouched) so a failed save can be retried.
        } finally {
            setSaving(false);
        }
    };

    const getGradeValue = (student: Student) => {
        const internshipId = student.currentInternship?.id;
        if (!internshipId) return '';
        
        // Check local state first
        if (studentGrades[internshipId] !== undefined) {
            return studentGrades[internshipId];
        }
        return student.currentInternship.grade || '';
    };

    const getNoteValue = (student: Student) => {
        const internshipId = student.currentInternship?.id;
        if (!internshipId) return '';
        
        // Check local state first
        if (studentNotes[internshipId] !== undefined) {
            return studentNotes[internshipId];
        }
        return student.currentInternship.gradeComment || '';
    };

    // Get term dates for range check
    const getTermDates = () => {
        const term = terms.find(t => t.id === Number(selectedTermId));
        if (!term) return { start: '', end: '' };
        return {
            start: term.startDate.split('T')[0],
            end: term.endDate.split('T')[0]
        };
    };

    const isOutOfTermRange = (startDate: string, endDate: string) => {
        const termDates = getTermDates();
        if (!termDates.start || !termDates.end) return false;
        return startDate < termDates.start || endDate > termDates.end;
    };

    return (
        <div className="review" data-unsaved={isDirty}>
            <h2>Staj değerlendirme</h2>
            <p>Öğrencilerin notlarını seçin, ardından değişiklikleri birlikte kaydedin.</p>

            {error && <div className="error-message">{error}</div>}

            {/* Filtreler ve Arama */}
            <div className="filters-card">
                <div className="filter-row">
                    <div className="filter-group">
                        <label htmlFor="term-select">{t('selectTerm')}</label>
                        <Select 
                            id="term-select"
                            value={selectedTermId}
                            onChange={(e) => { const v = e.target.value; changeFilter(setSelectedTermId, v); }}
                            disabled={loading || saving}
                        >
                            {terms.map(term => (
                                <option key={term.id} value={term.id}>{term.name}</option>
                            ))}
                        </Select>
                    </div>

                    <div className="filter-group">
                        <label htmlFor="grade-filter">{t('filterGrade')}</label>
                        <Select 
                            id="grade-filter"
                            value={gradeFilter}
                            onChange={(e) => { const v = e.target.value; changeFilter(setGradeFilter, v); }}
                            disabled={loading || saving}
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
                            onChange={(e) => { const v = e.target.value; changeFilter(setStudentTypeFilter, v); }}
                            disabled={loading || saving}
                        >
                            <option value="all">{t('all')}</option>
                            <option value="first">{t('internshipOne')}</option>
                            <option value="second">{t('internshipTwo')}</option>
                        </Select>
                    </div>
                </div>

                {/* Arama Çubuğu */}
                <div className="search-bar">
                    <label htmlFor="grade-search">Öğrenci ara</label>
                    <i className="fa-solid fa-search"></i>
                    <input 
                        type="text"
                        id="grade-search" aria-label="Öğrenci ara" placeholder="Öğrenci adı veya numarası"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        disabled={loading || saving}
                    />
                    {searchQuery && (
                        <button className="clear-search" aria-label="Aramayı temizle" onClick={() => setSearchQuery('')}>
                            <i className="fa-solid fa-times"></i>
                        </button>
                    )}
                </div>
            </div>

            {/* Puanlama Tablosu */}
            <div className="table-container-card" aria-busy={loading || saving}>
                <div className="table-header-info">
                    <h3>{gradeFilter === 'ungraded' ? 'Not bekleyen stajlar' : 'Staj kayıtları'}</h3>
                    <span className="student-count">{filteredStudents.length}{t('studentsCount')}</span>
                </div>
                
                {loading ? (
                    <div role="status" className="route-loading">{t('loading')}</div>
                ) : (
                    <div className="grade-scroll"><table className="styled-table grading-table">
                        <thead>
                            <tr>
                                <th>Öğrenci</th>
                                <th>Staj yeri ve tarihleri</th>
                                <th>{t('grade')}</th>
                                <th>{t('optionalNote')}</th>
                            </tr>
                        </thead>
                        <tbody>
                            {filteredStudents.length === 0 ? (
                                <tr>
                                    <td colSpan={4} style={{ textAlign: 'center', padding: '30px' }}>
                                        <i className="fa-solid fa-circle-info"></i>{t('noMatches')}</td>
                                </tr>
                            ) : (
                                filteredStudents.map(student => {
                                    const internship = student.currentInternship;
                                    if (!internship) return null;

                                    const outOfRange = isOutOfTermRange(
                                        internship.startDate?.split('T')[0],
                                        internship.endDate?.split('T')[0]
                                    );
                                    
                                    return (
                                        <tr key={`${student.id}-${internship.id}`} data-edited={editedIds.has(internship.id)} className={outOfRange ? 'out-of-term-range' : ''}>
                                            <td>
                                                <strong>{student.name}</strong>
                                                <small>{student.studentNumber || student.id}</small>
                                                {internship.hasOriginalDocument && <OriginalDocument internship={internship} />}
                                            </td>
                                            <td>
                                                {internship.company || '—'}
                                                <small>{[internship.startDate, internship.endDate].map(date =>
                                                    date ? new Date(date).toLocaleDateString('tr-TR') : '—'
                                                ).join(' – ')}</small>
                                                {outOfRange && <strong className="date-warning">Dönem dışı tarih</strong>}
                                            </td>
                                            <td>
                                                <div className="grade-options" role="group" aria-label={student.name + ' notu'}>
                                                    {(['S', 'U'] as const).map(value => {
                                                        const Icon = value === 'S' ? Check : X;
                                                        return (
                                                            <button key={value} type="button" value={value}
                                                                disabled={saving}
                                                                aria-pressed={getGradeValue(student) === value}
                                                                onClick={() => handleGradeChange(internship.id, value)}>
                                                                <Icon aria-hidden="true" size={16} strokeWidth={2.75} />
                                                                {value === 'S' ? 'Başarılı' : 'Başarısız'}
                                                            </button>
                                                        );
                                                    })}
                                                </div>
                                            </td>
                                            <td>
                                                <input
                                                    type="text"
                                                    className="note-input" aria-label={student.name + " açıklaması"}
                                                    placeholder={t('noteHint')}
                                                    value={getNoteValue(student)}
                                                    onChange={(e) => handleNoteChange(internship.id, e.target.value)}
                                                    disabled={saving}
                                                />
                                            </td>
                                        </tr>
                                    );
                                })
                            )}
                        </tbody>
                    </table></div>
                )}
                
                <div className="table-footer" hidden={!isDirty}>
                    <span role="status">{editedIds.size} kayıtta değişiklik var</span>
                    <button className="action" disabled={saving}
                        onClick={() => changeFilter(setGradeFilter, gradeFilter)}>Geri al</button>
                    <button
                        className="btn-save-grades" 
                        onClick={handleSaveGrades}
                        disabled={loading || saving || !isDirty}
                    >
                        <i className="fa-solid fa-save"></i>{saving ? 'Kaydediliyor…' : t('saveGrades')}</button>
                </div>
            </div>

            {/* Toast Notification */}
            {toast.show && (
                <div role="status" className={`toast-notification toast-${toast.type}`}>
                    <div className="toast-content">
                        <i className={`fa-solid fa-${
                            toast.type === 'success' ? 'check-circle' :
                            toast.type === 'error' ? 'exclamation-circle' :
                            toast.type === 'warning' ? 'exclamation-triangle' :
                            'info-circle'
                        }`}></i>
                        <span>{toast.message}</span>
                    </div>
                    <button aria-label="Bildirimi kapat" className="toast-close" onClick={dismissToast}>
                        <i className="fa-solid fa-times"></i>
                    </button>
                </div>
            )}
        </div>
    );
};

export default GradeInternship;
