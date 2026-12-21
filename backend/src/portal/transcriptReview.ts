import { parseTranscriptPdf } from '../utils/transcript.js';
import { checkInternshipEligibility } from '../utils/eligibility.js';
import { getDepartmentConfig } from '../utils/departmentRules.js';

export async function reviewTranscript(file: Buffer, owner: { number: string; departmentId: number }, order: string) {
  const transcript = await parseTranscriptPdf(file).catch(() => null);
  if (!transcript?.studentId) return { kind: 'transcript', unreadable: true };
  if (transcript.studentId !== owner.number) return { kind: 'transcript', mismatch: true };
  const rules = await getDepartmentConfig(owner.departmentId);
  const { status, checks, threshold } = checkInternshipEligibility(transcript, order, rules);
  return {
    kind: 'transcript', status, threshold, completed: transcript.completedEcts,
    missingOhs: checks?.ohs.filter(c => c.absent).map(c => c.level) ?? [],
    ohs: checks?.ohs.map(c => c.status) ?? [],
  };
}
