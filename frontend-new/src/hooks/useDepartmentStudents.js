import { useEffect, useState, useCallback } from 'react';
import api from '../services/api';
import authService from '../services/authService';

export function useDepartmentStudents(selectedTerm, gradeFilter, studentTypeFilter, setLoading, setError) {
    const [students, setStudents] = useState([]);
    const fetchStudents = useCallback(async () => {
        setLoading(true);
        setError('');
        
        try {
            const user = authService.getCurrentUser();
            if (!user || !user.department) {
                setError('Kullanıcı bölümü bulunamadı.');
                setLoading(false);
                return;
            }

            const params = new URLSearchParams();
            if (gradeFilter !== 'all') params.append('gradeFilter', gradeFilter);
            if (studentTypeFilter !== 'all') params.append('studentTypeFilter', studentTypeFilter);

            const response = await api.get(
                `/students/${user.department.id}/${selectedTerm}?${params.toString()}`
            );
            setStudents(response.data);
        } catch (error) {
            console.error('Error fetching students:', error);
            setError('Öğrenciler yüklenirken hata oluştu.');
        } finally {
            setLoading(false);
        }
    }, [selectedTerm, gradeFilter, studentTypeFilter, setLoading, setError]);
    useEffect(() => { if (selectedTerm) fetchStudents(); }, [selectedTerm, fetchStudents]);
    return { students, fetchStudents };
}
