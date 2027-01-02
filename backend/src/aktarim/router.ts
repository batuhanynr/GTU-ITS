import { Router, type Request, type Response } from 'express';
import { z } from 'zod';
import prisma from '../config/prisma.js';
import { authenticateToken, requireRole } from '../middlewares/auth.js';
import { hashPassword } from '../shared/password.js';
import { demoEnabled } from '../portal/demo.js';
import { DEMO_BOLUM, DEMO_DONEM, DEMO_KOD, ornekStajlar, ornekKomisyon } from './ornek.js';
import { BadRequestError, NotFoundError } from '../shared/errors.js';

const aktarim = Router();

// Academic titles are stored in MF Dilekçe but the tutanak template prints plain names.
const TITLES = new Set([
  'prof.', 'doç.', 'doc.', 'dr.', 'öğr.', 'ogr.', 'üyesi', 'uyesi',
  'gör.', 'gor.', 'arş.', 'ars.', 'uzm.', 'okt.',
]);
function stripTitle(full: string): string {
  const parts = full.trim().split(/\s+/);
  let i = 0;
  // Keep at least the final token so a bare title never empties the name.
  while (i < parts.length - 1 && TITLES.has(parts[i].toLocaleLowerCase('tr'))) i++;
  return parts.slice(i).join(' ');
}

// Only internships the faculty marks as started are opened for evaluation here.
const ACCEPTED_STATUS = new Set(['İŞE GİRİŞ YAPILDI'].map(s => s.toLocaleUpperCase('tr')));
const normStatus = (s: unknown) => String(s ?? '').trim().toLocaleUpperCase('tr');

const loose = z.union([z.string(), z.number()]).nullish();
const stajRow = z.object({
  basvuruNo: z.string().nullish(),
  ogrenciNo: loose,
  adSoyad: z.string().nullish(),
  donem: z.string().nullish(),
  bolum: z.string().nullish(),
  firma: z.string().nullish(),
  tur: z.string().nullish(),
  gun: loose,
  baslangic: z.string().nullish(),
  bitis: z.string().nullish(),
  talepEdilenSure: loose,
  onaylananSure: loose,
  durum: z.string().nullish(),
}); // National ID and phone are unknown keys and are dropped before anything is stored.
const komisyonRow = z.object({
  bolum: z.string(),
  adSoyad: z.string(),
  eposta: z.string(),
  gorev: z.string(),
});
const body = z.object({
  stajlar: z.array(stajRow).default([]),
  komisyon: z.array(komisyonRow).default([]),
});

type StajRow = z.infer<typeof stajRow>;
// A row's safe identity for the review list: never the national ID or phone.
const held = (r: StajRow, sebep: string) => ({
  basvuruNo: r.basvuruNo ?? null,
  ogrenciNo: r.ogrenciNo != null ? String(r.ogrenciNo) : null,
  adSoyad: r.adSoyad ?? '',
  sebep,
});

function reject(r: StajRow): string | null {
  if (!r.basvuruNo || !r.basvuruNo.trim()) return 'Başvuru numarası eksik.';
  if (!/^\d{5,}$/.test(String(r.ogrenciNo ?? ''))) return 'Öğrenci numarası eşleşmedi.';
  if (r.tur !== 'STAJ1' && r.tur !== 'STAJ2') return 'Staj türü incelenmeli.';
  if (!ACCEPTED_STATUS.has(normStatus(r.durum))) return 'Durum uygun değil.';
  return null;
}

type Komisyon = z.infer<typeof komisyonRow>;

