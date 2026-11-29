export interface NamedRecord {
    id: number;
    name: string;
}

export interface User extends NamedRecord {
    username: string;
    email: string;
    role: NamedRecord;
    department: NamedRecord | null;
    requiresPasswordChange: boolean;
}

export interface Term extends NamedRecord {
    startDate: string;
    endDate: string;
}

export interface Internship {
    id: number;
    company: string;
    internshipOrder: 'STAJ1' | 'STAJ2';
    startDate: string;
    endDate: string;
    durationDays: number;
    grade: string | null;
    gradeComment: string | null;
    hasOriginalDocument: boolean;
}

export interface Student {
    id: string;
    studentNumber: string;
    name: string;
    currentInternship: Internship;
    previousInternship: Pick<Internship, 'id' | 'company' | 'grade' | 'internshipOrder'> | null;
}

export interface GradeUpdate {
    internshipId: number;
    internshipOrder: Internship['internshipOrder'];
    studentId: string;
    grade: string;
    gradeComment?: string;
    expectedGrade: string | null;
    expectedGradeComment: string | null;
}

export interface BulkGradeResult {
    successCount: number;
    errorCount: number;
    errors: { internshipId?: number; studentId?: string; error: string }[];
}

export interface ReportRequest {
    termId: number;
    departmentId: number;
    gradeFilter: string | null;
    studentTypeFilter: string | null;
    includeReported?: boolean;
    internshipIds?: number[];
}
