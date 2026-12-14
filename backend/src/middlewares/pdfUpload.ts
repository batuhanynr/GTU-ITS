import type { Request, Response, NextFunction } from 'express';
import { BadRequestError } from '../shared/errors.js';

// Check the header before passing the file to the PDF parser.
const PDF_SIGNATURE = Buffer.from('%PDF-');

// Reject an uploaded file whose bytes are not a PDF. Validates only when a file
// is present; routes that require one enforce that in their controller.
export function validatePdfSignature(req: Request, _res: Response, next: NextFunction) {
  const files = Array.isArray(req.files) ? [...req.files] : Object.values(req.files ?? {}).flat();
  if (req.file) files.push(req.file);
  if (files.some(file => !file.buffer.subarray(0, PDF_SIGNATURE.length).equals(PDF_SIGNATURE))) {
    return next(new BadRequestError('Yüklenen dosya geçerli bir PDF değil.'));
  }
  next();
}
