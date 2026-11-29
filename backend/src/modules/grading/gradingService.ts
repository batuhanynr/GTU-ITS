import { Prisma } from '@prisma/client';
import prisma from '../../config/prisma.js';

export interface GradeInput {
  grade: string;
  gradeComment?: string | null;
  expectedGrade?: string | null;
  expectedGradeComment?: string | null;
}

export interface ApplyGradeOptions {
  // Bulk saves always carry the grade baseline, so a missing expectedGrade means the
  // client expected an ungraded record. The single endpoint only locks the grade when
  // expectedGrade is explicitly provided.
  alwaysLockGrade: boolean;
}

// Build the optimistic-lock WHERE: the expected prior value goes in the WHERE so two
// parallel writes with the same expectation cannot both succeed (no read-then-update race).
function buildWhere(id: number, input: GradeInput, alwaysLockGrade: boolean): Prisma.InternshipWhereInput {
  const where: Prisma.InternshipWhereInput = { id };
  if (alwaysLockGrade || input.expectedGrade !== undefined) {
    where.grade = input.expectedGrade ?? null;
  }
  if (input.expectedGradeComment !== undefined) {
    where.gradeComment = input.expectedGradeComment ?? null;
  }
  return where;
}

/**
 * Apply a grade atomically with an optimistic lock.
 * Returns true if a row was updated, false on a conflict (the stored value changed).
 */
export async function applyGrade(id: number, input: GradeInput, options: ApplyGradeOptions): Promise<boolean> {
  const result = await prisma.internship.updateMany({
    where: buildWhere(id, input, options.alwaysLockGrade),
    data: {
      grade: input.grade,
      gradeComment: input.gradeComment || null,
      status: 'COMPLETED',
    },
  });
  return result.count > 0;
}
