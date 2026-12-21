import type { Request, Response } from 'express';
import { Prisma } from '@prisma/client';
import { createRequire } from 'module';
import { Document, Packer, Paragraph, TextRun, Table, TableRow, TableCell, WidthType, AlignmentType, PageOrientation, TableLayoutType } from 'docx';
import { calendarDate } from '../utils/calendarDate.js';
import { departmentAccess } from '../utils/departmentAccess.js';
import { checkInternshipEligibility } from '../utils/eligibility.js';
import { getDepartmentConfig } from '../utils/departmentRules.js';
import { parseTranscriptPdf } from '../utils/transcript.js';
import prisma from '../config/prisma.js';
import { isValidInternshipOrder } from '../shared/constants.js';
import { BadRequestError, NotFoundError, ConflictError } from '../shared/errors.js';

const require = createRequire(import.meta.url);
const pdf = require('pdf-parse');

/**
 * Parse an internship PDF (multipart 'file').
 * POST /api/internship/parse-pdf
 */
export async function parsePdf(req: Request, res: Response) {
  if (!req.file) throw new BadRequestError('No file uploaded');
  const parsedData = await parseInternshipPdf(req.file.buffer);
  return res.json({ success: true, data: parsedData });
}

/**
 * Create an internship from parsed data (after user approval).
 * POST /api/internship/create
 */
