import type { Student } from './models';

export function matchesStudent(student: Pick<Student, 'id' | 'name'> & { studentNumber?: string }, query: string) {
    const normalize = (value: string) => value.toLocaleLowerCase('tr').replaceAll('ı', 'i');
    return normalize([student.name, student.studentNumber ?? '', student.id].join(' ')).includes(normalize(query.trim()));
}
