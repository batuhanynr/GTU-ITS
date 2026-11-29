import { z } from 'zod';

const required = z.string().trim().min(1, 'Bu alan zorunludur.');
const email = z.email('Geçerli bir e-posta adresi giriniz.');
const password = z.string().min(6, 'Şifre en az 6 karakter olmalıdır.');
const code = z.string().regex(/^\d{6}$/, 'Lütfen 6 haneli doğrulama kodunu giriniz');
const passwordFields = { newPassword: password, confirmPassword: z.string() };
const matchPasswords = schema => schema.refine(data => data.newPassword === data.confirmPassword,
    { path: ['confirmPassword'], message: 'Şifreler eşleşmiyor' });

export const loginSchema = z.object({ email, password: z.string().min(1, 'Şifrenizi giriniz.') });
export const changeSchema = matchPasswords(z.object({ currentPassword: z.string().min(1, 'Şifrenizi giriniz.'), ...passwordFields }));
export const resetSteps = [
    z.object({ email }),
    z.object({ email, code }),
    matchPasswords(z.object({ email, code, ...passwordFields })),
];
export const memberSchema = z.object({ firstName: required, lastName: required, email, temporaryPassword: password });
const date = z.iso.date('Geçerli bir tarih giriniz.');
export const termSchema = z.object({ name: required, startDate: date, endDate: date })
    .refine(term => term.endDate >= term.startDate, { path: ['endDate'], message: 'Bitiş tarihi başlangıçtan önce olamaz.' });
