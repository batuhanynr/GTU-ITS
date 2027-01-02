import { Router, type Request, type Response, type NextFunction } from 'express';
import { createHash } from 'node:crypto';
import { z } from 'zod';
import prisma from '../config/prisma.js';
import { authenticateToken, requireRole } from '../middlewares/auth.js';
import { BadRequestError, NotFoundError } from '../shared/errors.js';

const asistan = Router();
const sha256 = (s: string) => createHash('sha256').update(s).digest('hex');

// Optional feature: off by default so the rest of the system works with AI disabled.
function assistantOn(_req: Request, _res: Response, next: NextFunction) {
  if (process.env.ASISTAN_ENABLED !== 'true') throw new NotFoundError('Asistan kapalı.');
  next();
}

async function studentSession(req: Request, res: Response, next: NextFunction) {
  const key = req.get('Authorization')?.match(/^Bearer (.+)$/)?.[1] || '';
  const account = await prisma.portalAccount.findFirst({
    where: { sessionHash: sha256(key), expiresAt: { gt: new Date() } },
    select: { number: true, departmentId: true },
  });
  if (!account) { res.status(401).json({ error: 'Öğrenci oturumunuz sona erdi.' }); return; }
  res.locals.owner = account;
  next();
}
const staffSession = [authenticateToken, requireRole(['Commission Chair', 'Commission Member', 'General Admin'])];

// ---- Keyword retrieval ----------------------------------------------------

const terms = (q: string) => q.toLocaleLowerCase('tr').split(/[^\p{L}\p{N}]+/u).filter(t => t.length >= 2);
const score = (text: string, ts: string[]) => {
  const hay = text.toLocaleLowerCase('tr');
  return ts.reduce((n, t) => n + (hay.includes(t) ? 1 : 0), 0);
};
function snippet(text: string, ts: string[]): string {
  const hay = text.toLocaleLowerCase('tr');
  const hits = ts.map(t => hay.indexOf(t)).filter(i => i >= 0);
  const start = hits.length ? Math.max(0, Math.min(...hits) - 60) : 0;
  return text.slice(start, start + 200).trim();
}

type Source =
  | { tur: 'form'; kod: string; ad: string; baglanti: string; yonerge: string; alinti: string; skor: number }
  | { tur: 'belge'; belgeId: number; surum: number; sayfa: number; ogrenciNo?: string; alinti: string; skor: number };

const formText = (f: { ad: string; kod: string; stajTuru: string; teslim: string; dolduran: string }) =>
  [f.ad, f.kod, f.stajTuru, f.teslim, f.dolduran].join(' ');

// Rank the scoped candidates and keep only the ones that actually match the question.
function rank(forms: any[], pages: any[], ts: string[]): Source[] {
  const formHits: Source[] = forms.map(f => ({
    tur: 'form', kod: f.kod, ad: f.ad, baglanti: f.baglanti, yonerge: f.yonerge,
    alinti: snippet(formText(f), ts), skor: score(formText(f), ts),
  }));
  const pageHits: Source[] = pages.map(p => ({
    tur: 'belge', belgeId: p.belgeId, surum: p.belge.surum, sayfa: p.sayfa,
    ogrenciNo: p.belge.internship.studentId, alinti: snippet(p.metin, ts), skor: score(p.metin, ts),
  }));
  return [...formHits, ...pageHits].filter(s => s.skor > 0).sort((a, b) => b.skor - a.skor).slice(0, 5);
}

const question = z.object({ soru: z.string().trim().min(1).max(500) });

// ---- Student assistant ----------------------------------------------------
// Only this student's own documents and their department's catalogue are searched;
// private commission notes and other students' documents are never indexed here.
asistan.post('/ogrenci', assistantOn, studentSession, async (req: Request, res: Response) => {
  const parsed = question.safeParse(req.body);
  if (!parsed.success) throw new BadRequestError('Bir soru yazın.');
  const ts = terms(parsed.data.soru);
  const owner = res.locals.owner as { number: string; departmentId: number };
  const [forms, pages] = await Promise.all([
    prisma.formKatalog.findMany({ where: { bolumId: owner.departmentId } }),
    prisma.belgeSayfa.findMany({
      where: { belge: { internship: { studentId: owner.number } } },
      include: { belge: { select: { surum: true, internship: { select: { studentId: true } } } } },
    }),
  ]);
  const kaynaklar = rank(forms, pages, ts).map(({ skor, ...rest }) => rest);
  res.set('Cache-Control', 'no-store').json({ yeterli: kaynaklar.length > 0, kaynaklar });
});

// ---- Commission assistant -------------------------------------------------
// Scoped to the acting staff member's own department.
asistan.post('/komisyon', assistantOn, ...staffSession, async (req: Request, res: Response) => {
  const parsed = question.safeParse(req.body);
  if (!parsed.success) throw new BadRequestError('Bir soru yazın.');
  const ts = terms(parsed.data.soru);
  const departmentId = req.account!.departmentId ?? -1;
  const [forms, pages] = await Promise.all([
    prisma.formKatalog.findMany({ where: { bolumId: departmentId } }),
    prisma.belgeSayfa.findMany({
      where: { belge: { internship: { student: { departmentId } } } },
      include: { belge: { select: { surum: true, internship: { select: { studentId: true } } } } },
    }),
  ]);
  const kaynaklar = rank(forms, pages, ts).map(({ skor, ...rest }) => rest);
  res.set('Cache-Control', 'no-store').json({ yeterli: kaynaklar.length > 0, kaynaklar });
});

export default asistan;
