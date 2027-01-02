import { Router, type Request, type Response, type NextFunction } from 'express';
import { createHash } from 'node:crypto';
import jwt from 'jsonwebtoken';
import multer from 'multer';
import { z } from 'zod';
import prisma from '../config/prisma.js';
import { authenticateToken, requireRole } from '../middlewares/auth.js';
import { validatePdfSignature } from '../middlewares/pdfUpload.js';
import { pdfPages } from '../utils/pdfPages.js';
import { BadRequestError, NotFoundError } from '../shared/errors.js';

const staj = Router();
const STAFF_ROLES = ['Commission Chair', 'Commission Member', 'General Admin'];
const sha256 = (s: string) => createHash('sha256').update(s).digest('hex');
const upload = multer({ limits: { files: 1, fileSize: 20 * 1024 * 1024, fields: 1 } }).single('file');
const noStore = (res: Response) => res.set('Cache-Control', 'no-store');

// ---- Sessions -------------------------------------------------------------

// The access-code session the portal login issues.
async function studentSession(req: Request, res: Response, next: NextFunction) {
  const key = req.get('Authorization')?.match(/^Bearer (.+)$/)?.[1] || '';
  const account = await prisma.portalAccount.findFirst({
    where: { sessionHash: sha256(key), expiresAt: { gt: new Date() } },
    select: { id: true, number: true, departmentId: true },
  });
  if (!account) { res.status(401).json({ error: 'Öğrenci oturumunuz sona erdi.' }); return; }
  res.locals.owner = account;
  next();
}
const staffSession = [authenticateToken, requireRole(['Commission Chair', 'Commission Member'])];

// Either a staff JWT or a student access-code session, for files both sides may read.
async function viewer(req: Request): Promise<{ staff: true; departmentId: number | null; admin: boolean } | { staff: false; number: string } | null> {
  const bearer = req.get('Authorization')?.match(/^Bearer (.+)$/)?.[1];
  if (!bearer) return null;
  try {
    const payload = jwt.verify(bearer, process.env.JWT_SECRET as string) as { userId: number };
    const user = await prisma.user.findUnique({ where: { id: payload.userId }, include: { role: true } });
    if (user && STAFF_ROLES.includes(user.role.name))
      return { staff: true, departmentId: user.departmentId, admin: user.role.name === 'General Admin' };
  } catch { /* not a staff token; try a student session */ }
  const account = await prisma.portalAccount.findFirst({
    where: { sessionHash: sha256(bearer), expiresAt: { gt: new Date() } }, select: { number: true },
  });
  return account ? { staff: false, number: account.number } : null;
}

// ---- Shared loaders -------------------------------------------------------

const id = z.coerce.number().int().positive();

// Load a student's own internship in the evaluation flow, or 404 so others learn nothing.
async function ownInternship(req: Request, res: Response) {
  const parsed = id.safeParse(req.params.id);
  if (!parsed.success) throw new NotFoundError('Staj bulunamadı.');
  const internship = await prisma.internship.findFirst({
    where: { id: parsed.data, studentId: res.locals.owner.number, asama: { not: null } },
  });
  if (!internship) throw new NotFoundError('Staj bulunamadı.');
  return internship;
}

// Load an internship in the acting staff member's own department, or 404.
async function deptInternship(req: Request) {
  const parsed = id.safeParse(req.params.id);
  if (!parsed.success) throw new NotFoundError('Staj bulunamadı.');
  const internship = await prisma.internship.findFirst({
    where: { id: parsed.data, asama: { not: null }, student: { departmentId: req.account!.departmentId ?? -1 } },
  });
  if (!internship) throw new NotFoundError('Staj bulunamadı.');
  return internship;
}

// ---- Serialization --------------------------------------------------------

const detail = {
  belgeler: { select: { id: true, tur: true, surum: true, createdAt: true }, orderBy: { id: 'asc' } },
  itirazlar: { select: { gerekce: true, yanit: true, createdAt: true }, orderBy: { id: 'asc' } },
  olaylar: { select: { tur: true, not: true, gerekce: true, yanit: true, createdAt: true }, orderBy: { id: 'asc' } },
  company: { select: { name: true } },
} as const;