export async function createInternship(req: Request, res: Response) {
  const {
    studentId, studentName, studentEmail, studentPhone, companyName, contactName, contactPosition,
    startDate, endDate, duration, internshipType, termId, isErasmus = false, departmentId, reportUrl, documentUrl,
  } = req.body;

  const requiredText = (value: unknown) => typeof value === 'string' && value.trim() !== '' && value.trim().toUpperCase() !== 'NOT FOUND';
  const parsedStartDate = parseDate(startDate);
  const parsedEndDate = parseDate(endDate);
  const validId = (value: unknown) => Number.isSafeInteger(Number(value)) && Number(value) > 0;
  const parsedDuration = duration === undefined ? 20 : Number(duration);

  // Validate parsed fields before looking up or changing any database records.
  if (!requiredText(studentName) || !requiredText(companyName) || typeof studentId !== 'string' || !/^\d+$/.test(studentId) ||
      !validId(termId) || !validId(departmentId) || !parsedStartDate || !parsedEndDate || parsedEndDate < parsedStartDate ||
      !Number.isInteger(parsedDuration) || parsedDuration <= 0 ||
      (studentEmail !== undefined && studentEmail !== null && (typeof studentEmail !== 'string' || (studentEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(studentEmail)))) ||
      (studentPhone !== undefined && typeof studentPhone !== 'string')) {
    throw new BadRequestError('Öğrenci, kurum, tarih ve süre bilgilerini kontrol ediniz; eksik veya geçersiz alanlar kaydedilemez.');
  }

  if (!await departmentAccess(req, res, departmentId)) return;
  const existingStudent = await prisma.student.findUnique({ where: { id: studentId } });
  if (existingStudent && !await departmentAccess(req, res, existingStudent.departmentId)) return;
  if (existingStudent && existingStudent.departmentId !== Number(departmentId)) {
    throw new ConflictError('Belge yükleyerek öğrencinin bölümü değiştirilemez.');
  }

  if (!isValidInternshipOrder(internshipType)) {
    throw new BadRequestError('internshipType must be STAJ1 or STAJ2');
  }

  const transcriptFile = Array.isArray(req.files) ? undefined : req.files?.transcript?.[0];
  if (transcriptFile) {
    let transcript;
    try {
      transcript = await parseTranscriptPdf(transcriptFile.buffer);
    } catch {
      return res.status(422).json({ error: 'Transkript okunamadı. GTÜ OBS üzerinden indirilen PDF’yi yükleyin.' });
    }
    if (!transcript.studentId || transcript.studentId !== studentId) {
      return res.status(422).json({ error: 'Transkript, staj kaydındaki öğrenci numarasıyla eşleşmiyor.' });
    }
    const config = await getDepartmentConfig(Number(departmentId));
    const eligibility = checkInternshipEligibility(transcript, internshipType, config);
    if (eligibility.status === 'NOT_ELIGIBLE') {
      return res.status(422).json({ error: 'Öğrenci, transkriptteki AKTS veya İSG koşulunu karşılamıyor.' });
    }
    if (eligibility.status === 'MANUAL_REVIEW' && req.body.transcriptReviewed !== true) {
      return res.status(422).json({ error: 'Transkriptteki AKTS ve İSG bilgilerini manuel olarak doğrulayın.' });
    }
  }

  // If STAJ2, require any passed STAJ1 (findFirst, since a student may have retaken STAJ1).
  if (internshipType === 'STAJ2') {
    const passedStaj1 = await prisma.internship.findFirst({ where: { studentId, internshipOrder: 'STAJ1', grade: 'S' } });
    if (!passedStaj1) throw new BadRequestError('Student must pass STAJ1 (grade = S) before registering for STAJ2');
  }

  // Block only an active or passed internship of this type; a failed (U) one may be retaken next term.
  const blockingInternship = await prisma.internship.findFirst({
    where: { studentId, internshipOrder: internshipType, OR: [{ grade: null }, { grade: 'S' }] },
  });
  if (blockingInternship) throw new BadRequestError(`Student already has an active or passed ${internshipType}`);

  try {
    // Keep student and company changes only when the internship is saved.
    const internship = await prisma.$transaction(async tx => {
      // Missing PDF fields must not erase existing contact data or change ownership.
      await tx.student.upsert({
        where: { id: studentId },
        update: {
          ...(studentName?.trim() && studentName.trim().toUpperCase() !== 'NOT FOUND' ? { name: studentName.trim() } : {}),
          ...(studentEmail?.trim() && studentEmail.trim().toUpperCase() !== 'NOT FOUND' ? { email: studentEmail.trim() } : {}),
          ...(studentPhone?.trim() && studentPhone.trim().toUpperCase() !== 'NOT FOUND' ? { phone_number: studentPhone.trim() } : {}),
        },
        create: {
          id: studentId,
          name: studentName,
          email: studentEmail || `${studentId}@example.com`,
          phone_number: studentPhone || '',
          departmentId: parseInt(departmentId),
        },
      });

      const company = await tx.company.upsert({ where: { name: companyName }, update: {}, create: { name: companyName } });

      return tx.internship.create({
        data: {
          studentId,
          companyId: company.id,
          termId: parseInt(termId),
          status: 'IN_PROGRESS',
          internshipOrder: internshipType,
          durationDays: parsedDuration,
          isErasmus: isErasmus === true || isErasmus === 'true',
          companyContactName: contactName || null,
          companyContactPosition: contactPosition || null,
          startDate: parsedStartDate,
          endDate: parsedEndDate,
          grade: null,
          gradeComment: null,
          reportUrl: reportUrl || null,
          documentUrl: documentUrl || null,
          // Store the uploaded PDF bytes (cast at the Buffer/Bytes type boundary).
          ...(req.file ? { originalDocument: { create: { name: req.file.originalname, data: req.file.buffer as any } } } : {}),
        },
        include: { student: true, company: true, term: true },
      });
    });

    return res.json({ success: true, message: 'Internship created successfully', internship });
  } catch (error: any) {
    if (error?.code === 'P2002') {
      throw new BadRequestError('Duplicate entry: Student already has this internship type registered');
    }
    throw error;
  }
}

/**
 * Get all internships (with filters).
 * GET /api/internships
 */
