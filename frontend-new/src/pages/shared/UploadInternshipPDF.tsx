import type { ChangeEvent } from 'react';
import type { FieldPath } from 'react-hook-form';
import type { Term } from '../../services/models';
import { isAxiosError } from 'axios';
import { t } from '../../i18n';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { termSchema } from '../../forms/schemas';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTerms } from '../../hooks/useTerms';
import { useToast } from '../../hooks/useToast';
import React, { useState } from 'react';
import api from '../../services/api';
import authService from '../../services/authService';
import './UploadInternshipPDF.css';
import { uploadStudentSchema } from '../../utils/validateUploadStudent';


interface ParsedInternship {
    studentName: string;
    studentId: string;
    studentDepartment: string;
    studentPhone?: string;
    studentEmail?: string;
    internshipType: string;
    startDate: string;
    endDate: string;
    duration: number;
    companyName: string;
    contactName?: string;
    contactPosition?: string;
    companyPhone?: string;
    companyEmail?: string;
}

interface ReviewRow {
    fileName: string;
    originalFile: File;
    studentInfo: {
        name: string;
        studentNumber: string;
        department: string;
        phone: string;
        email: string;
        isErasmus: boolean;
    };
    internshipInfo: {
        type: string;
        startDate: string;
        endDate: string;
        duration: number | string;
        companyName: string;
        contactName?: string;
        contactPosition?: string;
        companyPhone: string;
        companyEmail: string;
    };
    previousInternship: Pick<ReviewRow['internshipInfo'], 'type' | 'startDate' | 'endDate' | 'companyName'> | null;
}

function errorMessage(error: unknown, fallback: string) {
    if (error && typeof error === 'object' && 'response' in error) {
        const response = error.response;
        if (response && typeof response === 'object' && 'data' in response) {
            const data = response.data;
            if (data && typeof data === 'object' && 'error' in data && typeof data.error === 'string') return data.error;
        }
    }
    return error instanceof Error ? error.message : fallback;
}

const withDocument = (data: object, file: File) => {
    const form = new FormData();
    form.append('data', JSON.stringify(data));
    if (file) form.append('file', file);
    return form;
};

