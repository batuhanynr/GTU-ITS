import { Router, type Request } from 'express';
import { randomBytes, createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { Prisma, PortalStage } from '@prisma/client';
import bcrypt from 'bcryptjs';
import multer from 'multer';
import { z } from 'zod';
import db from '../config/prisma.js';
import { hashPassword } from '../shared/password.js';
import { authenticateToken, requireRole } from '../middlewares/auth.js';
import { validatePdfSignature } from '../middlewares/pdfUpload.js';
import { loginLimiter } from '../middlewares/rateLimit.js';
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
  UnauthorizedError,
} from '../shared/errors.js';
import { calendar, planInput, applicationInput } from './calendar.js';
import { parseTimetablePdf } from './timetable.js';
import { reviewJournal } from './report.js';
import { reviewTranscript } from './transcriptReview.js';
import { petitionBuffer } from './petition.js';

import { demoEnabled } from './demo.js';
import { demoScenarios } from './demo-scenarios.js';

const portal = Router();
const student = Router();
const staff = Router();
const digest = (s: string) => createHash('sha256').update(s).digest('hex');
const secret = () => randomBytes(24).toString('base64url');
const identity = { id: true, email: true, name: true, number: true, departmentId: true };
const include = {
  owner: { select: identity },
  term: true,
  events: { orderBy: { id: 'asc' } },
  documents: {
    select: { id: true, kind: true, review: true, createdAt: true, submitted: true },
    orderBy: { createdAt: 'desc' },
  },
} satisfies Prisma.PortalApplicationInclude;
function parse<T>(schema: z.ZodType<T>, value: unknown): T {
  const result = schema.safeParse(value);
  if (!result.success)
    throw new BadRequestError('Zorunlu alanları, tarihleri ve seçilen günleri kontrol edin.');
  return result.data;
}
function token(req: Request) {
  return digest(req.get('Authorization')?.match(/^Bearer (.+)$/)?.[1] || '');
}
portal.use((_req, res, next) => {
  res.set('Cache-Control', 'no-store');
  next();
});
portal.post('/login', loginLimiter, async (req, res) => {
  const { email, code } = parse(
    z.object({ email: z.string().trim().email().toLowerCase(), code: z.string().trim().min(1).max(64) }),
    req.body,
  );
  const account = await db.portalAccount.findUnique({ where: { email } });
  if (!account || !(await bcrypt.compare(code, account.codeHash)))
    throw new UnauthorizedError('E-posta veya erişim kodu hatalı.');
  const key = secret();
  const updated = await db.portalAccount.updateMany({
    where: { id: account.id, codeHash: account.codeHash },
    data: { sessionHash: digest(key), expiresAt: new Date(Date.now() + 8 * 3600000) },
  });
  if (!updated.count) throw new UnauthorizedError();
  res.json({ key });
});
student.use(async (req, res, next) => {
  const account = await db.portalAccount.findFirst({
    where: { sessionHash: token(req), expiresAt: { gt: new Date() } },
    select: identity,
  });
  if (!account) throw new UnauthorizedError('Öğrenci oturumunuz sona erdi.');
  res.locals.owner = account;
  next();
});
student.post('/logout', async (req, res) => {
  await db.portalAccount.updateMany({
    where: { sessionHash: token(req) },
    data: { sessionHash: null, expiresAt: null },
  });
  res.sendStatus(204);
});
staff.use(authenticateToken, requireRole(['Commission Chair', 'Commission Member']), (req, res, next) => {
  if (!req.account?.departmentId) throw new ForbiddenError();
  res.locals.department = req.account.departmentId;
  next();
});
staff.post('/accounts', requireRole(['Commission Chair']), async (req, res) => {
  const data = parse(
    z.object({
      email: z.string().trim().email().toLowerCase().max(160),
      name: z.string().trim().min(2).max(100),
      number: z.string().regex(/^\d{6,15}$/),
    }),
    req.body,
  );
  const code = secret();
  try {
    await db.portalAccount.create({
      data: { ...data, departmentId: res.locals.department, codeHash: await hashPassword(code) },
    });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002')
      throw new ConflictError('Öğrenci numarası veya e-posta zaten kayıtlı.');
    throw e;
  }
  res.status(201).json({ code });
});

