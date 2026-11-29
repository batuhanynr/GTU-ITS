import { t } from '../i18n';
import { z } from 'zod';

const identityError = t('invalidIdentity');
const dateError = t('invalidDates');
const durationError = t('invalidDuration');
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