// The student's view; the private commission note is never included.
function studentStaj(item: any) {
  return {
    id: item.id,
    basvuruNo: item.applicationNo,
    tur: item.internshipOrder,
    firma: item.company.name,
    baslangic: item.startDate,
    bitis: item.endDate,
    durum: item.asama,
    gerekce: item.gerekce,
    not: item.grade,
    fizikselTeslim: item.fizikselTeslim,
    belgeler: item.belgeler,
    itirazlar: item.itirazlar,
    gecmis: item.olaylar,
  };
}

// ---- Student endpoints ----------------------------------------------------

staj.get('/ogrenci/stajlar', studentSession, async (_req: Request, res: Response) => {
  const list = await prisma.internship.findMany({
    where: { studentId: res.locals.owner.number, asama: { not: null } },
    orderBy: { id: 'asc' },
    include: detail,
  });
  noStore(res).json(list.map(studentStaj));
});

staj.post('/stajlar/:id/belgeler', studentSession, upload, validatePdfSignature, async (req: Request, res: Response) => {
  const internship = await ownInternship(req, res);
  const tur = typeof req.body?.tur === 'string' && req.body.tur.trim() ? req.body.tur.trim() : 'DEFTER';
  if (!req.file) throw new BadRequestError('PDF dosyası seçin.');
  const surum = await prisma.stajBelge.count({ where: { internshipId: internship.id, tur } }) + 1;
  const belge = await prisma.stajBelge.create({
    data: { internshipId: internship.id, tur, surum, data: Buffer.from(req.file.buffer) },
  });
  // Index the page text for the assistant (#126); a parse failure must not fail the upload.
  try {
    const pages = await pdfPages(Buffer.from(req.file.buffer));
    const rows = pages
      .map((metin, index) => ({ belgeId: belge.id, sayfa: index + 1, metin }))
      .filter(row => row.metin.length > 0);
    if (rows.length) await prisma.belgeSayfa.createMany({ data: rows });
  } catch { /* leave the document unindexed rather than rejecting a valid PDF */ }
  // A submitted logbook puts the internship back in front of the commission.
  await prisma.internship.update({ where: { id: internship.id }, data: { asama: 'INCELEMEDE' } });
  res.status(201).json({ id: belge.id, surum });
});

staj.post('/stajlar/:id/itiraz', studentSession, async (req: Request, res: Response) => {
  const internship = await ownInternship(req, res);
  const parsed = z.object({ gerekce: z.string().trim().min(1) }).safeParse(req.body);
  if (!parsed.success) throw new BadRequestError('İtiraz gerekçesi yazın.');
  if (!internship.grade) throw new BadRequestError('Henüz not verilmemiş bir staja itiraz edilemez.');
  await prisma.stajItiraz.create({ data: { internshipId: internship.id, gerekce: parsed.data.gerekce } });
  await prisma.stajOlay.create({ data: { internshipId: internship.id, tur: 'ITIRAZ', gerekce: parsed.data.gerekce } });
  await prisma.internship.update({ where: { id: internship.id }, data: { asama: 'ITIRAZ' } });
  res.status(201).json({ ok: true });
});

// ---- Shared file download -------------------------------------------------

staj.get('/belgeler/:id', async (req: Request, res: Response) => {
  const who = await viewer(req);
  if (!who) { res.status(401).json({ error: 'Giriş yapmalısınız.' }); return; }
  const parsed = id.safeParse(req.params.id);
  if (!parsed.success) throw new NotFoundError('Belge bulunamadı.');
  const belge = await prisma.stajBelge.findUnique({
    where: { id: parsed.data },
    include: { internship: { select: { studentId: true, student: { select: { departmentId: true } } } } },
  });
  if (!belge) throw new NotFoundError('Belge bulunamadı.');
  const allowed = who.staff
    ? who.admin || belge.internship.student.departmentId === who.departmentId
    : belge.internship.studentId === who.number;
  if (!allowed) throw new NotFoundError('Belge bulunamadı.');
  noStore(res).set('Content-Disposition', `inline; filename="${belge.tur}-${belge.surum}.pdf"`)
    .type('application/pdf').send(Buffer.from(belge.data));
});

// ---- Commission endpoints -------------------------------------------------

const ASAMALAR = ['DEFTER_BEKLENIYOR', 'INCELEMEDE', 'DUZELTME', 'ITIRAZ', 'TUTANAGA_HAZIR'] as const;