export async function getInternships(req: Request, res: Response) {
  const studentId = req.query.studentId as string | undefined;
  const termId = req.query.termId as string | undefined;
  const departmentId = req.query.departmentId as string | undefined;
  const internshipType = req.query.internshipType as string | undefined;
  const status = req.query.status as string | undefined;

  const account = await prisma.user.findUnique({ where: { id: req.user!.userId }, include: { role: true } });
  const effectiveDepartment = account?.role?.name === 'General Admin' ? departmentId : account?.departmentId;
  if (!await departmentAccess(req, res, effectiveDepartment)) return;

  const where: Prisma.InternshipWhereInput = {};
  if (studentId) where.studentId = studentId;
  if (termId) where.termId = parseInt(termId);
  if (internshipType) where.internshipOrder = internshipType as Prisma.InternshipWhereInput['internshipOrder'];
  if (status) where.status = status as Prisma.InternshipWhereInput['status'];
  if (effectiveDepartment) where.student = { departmentId: parseInt(String(effectiveDepartment)) };

  const internships = await prisma.internship.findMany({
    where,
    include: { student: { include: { department: true } }, company: true, term: true },
    orderBy: { createdAt: 'desc' },
  });
  return res.json(internships);
}

/**
 * Update an internship (form corrections only).
 * PUT /api/internship/:id
 */
export async function updateInternship(req: Request, res: Response) {
  const id = String(req.params.id);
  const target = await prisma.internship.findUnique({ where: { id: Number(id) }, include: { student: true } });
  if (!target) throw new NotFoundError('Internship not found');
  if (!await departmentAccess(req, res, target.student.departmentId)) return;

  // Allow only form corrections; ownership, relations, and grades use separate workflows.
  const allowed = ['startDate', 'endDate', 'durationDays', 'companyContactName', 'companyContactPosition', 'isErasmus'];
  const updateData: Record<string, any> = Object.fromEntries(Object.entries(req.body).filter(([key]) => allowed.includes(key)));
  const start = updateData.startDate !== undefined ? parseDate(updateData.startDate) : target.startDate;
  const end = updateData.endDate !== undefined ? parseDate(updateData.endDate) : target.endDate;
  if (!start || !end || end < start ||
      (updateData.durationDays !== undefined && (!Number.isInteger(updateData.durationDays) || updateData.durationDays <= 0))) {
    throw new BadRequestError('Geçerli tarih ve süre giriniz.');
  }
  if (updateData.startDate) updateData.startDate = start;
  if (updateData.endDate) updateData.endDate = end;
  if (req.body.companyName !== undefined) {
    const name = typeof req.body.companyName === 'string' ? req.body.companyName.trim() : '';
    if (!name || name.toUpperCase() === 'NOT FOUND') throw new BadRequestError('Kurum adı zorunludur.');
    const company = await prisma.company.upsert({ where: { name }, update: {}, create: { name } });
    updateData.companyId = company.id;
  }

  try {
    const internship = await prisma.internship.update({
      where: { id: parseInt(id) },
      data: updateData as Prisma.InternshipUpdateInput,
      include: { student: true, company: true, term: true },
    });
    return res.json({ success: true, message: 'Internship updated successfully', internship });
  } catch (error: any) {
    if (error?.code === 'P2025') throw new NotFoundError('Internship not found');
    throw error;
  }
}

/**
 * Delete an internship.
 * DELETE /api/internship/:id
 */
export async function deleteInternship(req: Request, res: Response) {
  const id = String(req.params.id);
  const target = await prisma.internship.findUnique({ where: { id: Number(id) }, include: { student: true } });
  if (!target) throw new NotFoundError('Internship not found');
  if (!await departmentAccess(req, res, target.student.departmentId)) return;

  try {
    await prisma.internship.delete({ where: { id: parseInt(id) } });
    return res.json({ success: true, message: 'Internship deleted successfully' });
  } catch (error: any) {
    if (error?.code === 'P2025') throw new NotFoundError('Internship not found');
    throw error;
  }
}

// ========== HELPER FUNCTIONS ==========

