// Shared domain constants (kills magic strings scattered across the codebase).

export const GRADE_VALUES = ['S', 'U'] as const;
export type Grade = typeof GRADE_VALUES[number];

export function isValidGrade(grade: unknown): grade is Grade {
  return typeof grade === 'string' && (GRADE_VALUES as readonly string[]).includes(grade);
}