const UploadInternshipPDF = () => {
    const { mutateAsync: createTerm } = useMutation({
        mutationFn: (data: Omit<Term, 'id'>) => api.post<Term>('/terms', data),
    });
    const { mutateAsync: createInternship } = useMutation({
        mutationFn: (data: FormData) => api.post('/internship/create', data), onSuccess: () => client.invalidateQueries({ queryKey: ['students'] }),
    });
    const { mutateAsync: parsePdf } = useMutation({
        mutationFn: (data: FormData) => api.post<{ success: boolean; data: ParsedInternship }>('/internship/parse-pdf', data),
    });
    const { terms, selectedTerm: selectedTermId, setSelectedTerm: setSelectedTermId, termsError } = useTerms();
    const [uploadedFiles, setUploadedFiles] = useState<string[]>([]);
    const [currentStudentIndex, setCurrentStudentIndex] = useState(0);
    const review = useForm<{ students: ReviewRow[] }>({ defaultValues: { students: [] } });
    const studentsData = review.watch('students');
    const setStudentsData = (students: ReviewRow[]) => review.reset({ students });
    const [showValidation, setShowValidation] = useState(false);
    const [showAddTermModal, setShowAddTermModal] = useState(false);
    const [loading, setLoading] = useState(false);
    const [actionError, setError] = useState<string | null>(null);
    const { toast, showToast, dismissToast } = useToast();
    const [confirmDialog, setConfirmDialog] = useState({ show: false, message: '', onConfirm: null as (() => void) | null });
    const termForm = useForm({
        defaultValues: { name: '', startDate: '', endDate: '' },
        resolver: zodResolver(termSchema),
    });

    const error = actionError || termsError;
    const client = useQueryClient();
    const showConfirm = (message: string, onConfirm: () => void) => {
        setConfirmDialog({ show: true, message, onConfirm });
    };

    const handleFileUpload = async (e: ChangeEvent<HTMLInputElement>) => {
        const files = Array.from(e.target.files || []);
        if (files.length === 0) return;

        setLoading(true);
        setError(null);
        const parsedStudents: ReviewRow[] = [];

        try {
            for (const file of files) {
                console.log(`Parsing file: ${file.name}`);
                
                const formData = new FormData();
                formData.append('file', file);

                const response = await parsePdf(formData);

                if (response.data.success) {
                    const parsed = response.data.data;
                    console.log('Parsed data:', parsed);

                    // Convert parsed data to student format
                    parsedStudents.push({
                        fileName: file.name,
                        originalFile: file,
                        studentInfo: {
                            name: parsed.studentName,
                            studentNumber: parsed.studentId,
                            department: parsed.studentDepartment,
                            phone: parsed.studentPhone || '',
                            email: parsed.studentEmail || '',
                            isErasmus: false
                        },
                        internshipInfo: {
                            type: parsed.internshipType,
                            startDate: formatDateForInput(parsed.startDate),
                            endDate: formatDateForInput(parsed.endDate),
                            duration: parsed.duration,
                            companyName: parsed.companyName,
                            contactName: parsed.contactName,
                            contactPosition: parsed.contactPosition,
                            companyPhone: parsed.companyPhone || '',
                            companyEmail: parsed.companyEmail || ''
                        },
                        previousInternship: null
                    });
                }
            }

            setUploadedFiles(files.map(f => f.name));
            setStudentsData(parsedStudents);
            
            if (parsedStudents.length > 0) {
                setShowValidation(true);
                setCurrentStudentIndex(0);
            } else {
                setError(t('noParsedFiles'));
            }
        } catch (err) {
            console.error('Error parsing PDFs:', err);
            setError(t('parseFailed') + (errorMessage(err, t('connectionFailed'))));
        } finally {
            setLoading(false);
        }
    };

    const handleSaveAll = async () => {
        setLoading(true);
        setError(null);

        try {
            const user = authService.getCurrentUser();
            if (!user || !user.department) {
                throw new Error(t('noDepartment'));
            }

            let successCount = 0;
            let failCount = 0;
            const errors = [];
            const failedStudents: ReviewRow[] = [];

            // Save all students
            for (let i = 0; i < studentsData.length; i++) {
                const student = studentsData[i];
                
                try {
                    const result = uploadStudentSchema.safeParse(student);
                    if (!result.success) throw new Error(result.error.issues[0].message);
                    const internshipData = {
                        studentId: student.studentInfo.studentNumber,
                        studentName: student.studentInfo.name,
                        studentEmail: student.studentInfo.email,
                        studentPhone: student.studentInfo.phone || '',
                        companyName: student.internshipInfo.companyName,
                        contactName: student.internshipInfo.contactName || null,
                        contactPosition: student.internshipInfo.contactPosition || null,
                        startDate: student.internshipInfo.startDate,
                        endDate: student.internshipInfo.endDate,
                        duration: student.internshipInfo.duration ?? 20,
                        internshipType: student.internshipInfo.type,
                        termId: Number(selectedTermId),
                        departmentId: user.department.id,
                        isErasmus: student.studentInfo.isErasmus
                    };

                    await createInternship(withDocument(internshipData, student.originalFile)
                    );

                    successCount++;
                } catch (err) {
                    failCount++;
                    failedStudents.push(student);
                    const errorMsg = errorMessage(err, t('connectionFailed'));
                    errors.push(`${student.studentInfo.name}: ${errorMsg}`);
                    console.error(`Error saving student ${student.studentInfo.name}:`, err);
                }
            }

            // Keep only failed records so retrying cannot submit successful records twice.
            if (failedStudents.length) {
                setStudentsData(failedStudents);
                failedStudents.forEach((row, index) => {
                    const result = uploadStudentSchema.safeParse(row);
                    for (const issue of result.error?.issues || []) {
                        review.setError(`students.${index}.${issue.path.join('.')}` as FieldPath<{ students: ReviewRow[] }>, { message: issue.message });
                    }
                });
                setUploadedFiles(failedStudents.map(student => student.fileName));
                setCurrentStudentIndex(0);
            }

            // Show results
            if (failCount === 0) {
                showToast(t('allStudentsSaved', { successCount }), 'success');
                resetForm();
            } else if (successCount === 0) {
                setError(t('studentsFailedDetails', { details: errors.join('\n') }));
                showToast(t('noneSaved'), 'error');
            } else {
                setError(t('someFailedDetails', { details: errors.join('\n') }));
                showToast(t('partialSave', { successCount, failCount }), 'warning');
            }
        } catch (err) {
            console.error('Error in handleSaveAll:', err);
            showToast(t('bulkSaveFailed'), 'error');
        } finally {
            setLoading(false);
        }
    };

    const handleRejectStudent = () => {
        showConfirm(t('rejectConfirm'), () => {
            // Remove rejected records from the save queue instead of only moving the cursor.
            const remaining = studentsData.filter((_, index) => index !== currentStudentIndex);
            if (!remaining.length) {
                resetForm();
            } else {
                setStudentsData(remaining);
                setUploadedFiles(remaining.map(student => student.fileName));
                setCurrentStudentIndex(Math.min(currentStudentIndex, remaining.length - 1));
            }
            showToast(t('studentRejected'), 'warning');
        });
    };

    const handleSkipStudent = () => {
        console.log('Öğrenci atlandı:', studentsData[currentStudentIndex]);
        
        if (currentStudentIndex < studentsData.length - 1) {
            setCurrentStudentIndex(currentStudentIndex + 1);
        } else {
            alert(t('lastStudent'));
        }
    };

    const handlePreviousStudent = () => {
        if (currentStudentIndex > 0) {
            setCurrentStudentIndex(currentStudentIndex - 1);
        }
    };

    const handleNextStudent = () => {
        if (currentStudentIndex < studentsData.length - 1) {
            setCurrentStudentIndex(currentStudentIndex + 1);
        }
    };

    const resetForm = () => {
        setShowValidation(false);
        setStudentsData([]);
        setCurrentStudentIndex(0);
        setUploadedFiles([]);
        setError(null);
    };

    const handleAddTerm = async (newTerm: Omit<Term, 'id'>) => {
        setLoading(true);
        try {
            const response = await createTerm(newTerm);
            // Select the persisted term only after the server confirms creation.
            await client.cancelQueries({ queryKey: ['terms'] });
            client.setQueryData<Term[]>(['terms'], (previous = []) => [response.data, ...previous]);
            setSelectedTermId(String(response.data.id));
            setShowAddTermModal(false);
            termForm.reset();
            showToast(t('termAdded'), 'success');
        } catch (err) {
            showToast(errorMessage(err, t('termSaveFailed')), 'error');
        } finally { setLoading(false); }
    };

    const formatDateForInput = (dateStr: string) => {
        if (!dateStr) return '';
        // Convert DD.MM.YYYY to YYYY-MM-DD
        const parts = dateStr.split('.');
        if (parts.length === 3) {
            return `${parts[2]}-${parts[1].padStart(2, '0')}-${parts[0].padStart(2, '0')}`;
        }
        return dateStr;
    };

    const currentStudent = studentsData[currentStudentIndex];

    return (
        <div>
            <h2>{t('uploadPdf')}</h2>
            <p>{t('uploadIntro')}</p>

            {error && <div className="error-message" style={{ marginBottom: '20px', padding: '15px', background: '#fee', border: '1px solid #fcc', borderRadius: '5px', color: '#c00' }}>{error}</div>}
            {loading && <div style={{ textAlign: 'center', padding: '20px' }}>{t('loading')}</div>}

            {/* ADIM 1: Dosya Yükleme */}
            {!showValidation && (
                <div className="form-container-card">
                    <h3>{t('uploadStep')}</h3>
                    
                    <div className="formatted-form">
                        <div className="form-group">
                            <label htmlFor="donem">{t('termSelection')}</label>
                            <div className="input-group-with-button">
                                <select 
                                    id="donem"
                                    value={selectedTermId}
                                    onChange={(e) => setSelectedTermId(e.target.value)}
                                    disabled={loading}
                                >
                                    {terms.map(term => (
                                        <option key={term.id} value={term.id}>{term.name}</option>
                                    ))}
                                </select>
                                {['General Admin', 'Commission Chair'].includes(authService.getCurrentUser()?.role?.name ?? '') && <button className="btn-add-term" onClick={() => setShowAddTermModal(true)}>
                                    <i className="fa-solid fa-plus"></i>{t('addTerm')}</button>}
                            </div>
                        </div>
                        
                        <div className="form-group">
                            <label htmlFor="staj-fisi">{t('uploadForms')}</label>
                            <div style={{ flexBasis: '72%' }}>
                                <input 
                                    type="file" 
                                    id="staj-fisi" 
                                    className="custom-file-input"
                                    multiple
                                    accept=".pdf"
                                    onChange={handleFileUpload}
                                    disabled={loading}
                                />
                                {uploadedFiles.length > 0 && (
                                    <div className="uploaded-files-list">
                                        {uploadedFiles.map((fileName, index) => (
                                            <span key={index} className="file-badge">
                                                <i className="fa-solid fa-file-pdf"></i> {fileName}
                                            </span>
                                        ))}
                                    </div>
                                )}
                            </div>
                        </div>

                        <div className="info-note" style={{ marginTop: '15px', padding: '12px', background: '#e8f4fd', border: '1px solid #bee5eb', borderRadius: '5px' }}>
                            <i className="fa-solid fa-info-circle"></i>{t('pdfHint')}</div>
                    </div>
                </div>
            )}

            {/* ADIM 2: Bilgi Doğrulama */}
            {showValidation && currentStudent && (
                <div className="validation-container">
                    <div className="validation-header">
                        <div>
                            <h3>{t('reviewStep')}</h3>
                            <p className="validation-subtitle">{t('parsedIntro')}{currentStudent.fileName}{t('parsedOutro')}</p>
                        </div>
                        <div className="header-right">
                            <button 
                                className="close-validation-btn"
                                onClick={() => {
                                    showConfirm(t('cancelUpload'), () => {
                                        resetForm();
                                    });
                                }}
                                title={t('cancelAction')}
                            >
                                <i className="fa-solid fa-times"></i>
                            </button>
                            <div className="student-counter">{t('student')}{currentStudentIndex + 1} / {studentsData.length}
                            </div>
                        </div>
                    </div>

                    <div className="three-column-layout">
                        {/* Öğrenci Bilgileri */}
                        <div className="info-card">
                            <h4 className="card-title">{t('studentInfo')}</h4>
                            <div className="compact-form-group">
                                <label>{t('studentName')}</label>
                                <input 
                                    type="text" 
                                    {...review.register(`students.${currentStudentIndex}.studentInfo.name`)}
                                />
                                {review.formState.errors.students?.[currentStudentIndex]?.studentInfo?.name && <span role="alert">{review.formState.errors.students?.[currentStudentIndex]?.studentInfo?.name.message}</span>}
                            </div>
                            <div className="compact-form-group">
                                <label>{t('studentNumber')}</label>
                                <input 
                                    type="text" 
                                    {...review.register(`students.${currentStudentIndex}.studentInfo.studentNumber`)}
                                />
                                {review.formState.errors.students?.[currentStudentIndex]?.studentInfo?.studentNumber && <span role="alert">{review.formState.errors.students?.[currentStudentIndex]?.studentInfo?.studentNumber.message}</span>}
                            </div>
                            <div className="compact-form-group">
                                <label>{t('phone')}</label>
                                <input 
                                    type="tel" 
                                    {...review.register(`students.${currentStudentIndex}.studentInfo.phone`)}
                                />
                                {review.formState.errors.students?.[currentStudentIndex]?.studentInfo?.phone && <span role="alert">{review.formState.errors.students?.[currentStudentIndex]?.studentInfo?.phone.message}</span>}
                            </div>
                            <div className="compact-form-group">
                                <label>{t('email')}</label>
                                <input 
                                    type="email" 
                                    {...review.register(`students.${currentStudentIndex}.studentInfo.email`)}
                                />
                                {review.formState.errors.students?.[currentStudentIndex]?.studentInfo?.email && <span role="alert">{review.formState.errors.students?.[currentStudentIndex]?.studentInfo?.email.message}</span>}
                            </div>
                            <div className="checkbox-group">
                                <input 
                                    type="checkbox" 
                                    id={`erasmus-${currentStudentIndex}`}
                                    {...review.register(`students.${currentStudentIndex}.studentInfo.isErasmus`)}
                                />
                                {review.formState.errors.students?.[currentStudentIndex]?.studentInfo?.isErasmus && <span role="alert">{review.formState.errors.students?.[currentStudentIndex]?.studentInfo?.isErasmus.message}</span>}
                                <label htmlFor={`erasmus-${currentStudentIndex}`}>{t('erasmus')}</label>
                            </div>
                        </div>

                        {/* Mevcut Staj Bilgileri */}
                        <div className="info-card">
                            <h4 className="card-title">{t('currentInternship')}</h4>
                            <div className="compact-form-group">
                                <label>{t('internshipType')}</label>
                                <select 
                                    {...review.register(`students.${currentStudentIndex}.internshipInfo.type`)}
                                >
                                    <option value="STAJ1">{t('internshipOne')}</option>
                                    <option value="STAJ2">{t('internshipTwo')}</option>
                                </select>
                            </div>
                            <div className="compact-form-group">
                                <label>{t('start')}</label>
                                <input 
                                    type="date" 
                                    {...review.register(`students.${currentStudentIndex}.internshipInfo.startDate`)}
                                />
                                {review.formState.errors.students?.[currentStudentIndex]?.internshipInfo?.startDate && <span role="alert">{review.formState.errors.students?.[currentStudentIndex]?.internshipInfo?.startDate.message}</span>}
                            </div>
                            <div className="compact-form-group">
                                <label>{t('end')}</label>
                                <input 
                                    type="date" 
                                    {...review.register(`students.${currentStudentIndex}.internshipInfo.endDate`)}
                                />
                                {review.formState.errors.students?.[currentStudentIndex]?.internshipInfo?.endDate && <span role="alert">{review.formState.errors.students?.[currentStudentIndex]?.internshipInfo?.endDate.message}</span>}
                            </div>
                            <div className="compact-form-group">
                                <label htmlFor="internship-duration">{t('internshipDays')}</label>
                                <input id="internship-duration" type="number" min="1" {...review.register(`students.${currentStudentIndex}.internshipInfo.duration`)} />
                                {review.formState.errors.students?.[currentStudentIndex]?.internshipInfo?.duration && <span role="alert">{review.formState.errors.students?.[currentStudentIndex]?.internshipInfo?.duration.message}</span>}
                            </div>
                            <div className="compact-form-group">
                                <label>{t('companyName')}</label>
                                <input 
                                    type="text" 
                                    {...review.register(`students.${currentStudentIndex}.internshipInfo.companyName`)}
                                />
                                {review.formState.errors.students?.[currentStudentIndex]?.internshipInfo?.companyName && <span role="alert">{review.formState.errors.students?.[currentStudentIndex]?.internshipInfo?.companyName.message}</span>}
                            </div>
                            <div className="compact-form-group">
                                <label>{t('companyPhone')}</label>
                                <input 
                                    type="tel" 
                                    {...review.register(`students.${currentStudentIndex}.internshipInfo.companyPhone`)}
                                />
                                {review.formState.errors.students?.[currentStudentIndex]?.internshipInfo?.companyPhone && <span role="alert">{review.formState.errors.students?.[currentStudentIndex]?.internshipInfo?.companyPhone.message}</span>}
                            </div>
                            <div className="compact-form-group">
                                <label>{t('companyEmail')}</label>
                                <input 
                                    type="email" 
                                    {...review.register(`students.${currentStudentIndex}.internshipInfo.companyEmail`)}
                                />
                                {review.formState.errors.students?.[currentStudentIndex]?.internshipInfo?.companyEmail && <span role="alert">{review.formState.errors.students?.[currentStudentIndex]?.internshipInfo?.companyEmail.message}</span>}
                            </div>
                        </div>

                        {/* Önceki Staj Bilgileri */}
                        <div className="info-card">
                            <h4 className="card-title">{t('previousInternship')}</h4>
                            {currentStudent.previousInternship ? (
                                <>
                                    <div className="compact-form-group">
                                        <label>{t('internshipType')}</label>
                                        <input 
                                            type="text" 
                                            value={currentStudent.previousInternship.type}
                                            disabled
                                            className="disabled-input"
                                        />
                                    </div>
                                    <div className="compact-form-group">
                                        <label>{t('start')}</label>
                                        <input 
                                            type="date" 
                                            value={currentStudent.previousInternship.startDate}
                                            disabled
                                            className="disabled-input"
                                        />
                                    </div>
                                    <div className="compact-form-group">
                                        <label>{t('end')}</label>
                                        <input 
                                            type="date" 
                                            value={currentStudent.previousInternship.endDate}
                                            disabled
                                            className="disabled-input"
                                        />
                                    </div>
                                    <div className="compact-form-group">
                                        <label>{t('companyName')}</label>
                                        <input 
                                            type="text" 
                                            value={currentStudent.previousInternship.companyName}
                                            disabled
                                            className="disabled-input"
                                        />
                                    </div>
                                </>
                            ) : (
                                <div className="no-previous-internship">
                                    <i className="fa-solid fa-circle-info"></i>
                                    <p>{t('firstInternship')}</p>
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Aksiyon Butonları */}
                    <div className="form-buttons">
                        <div style={{ display: 'flex', gap: '10px' }}>
                            <button 
                                className="btn-submit btn-secondary" 
                                onClick={handlePreviousStudent}
                                disabled={currentStudentIndex === 0 || loading}
                            >
                                <i className="fa-solid fa-chevron-left"></i>{t('previous')}</button>
                            <button 
                                className="btn-submit btn-secondary" 
                                onClick={handleNextStudent}
                                disabled={currentStudentIndex === studentsData.length - 1 || loading}
                            >{t('next')}<i className="fa-solid fa-chevron-right"></i>
                            </button>
                        </div>
                        <div style={{ display: 'flex', gap: '10px' }}>
                            <button className="btn-submit btn-success" onClick={handleSaveAll} disabled={loading}>
                                <i className="fa-solid fa-check"></i> {loading ? t('saving') : t('confirmAll')}
                            </button>
                            <button className="btn-submit btn-danger" onClick={handleRejectStudent} disabled={loading}>
                                <i className="fa-solid fa-ban"></i>{t('reject')}</button>
                        </div>
                    </div>
                </div>
            )}

            {/* Dönem Ekleme Modal */}
            {showAddTermModal && (
                <div className="modal-overlay" onClick={() => setShowAddTermModal(false)}>
                    <div className="modal-content" onClick={(e) => e.stopPropagation()}>
                        <div className="modal-header">
                            <h3>{t('newTerm')}</h3>
                            <button className="modal-close" onClick={() => setShowAddTermModal(false)}>
                                <i className="fa-solid fa-times"></i>
                            </button>
                        </div>
                        
                        <div className="modal-body">
                            <div className="modal-form-group">
                                <label htmlFor="new-term-name">{t('termName')}</label>
                                <input 
                                    type="text" 
                                    id="new-term-name"
                                    placeholder={t('exampleTerm')}
                                    {...termForm.register('name')}
                                />
                                {termForm.formState.errors.name && <span role="alert">{termForm.formState.errors.name.message}</span>}
                            </div>
                            
                            <div className="modal-form-group">
                                <label htmlFor="new-term-start">{t('startLabel')}</label>
                                <input 
                                    type="date"
                                    id="new-term-start"
                                    {...termForm.register('startDate')}
                                />
                                {termForm.formState.errors.startDate && <span role="alert">{termForm.formState.errors.startDate.message}</span>}
                            </div>
                            
                            <div className="modal-form-group">
                                <label htmlFor="new-term-end">{t('endLabel')}</label>
                                <input 
                                    type="date"
                                    id="new-term-end"
                                    {...termForm.register('endDate')}
                                />
                                {termForm.formState.errors.endDate && <span role="alert">{termForm.formState.errors.endDate.message}</span>}
                            </div>
                        </div>
                        
                        <div className="modal-footer">
                            <button className="btn-modal-cancel" onClick={() => setShowAddTermModal(false)}>{t('cancel')}</button>
                            <button className="btn-modal-confirm" disabled={loading} onClick={termForm.handleSubmit(handleAddTerm)}>
                                <i className="fa-solid fa-plus"></i>{t('addTerm')}</button>
                        </div>
                    </div>
                </div>
            )}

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
                                    confirmDialog.onConfirm?.();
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

export default UploadInternshipPDF;
