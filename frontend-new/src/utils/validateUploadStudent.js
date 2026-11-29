import { z } from 'zod';

const identityError = 'Öğrenci adı, numarası ve kurum adı doğru doldurulmalıdır.';
const dateError = 'Geçerli bir başlangıç ve bitiş tarihi giriniz.';
const durationError = 'Staj süresi pozitif bir tam sayı olmalıdır.';
const text = z.string({ error: identityError }).trim().min(1, identityError)
    .refine(value => value.toUpperCase() !== 'NOT FOUND', identityError);

export const uploadStudentSchema = z.object({
    studentInfo: z.object({
        name: text,
        studentNumber: z.string({ error: identityError }).regex(/^\d+$/, identityError),
    }),
    internshipInfo: z.object({
        companyName: text,
        startDate: z.iso.date(dateError),
        endDate: z.iso.date(dateError),
        duration: z.coerce.number({ error: durationError }).int(durationError).positive(durationError).nullish(),
    }).refine(row => row.startDate <= row.endDate, { path: ['endDate'], message: dateError }),
});

export function validateUploadStudent(student) {
    return uploadStudentSchema.safeParse(student).error?.issues[0]?.message || '';
}