/** Parse an internship PDF buffer and extract its fields. */
async function parseInternshipPdf(dataBuffer: Buffer) {
  try {
    const data = await pdf(dataBuffer);
    const text: string = data.text.replace(/\s+/g, ' ');

    const nameMatch = text.match(/Adı Soyadı\s*[:,"]*\s*(.*?)\s*[:,"]*\s*Öğrenci Numarası/i);
    const idMatch = text.match(/Öğrenci Numarası\s*[:,"]*\s*(\d+)/i);
    const departmentMatch = text.match(/Bölümü\s*[:,"]*\s*(.*?)\s*[:,"]*\s*Sınıfı/i);
    const studentPhoneMatch = text.match(/Cep Telefon Numarası\s*[:,"]*\s*(\d+)/i);
    const studentEmailMatch = text.match(/Eposta Adresi[:\s"]*([a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,})/i);
    const companyMatch = text.match(/Kurum\/Kuruluş Adı\s*[:,"]*\s*(.*?)\s*[:,"]*\s*Temas/i);
    const contactMatch = text.match(/Temas Kuracağı Kişinin Adı Soyadı\s*[:,"]*\s*(.*?)\s*[:,"]*\s*Görevi/i);
    const positionMatch = text.match(/Görevi\s*\/\s*Pozisyonu\s*[:,"]*\s*(.*?)\s*[:,"]*\s*Kurum\/Kuruluşun Telefon/i);
    const companyPhoneMatch = text.match(/Kurum\/Kuruluşun Telefon Numarası\s*[:,"]*\s*(.*?)\s*[:,"]*\s*Kurum\/Kuruluşun Eposta/i);
    const companyEmailMatch = text.match(/Kurum\/Kuruluşun Eposta Adresi\s*[:,"]*\s*(.*?)\s*[:,"]*\s*Kurum\/Kuruluşun Adresi/i);
    const startMatch = text.match(/Başlangıç Tarihi[:\s]*(\d{1,2}\.\d{1,2}\.\d{4})/i);
    const endMatch = text.match(/Bitiş Tarihi[:\s]*(\d{1,2}\.\d{1,2}\.\d{4})/i);
    const durationMatch = text.match(/Süresi[:\s]*(\d+)/i);
    const typeMatch = text.match(/(STAJ\s*\d+)/i);

    let startDate = startMatch ? startMatch[1] : null;
    let endDate = endMatch ? endMatch[1] : null;
    if (!startDate) {
      const altStartMatch = text.match(/Başlangıç[:\s,]*Tarihi[:\s,]*(\d{2}\.\d{2}\.\d{4})/i);
      if (altStartMatch) startDate = altStartMatch[1];
    }
    if (!endDate) {
      const altEndMatch = text.match(/Bitiş[:\s,]*Tarihi[:\s,]*(\d{2}\.\d{2}\.\d{4})/i);
      if (altEndMatch) endDate = altEndMatch[1];
    }

    const clean = (str: string | null | undefined) => {
      if (!str) return 'NOT FOUND';
      return str.replace(/["",]/g, '').trim();
    };

    return {
      studentName: nameMatch ? clean(nameMatch[1]) : 'NOT FOUND',
      studentId: idMatch ? clean(idMatch[1]) : 'NOT FOUND',
      studentDepartment: departmentMatch ? clean(departmentMatch[1]) : 'NOT FOUND',
      studentPhone: studentPhoneMatch ? clean(studentPhoneMatch[1]) : 'NOT FOUND',
      studentEmail: studentEmailMatch ? clean(studentEmailMatch[1]) : 'NOT FOUND',
      companyName: companyMatch ? clean(companyMatch[1]) : 'NOT FOUND',
      companyPhone: companyPhoneMatch ? clean(companyPhoneMatch[1]) : 'NOT FOUND',
      companyEmail: companyEmailMatch ? clean(companyEmailMatch[1]) : 'NOT FOUND',
      contactName: contactMatch ? clean(contactMatch[1]) : 'NOT FOUND',
      contactPosition: positionMatch ? clean(positionMatch[1]) : 'NOT FOUND',
      startDate,
      endDate,
      duration: durationMatch ? parseInt(durationMatch[1]) : 20,
      internshipType: typeMatch ? typeMatch[1].replace(/\s/, '') : 'STAJ1',
    };
  } catch (err) {
    console.error('PARSING ERROR:', err);
    throw new Error('Failed to parse PDF text.');
  }
}

/** Convert DD.MM.YYYY to a Date (or null). */
function parseDate(dateStr: unknown) {
  return calendarDate(dateStr);
}

/**
 * Generate the commission evaluation report (Word .docx).
 * POST /api/internship/generate-report
 */
export async function generateCommissionReport(req: Request, res: Response) {
  const { termId, departmentId, gradeFilter, studentTypeFilter, studentIds, internshipIds, includeReported } = req.body;

  if (!termId || !departmentId) throw new BadRequestError('Term ID ve Department ID gereklidir.');

  const term = await prisma.term.findUnique({ where: { id: parseInt(termId) } });
  if (!term) throw new NotFoundError('Dönem bulunamadı.');

  const department = await prisma.department.findUnique({ where: { id: parseInt(departmentId) } });
  if (!department) throw new NotFoundError('Bölüm bulunamadı.');

  if (!await departmentAccess(req, res, departmentId)) return;

  const studentWhere: Prisma.StudentWhereInput = { departmentId: parseInt(departmentId) };
  if (studentIds && Array.isArray(studentIds) && studentIds.length > 0) {
    studentWhere.id = { in: studentIds };
  }

  const whereClause: Prisma.InternshipWhereInput = {
    termId: parseInt(termId),
    student: studentWhere,
  };
  // By default only unreported internships; when regenerating, include already-reported ones.
  if (!includeReported) whereClause.isReported = false;
  // Report exactly the selected internships (early evaluation); the department filter still blocks others.
  const isSelection = Array.isArray(internshipIds) && internshipIds.length > 0;
  if (isSelection) {
    whereClause.id = { in: internshipIds.map(Number) };
  }
  if (gradeFilter && gradeFilter !== 'all') {
    whereClause.grade = gradeFilter === 'ungraded' ? null : gradeFilter;
  } else if (!isSelection) {
    // A commission evaluation report records grades, so it must exclude ungraded internships (#78).
    whereClause.grade = { not: null };
  }
  if (studentTypeFilter && studentTypeFilter !== 'all') {
    whereClause.internshipOrder = studentTypeFilter === 'first' ? 'STAJ1' : 'STAJ2';
  }

  const internships = await prisma.internship.findMany({
    where: whereClause,
    include: { student: true, company: true },
    orderBy: { studentId: 'asc' },
  });
  if (internships.length === 0) {
    throw new NotFoundError('Raporlanacak staj bulunamadı. Tüm stajlar zaten raporlanmış olabilir.');
  }

  const commissionChair = await prisma.user.findFirst({
    where: { departmentId: parseInt(departmentId), role: { name: 'Commission Chair' } },
    select: { name: true },
  });
  const commissionMembers = await prisma.user.findMany({
    where: { departmentId: parseInt(departmentId), role: { name: 'Commission Member' } },
    select: { name: true },
  });

  // Fixed widths keep student numbers and dates intact while leaving room for long company names.
  const columnWidths = [1800, 2500, 1000, 4900, 2100, 2100, 998];
  const doc = new Document({
    styles: { default: { document: { run: { font: 'Arial', size: 20 }, paragraph: { spacing: { after: 0 } } } } },
    sections: [{
      properties: {
        page: {
          size: { width: 11906, height: 16838, orientation: PageOrientation.LANDSCAPE },
          margin: { top: 720, bottom: 720, left: 720, right: 720 },
        },
      },
      children: [
        new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 200 }, children: [new TextRun({ text: 'GEBZE TEKNİK ÜNİVERSİTESİ', bold: true, size: 28 })] }),
        new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 400 }, children: [new TextRun({ text: 'KOMİSYON DEĞERLENDİRME TUTANAĞI', bold: true, size: 24 })] }),
        new Paragraph({ spacing: { after: 200 }, children: [new TextRun({ text: 'Oluşturma Tarihi: ', bold: true, size: 22 }), new TextRun({ text: new Date().toLocaleDateString('tr-TR'), size: 22 })] }),
        new Paragraph({ spacing: { after: 200 }, children: [new TextRun({ text: 'Dönem: ', bold: true, size: 22 }), new TextRun({ text: term.name, size: 22 })] }),
        new Paragraph({ spacing: { after: 400 }, children: [new TextRun({ text: 'Bölüm: ', bold: true, size: 22 }), new TextRun({ text: department.name, size: 22 })] }),
        new Paragraph({ spacing: { after: 200 }, children: [new TextRun({ text: 'Komisyon Başkanı: ', bold: true, size: 22 }), new TextRun({ text: commissionChair?.name || 'Belirtilmemiş', size: 22 })] }),
        new Paragraph({ spacing: { after: 400 }, children: [new TextRun({ text: 'Komisyon Üyeleri: ', bold: true, size: 22 }), new TextRun({ text: commissionMembers.length > 0 ? commissionMembers.map(m => m.name).join(', ') : 'Belirtilmemiş', size: 22 })] }),
        new Table({
          width: { size: 15398, type: WidthType.DXA },
          columnWidths,
          layout: TableLayoutType.FIXED,
          margins: { top: 80, bottom: 80, left: 80, right: 80 },
          rows: [
            new TableRow({
              tableHeader: true,
              cantSplit: true,
              children: ['Öğrenci No', 'Ad Soyad', 'Staj Türü', 'Staj Yeri', 'Başlangıç Tarihi', 'Bitiş Tarihi', 'Not'].map((text, index) => new TableCell({
                width: { size: columnWidths[index], type: WidthType.DXA },
                children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text, bold: true })] })],
                shading: { fill: 'CCCCCC' },
              })),
            }),
            ...internships.map(internship => new TableRow({
              cantSplit: true,
              children: [
                internship.student.id,
                internship.student.name,
                internship.internshipOrder === 'STAJ1' ? 'Staj 1' : 'Staj 2',
                internship.company.name,
                new Date(internship.startDate).toLocaleDateString('tr-TR'),
                new Date(internship.endDate).toLocaleDateString('tr-TR'),
                internship.grade || '-',
              ].map((text, index) => new TableCell({
                width: { size: columnWidths[index], type: WidthType.DXA },
                children: [new Paragraph({ text, alignment: [1, 3].includes(index) ? AlignmentType.LEFT : AlignmentType.CENTER })],
              })),
            })),
          ],
        }),
        new Paragraph({ text: '___________________________', keepNext: true, spacing: { before: 600, after: 100 } }),
        new Paragraph({ text: 'Komisyon Başkanı İmzası', alignment: AlignmentType.LEFT, spacing: { after: 400 } }),
      ],
    }],
  });

  const buffer = await Packer.toBuffer(doc);

  // Only mark graded rows actually included in this document.
  const gradedIds = internships.filter(item => item.grade !== null).map(item => item.id);
  await prisma.internship.updateMany({
    where: { ...whereClause, id: { in: gradedIds } }, data: { isReported: true },
  });

  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
  res.setHeader('Content-Disposition', `attachment; filename=Komisyon_Degerlendirme_Tutanagi_${term.name.replace(/\s/g, '_')}.docx`);
  return res.send(buffer);
}

export async function getOriginalDocument(req: Request, res: Response) {
  const internship = await prisma.internship.findUnique({ where: { id: Number(req.params.id) }, include: { student: true } });
  if (!internship) throw new NotFoundError('Staj bulunamadı.');
  if (!await departmentAccess(req, res, internship.student.departmentId)) return;
  const document = await prisma.internshipDocument.findUnique({ where: { internshipId: internship.id } });
  if (!document) throw new NotFoundError('Bu kayıt için orijinal PDF saklanmamış.');
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="staj.pdf"; filename*=UTF-8''${encodeURIComponent(document.name)}`);
  res.setHeader('Cache-Control', 'no-store');
  return res.send(Buffer.from(document.data));
}
