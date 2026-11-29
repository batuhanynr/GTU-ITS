import type { Request, Response } from 'express';
import { parseCurriculumStatusPdf } from '../utils/curriculumStatus.js';
import { checkInternshipEligibility } from '../utils/eligibility.js';
import { isValidInternshipOrder } from '../shared/constants.js';
import { BadRequestError } from '../shared/errors.js';

/**
 * Parse an uploaded curriculum status PDF.
 * POST /api/curriculum/parse-pdf  (multipart: field 'file')
 */
export async function parseCurriculum(req: Request, res: Response) {
  if (!req.file) {
    throw new BadRequestError('No file uploaded');
  }
  const data = await parseCurriculumStatusPdf(req.file.buffer);
  // data.needsReview lists missing/unreadable fields for manual review.
  return res.json({ success: true, data });
}

/**
 * Parse a curriculum status PDF and decide internship eligibility.
 * POST /api/curriculum/eligibility  (multipart: field 'file', body: internshipType)
 */
export async function checkEligibility(req: Request, res: Response) {
  const { internshipType } = req.body;
  if (!isValidInternshipOrder(internshipType)) {
    throw new BadRequestError('internshipType must be STAJ1 or STAJ2');
  }
  if (!req.file) {
    throw new BadRequestError('No file uploaded');
  }
  const curriculum = await parseCurriculumStatusPdf(req.file.buffer);
  const eligibility = checkInternshipEligibility(curriculum, internshipType);
  // status is ELIGIBLE / NOT_ELIGIBLE / MANUAL_REVIEW; reasons explain the decision.
  return res.json({ success: true, curriculum, eligibility });
}
