import { Router, type Request, type Response } from 'express';
import { z } from 'zod';
import prisma from '../config/prisma.js';
import { authenticateToken, requireRole } from '../middlewares/auth.js';
import { BadRequestError, ConflictError, NotFoundError } from '../shared/errors.js';
import { calendarDate } from '../utils/calendarDate.js';
import { departmentAccess } from '../utils/departmentAccess.js';
import { minutesDocx, minutesPdf } from './document.js';

const tutanak = Router();
const id = z.coerce.number().int().positive();
const scope = z.object({ termId: id, departmentId: id });
const input = scope.extend({
  meetingDate: z.string(),
  internshipIds: z.array(id).min(1).max(500),
  format: z.enum(['pdf', 'docx']).default('pdf'),
  preview: z.boolean().default(false),
});

async function commission(departmentId: number) {
  // Prefer the commission imported from MF Dilekçe; fall back to local staff users.
  const imported = await prisma.importedCommissioner.findMany({
    where: { departmentId },
    select: { name: true, role: true },
    orderBy: { id: 'asc' },
  });
  if (imported.length)
    return {
      chair: imported.find(person => person.role === 'Başkan')?.name ?? null,
      members: imported.filter(person => person.role === 'Üye').map(person => person.name),
    };
  const users = await prisma.user.findMany({
    where: { departmentId, role: { name: { in: ['Commission Chair', 'Commission Member'] } } },
    select: { name: true, role: { select: { name: true } } },
    orderBy: { id: 'asc' },
  });
  return {
    chair: users.find(user => user.role.name === 'Commission Chair')?.name ?? null,
    members: users.filter(user => user.role.name === 'Commission Member').map(user => user.name),
  };
}

const graded = (termId: number, departmentId: number) =>
  ({ termId, student: { departmentId }, grade: { in: ['S', 'U'] } });

tutanak.use(authenticateToken, requireRole(['Commission Chair', 'Commission Member', 'General Admin']));

// Graded internships that can go into the minutes, and the names that will be printed under them.
tutanak.get('/', async (req: Request, res: Response) => {
  const query = scope.safeParse(req.query);
  if (!query.success) throw new BadRequestError('Dönem ve bölüm seçin.');
  const { termId, departmentId } = query.data;
  if (!await departmentAccess(req, res, departmentId)) return;
  const internships = await prisma.internship.findMany({
    where: graded(termId, departmentId),
    select: {
      id: true, grade: true, isReported: true, internshipOrder: true,
      student: { select: { id: true, name: true } }, company: { select: { name: true } },
    },
    orderBy: [{ studentId: 'asc' }, { internshipOrder: 'asc' }],
  });
  res.set('Cache-Control', 'no-store').json({ ...await commission(departmentId), internships });
});

tutanak.post('/', async (req: Request, res: Response) => {
  const body = input.safeParse(req.body);
  const meetingDate = calendarDate(req.body?.meetingDate);
  if (!body.success || !meetingDate) throw new BadRequestError('Toplantı tarihini ve en az bir stajı seçin.');
  const { termId, departmentId, format, preview } = body.data;
  if (!await departmentAccess(req, res, departmentId)) return;
  const ids = [...new Set(body.data.internshipIds)];
  const department = await prisma.department.findUnique({ where: { id: departmentId } });
  if (!department) throw new NotFoundError('Bölüm bulunamadı.');
  const internships = await prisma.internship.findMany({
    where: { ...graded(termId, departmentId), id: { in: ids } },
    include: { student: true, company: true },
    orderBy: [{ studentId: 'asc' }, { internshipOrder: 'asc' }],
  });
  // Never print a shorter list than the commission selected.
  if (internships.length !== ids.length)
    throw new ConflictError('Seçilen stajlardan biri değişmiş veya henüz notlandırılmamış. Listeyi yenileyin.');

  const { chair, members } = await commission(departmentId);
  const docx = await minutesDocx({
    department: department.name, meetingDate, chair: chair ?? undefined, members,
    rows: internships.map(item => ({
      studentId: item.student.id, name: item.student.name, company: item.company.name,
      order: item.internshipOrder, start: item.startDate, end: item.endDate, grade: item.grade!,
    })),
  });
  const file = format === 'pdf' ? await minutesPdf(docx) : docx;
  if (!preview) {
    await prisma.internship.updateMany({ where: { id: { in: ids } }, data: { isReported: true } });
    // Snapshot the signatures so a later commission change leaves these minutes untouched.
    await prisma.minutesRecord.create({
      data: { departmentId, termId, meetingDate, chair, members, internshipIds: ids },
    });
  }
  res.set('Cache-Control', 'no-store')
    .type(format)
    .attachment('Staj_Tutanak_' + body.data.meetingDate + '.' + format)
    .send(file);
});

// Past minutes of one department, newest first, with the commission that signed each.
tutanak.get('/gecmis', async (req: Request, res: Response) => {
  const departmentId = id.safeParse(req.query.departmentId);
  if (!departmentId.success) throw new BadRequestError('Bölüm seçin.');
  if (!await departmentAccess(req, res, departmentId.data)) return;
  const termId = id.safeParse(req.query.termId);
  const records = await prisma.minutesRecord.findMany({
    where: { departmentId: departmentId.data, ...(termId.success ? { termId: termId.data } : {}) },
    orderBy: { id: 'desc' },
    select: { id: true, meetingDate: true, chair: true, members: true, internshipIds: true, createdAt: true },
  });
  res.set('Cache-Control', 'no-store').json(records.map(record => ({
    id: record.id, toplantiTarihi: record.meetingDate, baskan: record.chair,
    uyeler: record.members, stajSayisi: record.internshipIds.length, olusturulma: record.createdAt,
  })));
});

export default tutanak;
