import { createHash, randomUUID } from 'node:crypto';
import { context, prisma } from './database.js';
import { transcriptPdf } from './transcript-pdf.js';

export { prisma };
const call = (c, headers) => (path, body, method) => c.request(null, path, body, method ?? (body ? 'POST' : 'GET'), headers);

// One department with its staff, one term and a row shaped like the MF Dilekçe SGK list.
export async function department(t) {
    const c = await context(t);
    const chair = await c.user('Commission Chair');
    const admin = await c.user('General Admin');
    const term = await c.term();
    return {
        ...c, chair, admin, term,
        row(data = {}) {
            const { studentId, companyName } = c.body(term.id);
            return {
                basvuruNo: 'MF-2028-STJ-' + randomUUID().slice(0, 8), ogrenciNo: studentId, adSoyad: 'Örnek Öğrenci',
                donem: term.name, bolum: c.department.name, firma: companyName, tur: 'STAJ1', gun: 20,
                baslangic: '2028-06-01', bitis: '2028-06-28', talepEdilenSure: 20, onaylananSure: 20,
                durum: 'İŞE GİRİŞ YAPILDI', ...data,
            };
        },
        as: user => (path, body, method) => c.request(user, path, body, method ?? (body ? 'POST' : 'GET')),
        load: (stajlar, komisyon = []) => c.request(admin, '/aktarim', { stajlar, komisyon }),
        // Access-code session of the student, the same one the portal login creates.
        async student(number) {
            const key = randomUUID();
            await prisma.portalAccount.create({ data: {
                email: `${number}@${c.prefix}.test`, name: 'Örnek Öğrenci', number, departmentId: c.department.id, codeHash: 'unused',
                sessionHash: createHash('sha256').update(key).digest('hex'), expiresAt: new Date(Date.now() + 3600000),
            } });
            return call(c, { Authorization: 'Bearer ' + key });
        },
    };
}

// Import one approved internship and return it with the student's session.
export async function importedInternship(d) {
    const row = d.row();
    const result = await d.load([row]);
    if (result.status !== 200) throw new Error('POST /api/aktarim returned ' + result.status);
    const student = await d.student(row.ogrenciNo);
    const internship = (await student('/ogrenci/stajlar')).data[0];
    return { row, student, internship };
}

export function journal(text = '1000') {
    const form = new FormData();
    form.set('tur', 'DEFTER');
    form.set('file', new Blob([transcriptPdf(text)], { type: 'application/pdf' }), 'defter.pdf');
    return form;
}
