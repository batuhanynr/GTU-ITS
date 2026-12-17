import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { PrismaClient, type PortalStage } from '@prisma/client';
import { demoRecordPdf } from './demo-record-pdf.js';
import { calendar } from '../src/portal/calendar.js';
import { demoEnabled } from '../src/portal/demo.js';
import { demoScenarios, demoStudentId } from '../src/portal/demo-scenarios.js';

const url = new URL(process.env.DATABASE_URL ?? 'postgresql://invalid/');
const validTarget = process.env.APP_ENV === 'staging'
  ? url.hostname === 'db' && url.pathname === '/gtu_its_staging'
  : ['localhost', '127.0.0.1'].includes(url.hostname) && /^\/its_(portal|demo)_\w+$/.test(url.pathname);
if (!demoEnabled() || !validTarget) throw new Error('Use the dedicated local or staging demo database.');

const command = process.argv[2] ?? 'refresh';
if (!['refresh', 'seed', 'reset'].includes(command)) throw new Error('Use seed, refresh or reset.');
const code = process.env.DEMO_STUDENT_CODE;
const staffPassword = process.env.DEMO_STAFF_PASSWORD;
if (!code || code.length < 24 || !staffPassword || staffPassword.length < 24) {
  throw new Error('Set DEMO_STUDENT_CODE, DEMO_STAFF_PASSWORD.');
}

const db = new PrismaClient();
const departmentName = 'Bilgisayar Mühendisliği (İngilizce)';
const ids = Array.from({ length: 150 }, (_, i) => demoStudentId(i));
const numbers = ids.map((_, i) => String(990000124001 + i));
const firstNames = ['Deniz', 'Elif', 'Mert', 'Selin', 'Eren', 'Zeynep', 'Can', 'Ada', 'Bora', 'Ece', 'Arda', 'Işıl', 'Cem', 'Eylül', 'Ali'];
const lastNames = ['Örnek', 'Yelken', 'Uslu', 'Aydın', 'Sözen', 'Gürel', 'Demir', 'Ekin', 'Güneş', 'Işık'];
const companyPrefixes = ['Kuzey Rota', 'Açık Ufuk', 'Mavi Rota', 'Yeşil Vadi', 'Ardıç', 'Günışığı', 'Kıyı'];
const companyFields = ['Yazılım', 'Veri Analitiği', 'Gömülü Sistemler', 'Test Otomasyonu', 'Bulut Teknolojileri'];
const day = (iso: string) => new Date(iso + 'T00:00:00.000Z');
const periods = [
  ['2025 Yaz (Demo)', '2025-06-16', '2025-09-19'],
  ['2025–2026 Ara Dönem (Demo)', '2026-01-19', '2026-02-13'],
  ['2026 Yaz (Demo)', '2026-06-15', '2026-09-18'],
  ['2026–2027 Güz (Demo)', '2026-09-28', '2027-01-15'],
  ['2026–2027 Dönem Arası (Staging)', '2027-01-18', '2027-02-19'],
];
const outcomes: Record<string, { stage: PortalStage; note: string }[]> = {
  SUBMITTED: [{ stage: 'SUBMITTED', note: 'Başvuru komisyona gönderildi.' }],
  REVIEW: [{ stage: 'REVIEW', note: 'Komisyon incelemeye başladı.' }],
  CHANGES: [{ stage: 'CHANGES', note: 'Çalışma alanı ve görevlerinizi başvuru formunda açıklayın.' }],
  APPROVED: [{ stage: 'APPROVED', note: 'Başvuru onaylandı.' }],
  DECLINED: [{ stage: 'DECLINED', note: 'Başvurudaki iş tanımı bölümün staj kapsamına uymuyor.' }],
  REPORT: [{ stage: 'REPORT', note: 'Özet ve günlük tek PDF olarak gönderildi.' }],
  RECEIVED: [{ stage: 'RECEIVED', note: 'Dijital rapor teslim alındı.' }],
};
const notes = (stage: PortalStage) => ({
  DRAFT: [],
  SUBMITTED: ['SUBMITTED'],
  REVIEW: ['SUBMITTED', 'REVIEW'],
  CHANGES: ['SUBMITTED', 'REVIEW', 'CHANGES'],
  DECLINED: ['SUBMITTED', 'REVIEW', 'DECLINED'],
  APPROVED: ['SUBMITTED', 'REVIEW', 'APPROVED'],
  REPORT: ['SUBMITTED', 'REVIEW', 'APPROVED', 'REPORT'],
  RECEIVED: ['SUBMITTED', 'REVIEW', 'APPROVED', 'REPORT', 'RECEIVED'],
})[stage].flatMap((value) => outcomes[value]);

