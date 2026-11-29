import { useQuery } from '@tanstack/react-query';
import api from '../services/api';
import authService from '../services/authService';

export function useDepartmentStudents(term, gradeFilter, studentTypeFilter) {
    const department = authService.getCurrentUser()?.department?.id;
    const query = useQuery({
        queryKey: ['students', department, String(term), gradeFilter, studentTypeFilter],
        enabled: Boolean(department && term),
        queryFn: async () => {
            const params = new URLSearchParams();
            if (gradeFilter !== 'all') params.set('gradeFilter', gradeFilter);
            if (studentTypeFilter !== 'all') params.set('studentTypeFilter', studentTypeFilter);
            return (await api.get(`/students/${department}/${term}?${params}`)).data;
        },
    });
    const studentsError = !department ? 'Kullanıcı bölümü bulunamadı.' :
        query.isError && 'Öğrenciler yüklenirken hata oluştu.';
    return { students: query.data, studentsError, fetching: query.isLoading, fetchStudents: query.refetch };
}
