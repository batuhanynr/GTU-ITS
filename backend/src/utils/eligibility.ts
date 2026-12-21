// GTÜ Mühendislik Fakültesi Staj Yönergesi (YÖ-0019 R4), Madde 8(15) ve 9(2).
export interface CurriculumCourse {
  code: string;
  name?: string | null;
  grade: string | null;
  ects: number | null;
  readable: boolean;
  pendingRetake?: boolean;
}

export interface Curriculum {
  studentId?: string | null;
  name?: string | null;
  completedEcts: number | null;
  gpa?: number | null;
  courses: CurriculumCourse[];
  needsReview?: string[];
  complete?: boolean;
  courseListVerified?: boolean;
}

interface OhsRule {
  level: string;
  codes: string[];
  namePattern: RegExp;
}

export interface EligibilityConfig {
  ectsThreshold: Record<string, number>;
  ohsCourses: OhsRule[];
}

export type EligibilityStatus = 'ELIGIBLE' | 'NOT_ELIGIBLE' | 'MANUAL_REVIEW';

type CheckStatus = 'PASS' | 'FAIL' | 'REVIEW';

export interface EligibilityResult {
  eligible: boolean | null;
  status: EligibilityStatus;
  reasons: string[];
  threshold: number | null;
  checks?: {
    ects: { completed: number | null; threshold: number; status: CheckStatus };
    ohs: { level: string; grade: string | null; absent?: boolean; status: CheckStatus }[];
  };
}

export const ELIGIBILITY_CONFIG: EligibilityConfig = {
  ectsThreshold: { STAJ1: 70, STAJ2: 120 },
  ohsCourses: [
    { level: 'I', codes: ['ENG401', 'MÜH401', 'MUH401', 'ISG101'], namePattern: /(?:sa[gğ]l[ıi][gğ].*g[üu]venl[ıiİ]|occupational health.*safety).*?\s+[Iİ1]$/iu },
    { level: 'II', codes: ['ENG402', 'MÜH402', 'MUH402', 'ISG102'], namePattern: /(?:sa[gğ]l[ıi][gğ].*g[üu]venl[ıiİ]|occupational health.*safety).*?\s+(?:[Iİ]{2}|2)$/iu }
  ]
};

const PASSING_GRADES = new Set(['AA', 'BA', 'BB', 'CB', 'CC', 'S', 'G', 'YT', 'M', 'EX']);
const FAILING_GRADES = new Set(['FF', 'FD', 'VF', 'NA', 'U', 'K', 'YZ']);
const CONDITIONAL_GRADES = new Set(['DC', 'DD']);

export function checkInternshipEligibility(
  academicRecord: Curriculum,
  internshipType: string,
  config = ELIGIBILITY_CONFIG,
): EligibilityResult {
  const threshold = config.ectsThreshold[internshipType];
  if (threshold === undefined) {
    return { eligible: false, status: 'NOT_ELIGIBLE', reasons: ['Unknown internship type'], threshold: null };
  }

  const { completedEcts = null, gpa, courses = [] } = academicRecord ?? {};
  const reasons: string[] = [];
  const latestCoursesFirst = [...courses].reverse();
  const ects = { completed: completedEcts, threshold, status: 'PASS' as CheckStatus };
  if (completedEcts === null) {
    ects.status = 'REVIEW';
    reasons.push('completedEcts unreadable');
  } else if (completedEcts < threshold) {
    ects.status = 'FAIL';
    reasons.push(`completedEcts ${completedEcts} below ${threshold}`);
  }

  const ohs = config.ohsCourses.map(({ level, codes, namePattern }) => {
    const attempts = latestCoursesFirst.filter(item => codes.includes(item.code) || (item.name && namePattern.test(item.name)));
    // An ungraded repeat does not supersede the last completed attempt.
    const course = attempts.find(item => !item.pendingRetake) ?? attempts[0];
    const grade = course?.grade ?? null;
    const absent = !course && academicRecord.courseListVerified === true;
    const result = { level, grade, status: 'REVIEW' as CheckStatus, ...(absent ? { absent: true } : {}) };
    if (!course) {
      if (absent) result.status = 'FAIL';
      reasons.push(`OHS ${level} not found`);
    } else if (!course.readable || !grade) {
      reasons.push(`OHS ${level} grade unreadable`);
    } else if (PASSING_GRADES.has(grade) || (CONDITIONAL_GRADES.has(grade) && (gpa === undefined || (gpa !== null && gpa >= 2)))) {
      result.status = 'PASS';
    } else if (FAILING_GRADES.has(grade) || (CONDITIONAL_GRADES.has(grade) && gpa !== null)) {
      result.status = 'FAIL';
      reasons.push(`OHS ${level} not passed (${grade})`);
    } else {
      reasons.push(`OHS ${level} grade needs review (${grade})`);
    }
    return result;
  });

  const checks = { ects, ohs };
  const results = [ects, ...ohs];
  if (academicRecord.needsReview?.includes('transcript coverage')) {
    reasons.push('Transcript pages or semester totals could not be verified');
    return { eligible: null, status: 'MANUAL_REVIEW', reasons, threshold, checks };
  }
  if (results.some(check => check.status === 'FAIL')) {
    return { eligible: false, status: 'NOT_ELIGIBLE', reasons, threshold, checks };
  }
  if (results.some(check => check.status === 'REVIEW')) {
    return { eligible: null, status: 'MANUAL_REVIEW', reasons, threshold, checks };
  }
  return { eligible: true, status: 'ELIGIBLE', reasons, threshold, checks };
}
