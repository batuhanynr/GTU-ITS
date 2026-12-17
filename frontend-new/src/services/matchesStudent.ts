import type { Student } from './models';

export function matchesStudent(student: Student, query: string) {
    const normalize = (value: string) => value.toLocaleLowerCase('tr').replaceAll('ı', 'i');
    return normalize([student.name, student.studentNumber, student.id].join(' ')).includes(normalize(query.trim()));
}
