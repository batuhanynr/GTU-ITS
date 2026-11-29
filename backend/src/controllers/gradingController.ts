import type { Request, Response } from 'express';
import { departmentAccess } from '../utils/departmentAccess.js';
import prisma from '../config/prisma.js';
import { isValidGrade } from '../shared/constants.js';
import { applyGrade } from '../modules/grading/gradingService.js';
import { BadRequestError, NotFoundError, ConflictError } from '../shared/errors.js';

/**
 * Grade a single internship.
 * POST /api/grade-internship
 */
export async function gradeInternship(req: Request, res: Response) {
  const { internshipId, grade, gradeComment, expectedGrade, expectedGradeComment } = req.body;

  // internshipId targets the exact record.
  if (!internshipId || !grade) {
    throw new BadRequestError('Missing required fields: internshipId and grade are required');
  }
  if (!isValidGrade(grade)) {
    throw new BadRequestError('Grade must be either "S" or "U"');
  }

  const target = await prisma.internship.findUnique({
    where: { id: Number(internshipId) }, include: { student: true },
  });
  if (!target) throw new NotFoundError('Internship not found');
  if (!await departmentAccess(req, res, target.student.departmentId)) return;

  // The single endpoint only locks the grade when the client sent what it last saw.
  const updated = await applyGrade(target.id, { grade, gradeComment, expectedGrade, expectedGradeComment }, { alwaysLockGrade: false });
  if (!updated) throw new ConflictError('Conflict: grade was changed by someone else');

  const updatedInternship = await prisma.internship.findUnique({
    where: { id: target.id },
    include: {
      student: { select: { id: true, name: true, email: true } },
      company: { select: { id: true, name: true } },
    },
  });

  return res.json({ message: 'Internship graded successfully', internship: updatedInternship });
}

/**
 * Bulk grade multiple internships. Each row succeeds or fails independently so a partial
 * failure is reported rather than aborting the whole request.
 * POST /api/grade-internships-bulk
 */
export async function bulkGradeInternships(req: Request, res: Response) {
  const { grades } = req.body;
  if (!Array.isArray(grades) || grades.length === 0) {
    throw new BadRequestError('grades array is required and must not be empty');
  }

  const results: Array<Record<string, unknown>> = [];
  const errors: Array<Record<string, unknown>> = [];

  for (const gradeData of grades) {
    // A null/malformed row becomes a per-row error instead of a 500 after partial writes.
    if (!gradeData || typeof gradeData !== 'object') {
      errors.push({ error: 'Malformed grade row' });
      continue;
    }
    const { internshipId, studentId, internshipOrder, grade, gradeComment, expectedGradeComment } = gradeData;

    // internshipId identifies the exact record; studentId/order are kept only for error context.
    if (!internshipId || !grade) {
      errors.push({ internshipId, studentId, internshipOrder, error: 'Missing required fields' });
      continue;
    }
    if (!isValidGrade(grade)) {
      errors.push({ internshipId, studentId, internshipOrder, error: 'Grade must be either "S" or "U"' });
      continue;
    }

    try {
      const target = await prisma.internship.findUnique({
        where: { id: Number(internshipId) }, include: { student: true },
      });
      if (!target) {
        errors.push({ internshipId, studentId, internshipOrder, error: 'Internship not found' });
        continue;
      }
      // departmentAccess writes to a response; capture its message per row via a tiny stub.
      let accessError: string | undefined;
      const accessResponse = { status: () => ({ json: (value: { error?: string }) => { accessError = value.error; } }) };
      if (!await departmentAccess(req, accessResponse as unknown as Response, target.student.departmentId)) {
        errors.push({ internshipId, studentId, internshipOrder, error: accessError });
        continue;
      }
      // A bulk save always carries the grade baseline, so the grade lock is always applied.
      const updated = await applyGrade(
        target.id,
        { grade, gradeComment, expectedGrade: gradeData.expectedGrade, expectedGradeComment },
        { alwaysLockGrade: true },
      );
      if (!updated) {
        errors.push({ internshipId, studentId, internshipOrder, error: 'Conflict: grade was changed by someone else' });
        continue;
      }

      results.push({ internshipId, studentId, internshipOrder, success: true });
    } catch (error: any) {
      console.error(`Error grading internship ${internshipId} (student ${studentId}):`, error);
      errors.push({
        internshipId, studentId, internshipOrder,
        error: error?.code === 'P2025' ? 'Internship not found' : 'Failed to grade',
        details: error?.message,
      });
    }
  }

  return res.json({
    message: 'Bulk grading completed',
    successCount: results.length,
    errorCount: errors.length,
    results,
    errors,
  });
}