// The import, shared by POST /aktarim and the demo sample endpoint.
export async function runImport(stajlar: StajRow[], komisyon: Komisyon[]) {
  return prisma.$transaction(async tx => {
    let added = 0;
    let updated = 0;
    const review: ReturnType<typeof held>[] = [];

    for (const row of stajlar) {
      const sebep = reject(row);
      if (sebep) { review.push(held(row, sebep)); continue; }
      const term = await tx.term.findUnique({ where: { name: String(row.donem) } });
      if (!term) { review.push(held(row, 'Dönem bulunamadı.')); continue; }
      const department = await tx.department.findUnique({ where: { name: String(row.bolum) } });
      if (!department) { review.push(held(row, 'Bölüm bulunamadı.')); continue; }

      const company = await tx.company.upsert({
        where: { name: String(row.firma) }, create: { name: String(row.firma) }, update: {},
      });
      // Shared across create and update; grade and stored documents are never overwritten.
      const common = {
        termId: term.id,
        companyId: company.id,
        durationDays: Number(row.gun) || 0,
        startDate: new Date(String(row.baslangic)),
        endDate: new Date(String(row.bitis)),
        internshipOrder: row.tur as 'STAJ1' | 'STAJ2',
        status: 'AWAITING_EVALUATION' as const,
      };
      const existing = await tx.internship.findUnique({ where: { applicationNo: row.basvuruNo! } });
      if (existing) {
        await tx.internship.update({ where: { id: existing.id }, data: common });
        updated++;
      } else {
        await tx.student.upsert({
          where: { id: String(row.ogrenciNo) },
          create: {
            id: String(row.ogrenciNo), name: row.adSoyad ?? '',
            email: `${row.ogrenciNo}@ogrenci.gtu.local`, phone_number: '', departmentId: department.id,
          },
          update: {},
        });
        await tx.internship.create({
          // A new internship starts waiting for its logbook; a re-import keeps the stage.
          data: {
            ...common, studentId: String(row.ogrenciNo), applicationNo: row.basvuruNo!,
            asama: 'DEFTER_BEKLENIYOR',
          },
        });
        added++;
      }
    }

    // Replace each listed department's commission so a later change leaves no stale member.
    const byDept = new Map<number, { name: string; email: string; role: string }[]>();
    for (const person of komisyon) {
      const department = await tx.department.findUnique({ where: { name: person.bolum } });
      if (!department) continue;
      const people = byDept.get(department.id) ?? [];
      people.push({ name: stripTitle(person.adSoyad), email: person.eposta, role: person.gorev });
      byDept.set(department.id, people);
    }
    for (const [departmentId, people] of byDept) {
      await tx.importedCommissioner.deleteMany({ where: { departmentId } });
      await tx.importedCommissioner.createMany({ data: people.map(p => ({ ...p, departmentId })) });
    }

    await tx.importRun.create({ data: { added, updated, review } });
    return { eklenen: added, guncellenen: updated, incelenecek: review };
  });
}

aktarim.use(authenticateToken, requireRole(['General Admin']));

aktarim.post('/', async (req: Request, res: Response) => {
  const parsed = body.safeParse(req.body);
  if (!parsed.success) throw new BadRequestError('Aktarım verisi hatalı.');
  const result = await runImport(parsed.data.stajlar, parsed.data.komisyon);
  res.set('Cache-Control', 'no-store').json(result);
});

// Demo only: seed synthetic internships, a commission and student logins in one call.
aktarim.post('/ornek', async (_req: Request, res: Response) => {
  if (!demoEnabled()) throw new NotFoundError('Örnek veri yalnızca demo ortamında kullanılabilir.');
  const [bolum, donem] = [DEMO_BOLUM, DEMO_DONEM];
  const department = await prisma.department.upsert({ where: { name: bolum }, create: { name: bolum }, update: {} });
  await prisma.term.upsert({
    where: { name: donem },
    create: { name: donem, startDate: new Date('2028-06-01'), endDate: new Date('2028-09-30') },
    update: {},
  });
  const stajlar = ornekStajlar(bolum, donem);
  const result = await runImport(stajlar, ornekKomisyon(bolum));
  // Portal logins so the student side can be shown too; one shared demo code.
  const codeHash = await hashPassword(DEMO_KOD);
  const ogrenciler = [];
  for (const staj of stajlar) {
    const eposta = `${staj.ogrenciNo}@demo.gtu.local`;
    await prisma.portalAccount.upsert({
      where: { number: staj.ogrenciNo },
      create: { email: eposta, name: staj.adSoyad, number: staj.ogrenciNo, departmentId: department.id, codeHash },
      update: {},
    });
    ogrenciler.push({ no: staj.ogrenciNo, eposta, kod: DEMO_KOD });
  }
  res.set('Cache-Control', 'no-store').json({ ...result, bolum, donem, ogrenciler });
});

aktarim.get('/son', async (_req: Request, res: Response) => {
  const run = await prisma.importRun.findFirst({ orderBy: { id: 'desc' } });
  res.set('Cache-Control', 'no-store').json(run
    ? { eklenen: run.added, guncellenen: run.updated, incelenecek: run.review, tarih: run.createdAt }
    : { eklenen: 0, guncellenen: 0, incelenecek: [], tarih: null });
});

export default aktarim;