try {
  const [codeHash, password] = await Promise.all([
    bcrypt.hash(code, 12),
    bcrypt.hash(staffPassword, 12),
  ]);
  await db.$transaction(async (tx) => {
    const department = await tx.department.upsert({ where: { name: departmentName }, update: {}, create: { name: departmentName } });
    const staff = [];
    for (let i = 0; i < 5; i++) {
      const roleName = i === 0 ? 'Commission Chair' : 'Commission Member';
      const role = await tx.role.upsert({ where: { name: roleName }, create: { name: roleName }, update: {} });
      const username = i === 0 ? 'ceng_chair' : 'ceng_member' + i;
      const existing = await tx.user.findUnique({ where: { username } });
      // Preserve the existing commission members and their credentials.
      if (existing) {
        if (existing.departmentId !== department.id || existing.roleId !== role.id) throw new Error('Commission fixture username conflicts with an existing account.');
        staff.push(existing);
      } else {
        staff.push(await tx.user.create({ data: { username, email: i < 3 ? username + '@example.com' : username + '@example.test', name: ['Ahmet Yılmaz', 'Mehmet Kaya', 'Ayşe Demir', 'Nehir Örnek', 'Ozan Örnek'][i], password, roleId: role.id, departmentId: department.id } }));
      }
    }
    if (process.argv.includes('--ceng-only')) {
      if (process.env.APP_ENV !== 'staging') throw new Error('--ceng-only applies only to the staging database.');
      const legacyUsers = ['eeng_chair', 'eeng_member1', 'eeng_member2', 'meng_chair', 'meng_member1', 'meng_member2'];
      for (const username of legacyUsers) {
        await tx.user.deleteMany({ where: { username, email: username + '@gtu.edu.tr' } });
      }
    }
    const terms = [];
    for (const [name, start, end] of periods) {
      terms.push(await tx.term.upsert({ where: { name }, update: {}, create: { name, startDate: day(start), endDate: day(end) } }));
    }
    const companies = [];
    for (const prefix of companyPrefixes) {
      for (const field of companyFields) {
        const name = prefix + ' ' + field;
        companies.push(await tx.company.upsert({ where: { name }, update: {}, create: { name } }));
      }
    }
    if (command === 'reset') {
      await tx.portalApplication.deleteMany({ where: { ownerId: { in: ids } } });
      // Keep records manually added in other terms.
      await tx.internship.deleteMany({ where: { studentId: { in: numbers }, termId: { in: terms.map((term) => term.id) } } });
    }
    for (const [index, id] of ids.entries()) {
      const number = numbers[index];
      const email = 'demo.student.' + (index + 1) + '@example.test';
      const name = firstNames[index % firstNames.length] + ' ' + lastNames[Math.floor(index / firstNames.length)];
      await tx.student.upsert({ where: { id: number }, update: {}, create: { id: number, name, email, phone_number: '05000000000', departmentId: department.id } });
      const account = await tx.portalAccount.upsert({ where: { id }, create: { id, email, number, name, codeHash, departmentId: department.id }, update: command === 'reset' ? { codeHash, sessionHash: null, expiresAt: null } : {} });
      const company = companies[index % companies.length];
      if (index < 106 || (index >= 134 && index < 140)) {
        const period = index < 24 ? 0 : index < 38 ? 1 : index < 99 || index >= 134 ? 2 : 3;
        const term = terms[period];
        const grade = index >= 97 ? null : index >= 92 ? 'U' : 'S';
        const status = grade ? 'COMPLETED' : period === 3 ? 'IN_PROGRESS' : 'AWAITING_EVALUATION';
        const range = [
          ['2025-06-16', '2025-07-11'],
          ['2026-01-19', '2026-02-13'],
          ['2026-08-03', '2026-08-28'],
          ['2026-12-01', '2026-12-28'],
        ][period];
        await tx.internship.upsert({
          where: { studentId_internshipOrder_termId: { studentId: number, internshipOrder: 'STAJ1', termId: term.id } },
          create: { studentId: number, internshipOrder: 'STAJ1', termId: term.id, companyId: company.id, durationDays: 20, status, grade, startDate: day(range[0]), endDate: day(range[1]), gradeComment: grade === 'U' ? 'Günlükte yapılan çalışmalar yeterince belgelenmemiş.' : null },
          update: {},
        });
      }
      let stage: PortalStage | undefined;
      if (index < 9 || (index >= 106 && index < 111)) stage = 'SUBMITTED';
      else if (index >= 99 && index < 106) stage = 'REVIEW';
      else if (index >= 111 && index < 117) stage = 'CHANGES';
      else if (index >= 117 && index < 128) stage = 'APPROVED';
      else if (index >= 128 && index < 133) stage = 'DECLINED';
      else if (index >= 134 && index < 140) stage = index % 2 ? 'REPORT' : 'RECEIVED';
      if (!stage) continue;
      const reportStage = stage === 'REPORT' || stage === 'RECEIVED';
      const order = index < 9 ? 'STAJ2' : 'STAJ1';
      const term = terms[reportStage ? 2 : 4];
      const start = reportStage ? '2026-08-03' : '2027-01-18';
      const end = reportStage ? '2026-08-28' : '2027-02-12';
      const plan = calendar({ termId: term.id, mode: 'BREAK', start, end, work: [1, 2, 3, 4, 5], classes: [] }, term);
      const applicantCompany = order === 'STAJ2' ? companies[(index + 7) % companies.length].name : company.name;
      const details = [name, 'Student No: ' + number, applicantCompany, order + ' / ' + start + ' to ' + end];
      const form = demoRecordPdf('Internship application', [...details, 'Work plan: validate data and test reports.']);
      const transcript = demoRecordPdf('Transcript', [name, 'Student No: ' + number, 'Completed ECTS: 120', 'ENG401 BB  /  ENG402 BB']);
      const report = demoRecordPdf('Internship summary and daily journal', [...details, 'Summary: Tested an inventory application.', ...Array.from({length: 20}, (_, i) => 'Day ' + (i + 1) + ': Checked validation rule ' + (i + 1) + ' against sample data.')]);
      await tx.portalApplication.upsert({
        where: { ownerId_termId_order: { ownerId: account.id, termId: term.id, order } },
        update: {},
        create: {
          ownerId: account.id, order, termId: term.id, company: applicantCompany,
          stage, plan,
          events: { create: notes(stage).map((event, offset) => ({
            ...event, reviewerId: ['SUBMITTED', 'REPORT'].includes(event.stage) ? null : staff[index % staff.length].id,
            createdAt: day(reportStage ? '2026-09-0' + (offset + 1) : '2026-12-' + (11 + offset)),
          })) },
          documents: { create: [
            { kind: 'form', data: form, submitted: true },
            { kind: 'transcript', data: transcript, submitted: true },
            ...(reportStage ? [{ kind: 'report', data: report, submitted: true }] : []),
          ] },
        },
      });
    }
  }, { timeout: 90000 });
  console.log('Sample students, internships and commission ready.');
  console.log('Sign in to select scenarios with demo.student.' + (ids.indexOf(demoScenarios[0].id) + 1) + '@example.test.');
} finally {
  await db.$disconnect();
}