const scope = (departmentId: number): Prisma.PortalApplicationWhereInput => ({
  owner: { departmentId },
  stage: { not: 'DRAFT' },
});
student.get('/', async (_req, res) => {
  const owner = res.locals.owner;
  const [terms, applications] = await Promise.all([
    db.term.findMany({ orderBy: { startDate: 'desc' } }),
    db.portalApplication.findMany({ where: { ownerId: owner.id }, include, orderBy: { updatedAt: 'desc' } }),
  ]);
  const canSwitchScenario = demoEnabled() && demoScenarios.some(({ id }) => id === owner.id);
  res.json({ owner, terms, applications, scenarios: canSwitchScenario ? demoScenarios : undefined });
});
// Scenario shortcuts only work inside the six seeded demo accounts.
student.post('/demo-scenario', async (req, res) => {
  const owner = res.locals.owner;
  if (!demoEnabled() || !demoScenarios.some(({ id }) => id === owner.id)) throw new NotFoundError();
  const { id } = parse(z.object({ id: z.string() }), req.body);
  if (!demoScenarios.some((scenario) => scenario.id === id)) throw new NotFoundError();
  const key = secret();
  await db.$transaction(async (tx) => {
    const current = await tx.portalAccount.updateMany({
      where: { id: owner.id, sessionHash: token(req), expiresAt: { gt: new Date() } },
      data: { sessionHash: null, expiresAt: null },
    });
    if (!current.count) throw new UnauthorizedError();
    const target = await tx.portalAccount.updateMany({
      where: { id, departmentId: owner.departmentId },
      data: { sessionHash: digest(key), expiresAt: new Date(Date.now() + 8 * 3600000) },
    });
    if (!target.count) throw new NotFoundError();
  });
  res.json({ key });
});
staff.get('/', async (_req, res) => {
  const applications = await db.portalApplication.findMany({
    where: scope(res.locals.department),
    include: { ...include, documents: { ...include.documents, where: { submitted: true } } },
    orderBy: { updatedAt: 'desc' },
  });
  res.json({ applications });
});
async function makePlan(input: z.infer<typeof planInput>) {
  const term = await db.term.findUnique({ where: { id: input.termId } });
  if (!term) throw new BadRequestError('Geçerli bir dönem seçin.');
  return calendar(input, term);
}
student.post('/calendar', async (req, res) => {
  const input = parse(planInput, req.body);
  const term = await db.term.findUnique({ where: { id: input.termId } });
  if (!term) throw new BadRequestError('Geçerli bir dönem seçin.');
  const plan = calendar(input, term);
  const through = term.endDate.toISOString().slice(0, 10);
  const horizon = calendar({ ...input, end: through }, term);
  res.json({
    ...plan,
    options: [20, 30, 40].map((n) => ({ days: n, end: horizon.eligible[n - 1] })).filter((o) => o.end),
  });
});
student.delete('/:id', async (req, res) => {
  const app = await db.portalApplication.deleteMany({
    where: { id: req.params.id, ownerId: res.locals.owner.id, stage: 'DRAFT', version: version(req) },
  });
  if (!app.count) throw changed();
  res.sendStatus(204);
});
student.post('/applications', async (req, res) => {
  const data = parse(applicationInput, req.body);
  const plan = await makePlan(data);
  if (plan.work.length < 3 || plan.conflicts.length || ![20, 30, 40].includes(plan.eligible.length))
    throw new BadRequestError('Dersle çakışmayan 20, 30 veya 40 iş günü seçin.');
  const ownerId = res.locals.owner.id;
  const { company, termId, order } = data;
  try {
    const application = await db.portalApplication.create({
      data: { ownerId, termId, order, company, plan },
      include,
    });
    res.status(201).json(application);
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002')
      throw new ConflictError('Bu dönemde bu staj için zaten bir dosyanız var.');
    throw e;
  }
});
// Draft petition (.docx) for a 30- or 40-day term-time internship, which needs approval.
student.get('/:id/petition', async (req, res) => {
  const application = await db.portalApplication.findFirst({
    where: { id: req.params.id, ownerId: res.locals.owner.id },
    include: { term: true, owner: { include: { department: true } } },
  });
  if (!application) throw new NotFoundError('Başvuru bulunamadı.');
  const plan = application.plan as { mode?: string; eligible?: string[] };
  const days = Array.isArray(plan.eligible) ? plan.eligible.length : 0;
  if (plan.mode !== 'TERM' || (days !== 30 && days !== 40))
    throw new BadRequestError('Dilekçe yalnızca 30 veya 40 günlük dönem içi staj içindir.');
  const buffer = await petitionBuffer({
    name: application.owner.name,
    number: application.owner.number,
    department: application.owner.department.name,
    company: application.company,
    order: application.order,
    termName: application.term.name,
    start: plan.eligible![0],
    end: plan.eligible![days - 1],
    days,
  });
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
  res.setHeader('Content-Disposition', `attachment; filename=Staj_Dilekcesi_${application.owner.number}.docx`);
  res.send(buffer);
});
const pdf = createRequire(import.meta.url)('pdf-parse');
const accept = multer({ limits: { files: 1, fileSize: 20 * 1024 * 1024, fields: 0 } }).single('file');
const changed = () => new ConflictError('Dosya değişti. Sayfayı yenileyin.');
const version = (req: Request) => parse(z.coerce.number().int().positive(), req.get('If-Match'));
const transition: Partial<Record<PortalStage, PortalStage[]>> = {
  SUBMITTED: ['REVIEW'],
  REVIEW: ['APPROVED', 'CHANGES', 'DECLINED'],
  REPORT: ['RECEIVED', 'APPROVED'],
};
const timetableUpload = multer({ limits: { files: 1, fileSize: 1024 * 1024, fields: 0 } }).single('file');
student.post(
  '/timetable',
  (req, res, next) =>
    timetableUpload(req, res, e => e ? next(new BadRequestError('Tek bir PDF seçin (en fazla 1 MB).')) : next()),
  validatePdfSignature,
  async (req, res) => {
    if (!req.file || req.file.mimetype !== 'application/pdf') throw new BadRequestError('Ders programı PDF’sini seçin.');
    const { studentId, classes } = await parseTimetablePdf(req.file.buffer);
    if (studentId !== res.locals.owner.number)
      throw new BadRequestError('Ders programındaki öğrenci numarası hesabınızla eşleşmiyor.');
    res.json({ classes });
  },
);
student.put(
  '/:id/files/:kind',
  (req, res, next) =>
    accept(req, res, (e) => (e ? next(new BadRequestError('Tek bir PDF seçin (en fazla 20 MB).')) : next())),
  validatePdfSignature,
  async (req, res) => {
    const kind = parse(z.enum(['form', 'transcript', 'report']), req.params.kind);
    const app = await db.portalApplication.findFirst({
      where: { id: String(req.params.id), ownerId: res.locals.owner.id },
    });
    if (!app) throw new NotFoundError();
    if (!(kind === 'report' ? app.stage === 'APPROVED' : ['DRAFT', 'CHANGES'].includes(app.stage)))
      throw new ConflictError('Bu aşamada belge değiştirilemez.');
    if (req.file?.mimetype !== 'application/pdf') throw new BadRequestError('PDF dosyası seçin.');
    const data = new Uint8Array(req.file.buffer);
    let parsed;
    try {
      parsed = await pdf(new Uint8Array(data));
    } catch {
      throw new BadRequestError('PDF okunamadı. Dosyayı kontrol edin.');
    }
    if (kind === 'report' && !/\p{L}/u.test(parsed.text))
      throw new BadRequestError('Rapor metin içermeli. Taranmış görsel yerine aranabilir PDF yükleyin.');
    const plan = app.plan as { eligible: string[]; classDates?: string[] };
    const review = kind === 'report'
      ? reviewJournal(parsed.text, plan.eligible, plan.classDates)
      : kind === 'transcript' ? await reviewTranscript(req.file.buffer, res.locals.owner, app.order) : undefined;
    await db.$transaction(async (tx) => {
      const result = await tx.portalApplication.updateMany({
        where: { id: app.id, stage: app.stage, version: version(req) },
        data: { version: { increment: 1 } },
      });
      if (!result.count) throw changed();
      // Replacing an unsent draft must never expose the discarded version to staff.
      await tx.portalFile.deleteMany({ where: { applicationId: app.id, kind, submitted: false } });
      await tx.portalFile.create({ data: { applicationId: app.id, kind, data, review } });
    });
    res.sendStatus(204);
  },
);
for (const router of [student, staff]) {
  router.get('/files/:file', async (req, res) => {
    const application = router === student ? { ownerId: res.locals.owner.id } : scope(res.locals.department);
    const file = await db.portalFile.findFirst({
      where: { id: req.params.file, application, submitted: router === staff ? true : undefined },
    });
    if (!file) throw new NotFoundError();
    res
      .set('Content-Disposition', 'inline; filename="' + file.kind + '.pdf"')
      .type('application/pdf')
      .send(Buffer.from(file.data));
  });
  router.post('/:id/stage', async (req, res) => {
    const isStudent = router === student;
    const where = isStudent ? { ownerId: res.locals.owner.id } : scope(res.locals.department);
    const app = await db.portalApplication.findFirst({ where: { ...where, id: req.params.id }, include });
    if (!app) throw new NotFoundError();
    const { stage, note } = parse(
      z.object({ stage: z.nativeEnum(PortalStage), note: z.string().trim().max(800).default('') }),
      req.body,
    );
    if (isStudent) {
      const applying = ['DRAFT', 'CHANGES'].includes(app.stage) && stage === 'SUBMITTED';
      const reporting = app.stage === 'APPROVED' && stage === 'REPORT';
      if (!applying && !reporting) throw new ConflictError('Geçersiz başvuru adımı.');
      if (
        (app.stage === 'CHANGES' || reporting) &&
        !app.documents.some((d) => !d.submitted && (!reporting || d.kind === 'report'))
      ) {
        throw new BadRequestError('Önce yeni belge sürümünü yükleyin.');
      }
      const required = applying ? ['form', 'transcript'] : ['report'];
      if (required.some((kind) => !app.documents.some((doc) => doc.kind === kind)))
        throw new BadRequestError('Önce gerekli belgeleri yükleyin.');
    } else {
      if (!transition[app.stage]?.includes(stage)) throw new ConflictError('Geçersiz inceleme adımı.');
      if (
        (['CHANGES', 'DECLINED'].includes(stage) || (app.stage === 'REPORT' && stage === 'APPROVED')) &&
        !note
      )
        throw new BadRequestError('Öğrenciye gerekçeyi yazın.');
    }
    await db.$transaction(async (tx) => {
      const result = await tx.portalApplication.updateMany({
        where: { id: app.id, version: version(req), stage: app.stage },
        data: { stage, version: { increment: 1 } },
      });
      if (!result.count) throw changed();
      if (isStudent)
        await tx.portalFile.updateMany({
          where: { applicationId: app.id, submitted: false },
          data: { submitted: true },
        });
      await tx.portalEvent.create({
        data: { applicationId: app.id, stage, note, reviewerId: req.account?.id },
      });
    });
    res.sendStatus(204);
  });
}
portal.use('/student', student);
portal.use('/staff', staff);
export default portal;
