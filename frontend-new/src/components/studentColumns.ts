import type { Student } from '../services/models';
import type { Column } from './FilterHead';
import { gradeName } from './GradePill';

const month = new Intl.DateTimeFormat('tr-TR', { month: 'long', year: 'numeric', timeZone: 'UTC' });
export const typeName = (order: string) => order === 'STAJ1' ? 'Staj 1' : 'Staj 2';
export const dateRange = (...dates: string[]) => dates.map(date => date ? new Date(date).toLocaleDateString('tr-TR') : '—').join(' – ');

/** Filterable columns shared by every table that lists students. */
export const studentColumns: Record<'student' | 'company' | 'type' | 'dates' | 'previous' | 'grade', Column<Student>> = {
    student: { label: 'Öğrenci', value: row => `${row.name} · ${row.studentNumber || row.id}` },
    company: { label: 'Staj yeri', value: row => row.currentInternship.company || 'Yok' },
    type: { label: 'Tür', value: row => typeName(row.currentInternship.internshipOrder) },
    // Dates are grouped by the month the internship starts in.
    dates: {
        label: 'Tarihler',
        value: row => row.currentInternship.startDate ? month.format(new Date(row.currentInternship.startDate)) : 'Yok',
        sort: row => row.currentInternship.startDate ?? '',
    },
    previous: { label: 'Önceki staj yeri', value: row => row.previousInternship?.company || 'Yok' },
    grade: { label: 'Not', value: row => gradeName(row.currentInternship.grade) },
};
