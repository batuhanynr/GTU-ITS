import type { Request, Response } from 'express';
import { Prisma } from '@prisma/client';
import { calendarDate } from '../utils/calendarDate.js';
import { departmentAccess } from '../utils/departmentAccess.js';
import prisma from '../config/prisma.js';
import { BadRequestError, NotFoundError, ConflictError } from '../shared/errors.js';

// Get all terms
export async function getAllTerms(_req: Request, res: Response) {
  const terms = await prisma.term.findMany({
    select: { id: true, name: true, startDate: true, endDate: true },
    orderBy: { startDate: 'desc' },
  });
  return res.json(terms);
}

// Get students with internships for a specific department and term
export async function getStudentsByDepartmentAndTerm(req: Request, res: Response) {
  const departmentId = String(req.params.departmentId);
  const termId = String(req.params.termId);
  const gradeFilter = req.query.gradeFilter as string | undefined;
  const studentTypeFilter = req.query.studentTypeFilter as string | undefined;

  if (!await departmentAccess(req, res, departmentId)) return;

  // Build where clause for internship filtering
  const internshipWhere: Prisma.InternshipWhereInput = { termId: parseInt(termId) };
  if (gradeFilter && gradeFilter !== 'all') {
    if (gradeFilter === 'ungraded') internshipWhere.grade = null;
    else if (gradeFilter === 'S' || gradeFilter === 'U') internshipWhere.grade = gradeFilter;
  }

  const students = await prisma.student.findMany({
    where: {
      departmentId: parseInt(departmentId),
      internships: { some: internshipWhere },
    },
    include: {
      internships: {
        where: internshipWhere, // Apply the same filter here too
        include: {
          originalDocument: { select: { id: true } },
          company: { select: { name: true } },
          term: { select: { name: true, startDate: true, endDate: true } },
        },
      },
    },
  });

  // Create a row for EACH internship the student has in this term.
  const enrichedStudents: any[] = [];
  for (const student of students) {
    const matchingInternships = student.internships.filter(internship => {
      let matches = internship.termId === parseInt(termId);
      if (gradeFilter && gradeFilter !== 'all') {
        if (gradeFilter === 'ungraded') matches = matches && internship.grade === null;
        else if (gradeFilter === 'S' || gradeFilter === 'U') matches = matches && internship.grade === gradeFilter;
      }
      return matches;
    });

    for (const currentInternship of matchingInternships) {
      // If this is STAJ2, fetch the STAJ1 for the "previous internship" column.
      let previousInternship = null;
      if (currentInternship?.internshipOrder === 'STAJ2') {
        previousInternship = await prisma.internship.findFirst({
          where: { studentId: student.id, internshipOrder: 'STAJ1' },
          include: { company: { select: { name: true } } },
        });
      }

      enrichedStudents.push({
        id: student.id,
        studentNumber: student.id,
        name: student.name,
        email: student.email,
        phone_number: student.phone_number,
        currentInternship: {
          id: currentInternship.id,
          company: currentInternship.company.name,
          startDate: currentInternship.startDate,
          endDate: currentInternship.endDate,
          grade: currentInternship.grade,
          gradeComment: currentInternship.gradeComment,
          internshipOrder: currentInternship.internshipOrder,
          status: currentInternship.status,
          durationDays: currentInternship.durationDays,
          isErasmus: currentInternship.isErasmus,
          reportUrl: currentInternship.reportUrl,
          documentUrl: currentInternship.documentUrl,
          hasOriginalDocument: Boolean(currentInternship.originalDocument),
        },
        previousInternship: previousInternship ? {
          id: previousInternship.id,
          company: previousInternship.company.name,
          grade: previousInternship.grade,
          internshipOrder: previousInternship.internshipOrder,
        } : null,
      });
    }
  }

  // Apply student type filter
  let filteredStudents = enrichedStudents;
  if (studentTypeFilter && studentTypeFilter !== 'all') {
    if (studentTypeFilter === 'first') {
      filteredStudents = enrichedStudents.filter(s => s.currentInternship?.internshipOrder === 'STAJ1');
    } else if (studentTypeFilter === 'second') {
      filteredStudents = enrichedStudents.filter(s => s.currentInternship?.internshipOrder === 'STAJ2');
    }
  }

  return res.json(filteredStudents);
}

// Get single student details with all internships
export async function getStudentDetails(req: Request, res: Response) {
  const studentId = String(req.params.studentId);

  const student = await prisma.student.findUnique({
    where: { id: studentId },
    include: {
      department: { select: { id: true, name: true } },
      internships: { include: { company: true, term: true }, orderBy: { createdAt: 'desc' } },
    },
  });

  if (!student) throw new NotFoundError('Öğrenci bulunamadı.');
  if (!await departmentAccess(req, res, student.departmentId)) return;
  return res.json(student);
}

// Create or update student
export async function upsertStudent(req: Request, res: Response) {
  const { id, name, email, phone_number, departmentId } = req.body;

  if (!id || !name || !email || !departmentId) {
    throw new BadRequestError('Gerekli alanlar eksik.');
  }

  if (!await departmentAccess(req, res, departmentId)) return;
  const existing = await prisma.student.findUnique({ where: { id } });
  if (existing && !await departmentAccess(req, res, existing.departmentId)) return;

  try {
    const student = await prisma.student.upsert({
      where: { id },
      update: { name, email, phone_number, departmentId: parseInt(departmentId) },
      create: { id, name, email, phone_number, departmentId: parseInt(departmentId) },
      include: { department: true },
    });
    return res.json({ message: 'Öğrenci başarıyla kaydedildi.', student });
  } catch (error: any) {
    if (error?.code === 'P2002') {
      throw new BadRequestError('Bu öğrenci numarası veya e-posta zaten kullanılıyor.');
    }
    throw error;
  }
}

export async function createTerm(req: Request, res: Response) {
  const name = typeof req.body.name === 'string' ? req.body.name.trim() : '';
  const startDate = calendarDate(req.body.startDate);
  const endDate = calendarDate(req.body.endDate);
  if (!name || !startDate || !endDate || endDate < startDate) {
    throw new BadRequestError('Dönem adı ve geçerli bir tarih aralığı zorunludur.');
  }
  try {
    const term = await prisma.term.create({ data: { name, startDate, endDate } });
    return res.status(201).json(term);
  } catch (error: any) {
    if (error?.code === 'P2002') throw new ConflictError('Bu dönem adı zaten kayıtlı.');
    throw error;
  }
}
