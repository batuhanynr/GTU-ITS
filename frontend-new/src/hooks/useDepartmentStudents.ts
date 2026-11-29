import type { Student } from '../services/models';
import { t } from '../i18n';
import { useQuery } from '@tanstack/react-query';
import api from '../services/api';
import authService from '../services/authService';

export function useDepartmentStudents(term: string, gradeFilter: string, studentTypeFilter: string) {
    const department = authService.getCurrentUser()?.department?.id;
    const query = useQuery({
        queryKey: ['students', department, String(term), gradeFilter, studentTypeFilter],
        enabled: Boolean(department && term),
        queryFn: async () => {
            const params = new URLSearchParams();
            if (gradeFilter !== 'all') params.set('gradeFilter', gradeFilter);
            if (studentTypeFilter !== 'all') params.set('studentTypeFilter', studentTypeFilter);
            return (await api.get<Student[]>(`/students/${department}/${term}?${params}`)).data;
        },
    });
    const studentsError = !department ? t('noDepartment') :
        query.isError && t('studentsFailed');
    return { students: query.data, studentsError, fetching: query.isLoading, fetchStudents: query.refetch };
}
