import { Router, type Request, type Response } from 'express';
import { createHash } from 'node:crypto';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import prisma from '../config/prisma.js';
import { authenticateToken, requireRole } from '../middlewares/auth.js';
import { BadRequestError } from '../shared/errors.js';

const formlar = Router();
const STAFF_ROLES = ['Commission Chair', 'Commission Member', 'General Admin'];
const sha256 = (s: string) => createHash('sha256').update(s).digest('hex');

// Catalogue links open in the student's browser, so only https is accepted.
const httpsUrl = z.string().trim().url().refine(value => value.startsWith('https://'), 'https gerekli');
const formBody = z.object({
  ad: z.string().trim().min(1),
  baglanti: httpsUrl,
  surum: z.string().trim().min(1),
  zorunlu: z.boolean(),
  teslim: z.string().trim().min(1),
  dolduran: z.string().trim().min(1),
  yonerge: httpsUrl,
  bolumId: z.coerce.number().int().positive(),
  stajTuru: z.string().trim().min(1),
});

// Any signed-in student or staff member may read the catalogue.
async function anySession(req: Request): Promise<boolean> {
  const bearer = req.get('Authorization')?.match(/^Bearer (.+)$/)?.[1];
  if (!bearer) return false;
  try {
    const payload = jwt.verify(bearer, process.env.JWT_SECRET as string) as { userId: number };
    const user = await prisma.user.findUnique({ where: { id: payload.userId }, include: { role: true } });
    if (user && STAFF_ROLES.includes(user.role.name)) return true;
  } catch { /* not a staff token; try a student session */ }
  const account = await prisma.portalAccount.findFirst({
    where: { sessionHash: sha256(bearer), expiresAt: { gt: new Date() } }, select: { id: true },
  });
  return Boolean(account);
}

const fields = {
  kod: true, ad: true, baglanti: true, surum: true, zorunlu: true,
  teslim: true, dolduran: true, yonerge: true, bolumId: true, stajTuru: true,
} as const;

formlar.get('/', async (req: Request, res: Response) => {
  if (!await anySession(req)) { res.status(401).json({ error: 'Giriş yapmalısınız.' }); return; }
  const list = await prisma.formKatalog.findMany({ orderBy: { kod: 'asc' }, select: fields });
  res.set('Cache-Control', 'no-store').json(list);
});

formlar.put('/:kod', authenticateToken, requireRole(['General Admin']), async (req: Request, res: Response) => {
  const parsed = formBody.safeParse(req.body);
  if (!parsed.success) throw new BadRequestError('Form bilgilerini kontrol edin.');
  const kod = String(req.params.kod).trim();
  if (!kod) throw new BadRequestError('Form kodu gerekli.');
  const saved = await prisma.formKatalog.upsert({
    where: { kod }, create: { kod, ...parsed.data }, update: parsed.data, select: fields,
  });
  res.json(saved);
});

export default formlar;
