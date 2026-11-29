import api from '../services/api';

export function gradeBaseline(internship) {
    return {
        expectedGrade: internship.grade ?? null,
        expectedGradeComment: internship.gradeComment ?? null,
    };
}

export function saveGrades(grades) {
    return api.post('/grade-internships-bulk', { grades });
}
