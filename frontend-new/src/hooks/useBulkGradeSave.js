import { useMutation, useQueryClient } from '@tanstack/react-query';
import api from '../services/api';

export function gradeBaseline(internship) {
    return {
        expectedGrade: internship.grade ?? null,
        expectedGradeComment: internship.gradeComment ?? null,
    };
}

export function useBulkGradeSave() {
    const client = useQueryClient();
    return useMutation({
        mutationFn: grades => api.post('/grade-internships-bulk', { grades }),
        onSuccess: () => client.invalidateQueries({ queryKey: ['students'], refetchType: 'none' }),
    }).mutateAsync;
}
