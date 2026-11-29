import type { Request, Response, NextFunction } from 'express';
import { BadRequestError } from '../shared/errors.js';

// The first bytes of every PDF file. Checking the real content, not the
// (spoofable) multipart MIME type, is what actually proves a PDF was uploaded.
const PDF_SIGNATURE = Buffer.from('%PDF-');

// Reject an uploaded file whose bytes are not a PDF. Validates only when a file
// is present; routes that require one enforce that in their controller.
export function validatePdfSignature(req: Request, _res: Response, next: NextFunction) {
  const buffer = req.file?.buffer;
  if (buffer && !buffer.subarray(0, PDF_SIGNATURE.length).equals(PDF_SIGNATURE)) {
    return next(new BadRequestError('Yüklenen dosya geçerli bir PDF değil.'));
  }
  next();
}
