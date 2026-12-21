import { getDepartmentConfig } from '../utils/departmentRules.js';
import type { Request, Response } from 'express';
import { checkInternshipEligibility } from '../utils/eligibility.js';
import { parseTranscriptPdf } from '../utils/transcript.js';

export async function previewTranscriptEligibility(req: Request, res: Response) {
  if (!req.file) return res.status(400).json({ error: 'Transkript PDF’sini yükleyin.' });

  let transcript;
  try {
    transcript = await parseTranscriptPdf(req.file.buffer);
  } catch {
    return res.status(422).json({ error: 'Transkript okunamadı. GTÜ OBS üzerinden indirilen PDF’yi yükleyin.' });
  }

  if (!transcript.studentId) {
    return res.status(422).json({ error: 'Transkriptteki öğrenci numarası okunamadı.' });
  }

  const rules = req.account?.departmentId ? await getDepartmentConfig(req.account.departmentId) : undefined;
  return res.json({
    studentId: transcript.studentId,
    eligibility: {
      STAJ1: checkInternshipEligibility(transcript, 'STAJ1', rules),
      STAJ2: checkInternshipEligibility(transcript, 'STAJ2', rules)
    }
  });
}
