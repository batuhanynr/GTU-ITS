import { t } from '../i18n';
import { z } from 'zod';

const required = z.string().trim().min(1, t('required'));
const email = z.email(t('invalidEmail'));
const password = z.string().min(6, t('shortPassword'));
const code = z.string().regex(/^\d{6}$/, t('invalidResetCode'));
const passwordFields = { newPassword: password, confirmPassword: z.string() };
const matchPasswords = schema => schema.refine(data => data.newPassword === data.confirmPassword,
    { path: ['confirmPassword'], message: t('passwordsMismatch') });

export const loginSchema = z.object({ email, password: z.string().min(1, t('enterPassword')) });
export const changeSchema = matchPasswords(z.object({ currentPassword: z.string().min(1, t('enterPassword')), ...passwordFields }));
export const resetSteps = [
    z.object({ email }),
    z.object({ email, code }),
    matchPasswords(z.object({ email, code, ...passwordFields })),
];
export const memberSchema = z.object({ firstName: required, lastName: required, email, temporaryPassword: password });
const date = z.iso.date(t('invalidDate'));
export const termSchema = z.object({ name: required, startDate: date, endDate: date })
    .refine(term => term.endDate >= term.startDate, { path: ['endDate'], message: t('reversedDates') });