staj.get('/komisyon/stajlar', ...staffSession, async (req: Request, res: Response) => {
  const departmentId = req.account!.departmentId ?? -1;
  const where = { asama: { not: null }, student: { departmentId } } as const;
  const internships = await prisma.internship.findMany({
    where, orderBy: { id: 'asc' },
    select: { id: true, applicationNo: true, grade: true, asama: true, student: { select: { id: true, name: true } }, company: { select: { name: true } } },
  });
  const grouped = await prisma.internship.groupBy({ by: ['asama'], where, _count: true });
  const sayilar = Object.fromEntries(ASAMALAR.map(a => [a, 0])) as Record<string, number>;
  for (const row of grouped) if (row.asama) sayilar[row.asama] = row._count;
  noStore(res).json({
    stajlar: internships.map(item => ({
      id: item.id, ogrenciNo: item.student.id, ad: item.student.name,
      firma: item.company.name, durum: item.asama, not: item.grade, basvuruNo: item.applicationNo,
    })),
    sayilar,
  });
});

staj.post('/stajlar/:id/duzeltme', ...staffSession, async (req: Request, res: Response) => {
  const internship = await deptInternship(req);
  const parsed = z.object({ gerekce: z.string().trim().min(1) }).safeParse(req.body);
  if (!parsed.success) throw new BadRequestError('Düzeltme gerekçesi yazın.');
  await prisma.stajOlay.create({ data: { internshipId: internship.id, tur: 'DUZELTME', gerekce: parsed.data.gerekce } });
  await prisma.internship.update({ where: { id: internship.id }, data: { asama: 'DUZELTME', gerekce: parsed.data.gerekce } });
  res.json({ ok: true });
});

staj.post('/stajlar/:id/not', ...staffSession, async (req: Request, res: Response) => {
  const internship = await deptInternship(req);
  const parsed = z.object({
    not: z.enum(['S', 'U']),
    gerekce: z.string().trim().min(1).optional(),
    ozelNot: z.string().trim().min(1).optional(),
  }).safeParse(req.body);
  // A failing grade must always carry a reason the student can read.
  if (!parsed.success || (parsed.data.not === 'U' && !parsed.data.gerekce))
    throw new BadRequestError('Geçersiz not ya da eksik gerekçe.');
  const { not, gerekce, ozelNot } = parsed.data;
  await prisma.stajOlay.create({ data: { internshipId: internship.id, tur: 'NOT', not, gerekce: gerekce ?? null } });
  await prisma.internship.update({
    where: { id: internship.id },
    data: { grade: not, gerekce: gerekce ?? null, ozelNot: ozelNot ?? null, asama: 'TUTANAGA_HAZIR' },
  });
  res.json({ ok: true });
});

staj.post('/stajlar/:id/itiraz/yanit', ...staffSession, async (req: Request, res: Response) => {
  const internship = await deptInternship(req);
  const parsed = z.object({ yanit: z.string().trim().min(1), not: z.enum(['S', 'U']).optional() }).safeParse(req.body);
  if (!parsed.success) throw new BadRequestError('İtiraz yanıtı yazın.');
  const open = await prisma.stajItiraz.findFirst({ where: { internshipId: internship.id, yanit: null }, orderBy: { id: 'desc' } });
  if (!open) throw new NotFoundError('Yanıtlanacak itiraz yok.');
  const { yanit, not } = parsed.data;
  await prisma.stajItiraz.update({ where: { id: open.id }, data: { yanit } });
  await prisma.stajOlay.create({ data: { internshipId: internship.id, tur: 'ITIRAZ_YANIT', not: not ?? null, yanit } });
  await prisma.internship.update({
    where: { id: internship.id },
    data: { asama: 'TUTANAGA_HAZIR', ...(not ? { grade: not } : {}) },
  });
  res.json({ ok: true });
});

staj.post('/stajlar/:id/fiziksel-teslim', ...staffSession, async (req: Request, res: Response) => {
  const internship = await deptInternship(req);
  await prisma.internship.update({ where: { id: internship.id }, data: { fizikselTeslim: new Date() } });
  await prisma.stajOlay.create({ data: { internshipId: internship.id, tur: 'FIZIKSEL' } });
  res.json({ ok: true });
});

export default staj;
