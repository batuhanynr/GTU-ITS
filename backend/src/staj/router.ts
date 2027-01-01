import { Router, type Request, type Response, type NextFunction } from 'express';
import { createHash } from 'node:crypto';
import prisma from '../config/prisma.js';
import { UnauthorizedError } from '../shared/errors.js';

const staj = Router();

// The same access-code session the portal login issues; scoped to this router only.
async function studentSession(req: Request, res: Response, next: NextFunction) {
  const key = req.get('Authorization')?.match(/^Bearer (.+)$/)?.[1] || '';
  const account = await prisma.portalAccount.findFirst({
    where: { sessionHash: createHash('sha256').update(key).digest('hex'), expiresAt: { gt: new Date() } },
    select: { id: true, number: true, departmentId: true },
  });
  if (!account) throw new UnauthorizedError('Öğrenci oturumunuz sona erdi.');
  res.locals.owner = account;
  next();
}

staj.use((_req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });
staj.use(studentSession);

// The student's imported internships; excludes every field that carries personal data.
staj.get('/stajlar', async (_req: Request, res: Response) => {
  const owner = res.locals.owner as { number: string };
  const list = await prisma.internship.findMany({
    where: { studentId: owner.number },
    orderBy: { id: 'asc' },
    select: {
      id: true, applicationNo: true, internshipOrder: true,
      startDate: true, endDate: true, grade: true, company: { select: { name: true } },
    },
  });
  res.json(list.map(item => ({
    id: item.id,
    basvuruNo: item.applicationNo,
    tur: item.internshipOrder,
    firma: item.company.name,
    baslangic: item.startDate,
    bitis: item.endDate,
    not: item.grade,
  })));
});

export default staj;
