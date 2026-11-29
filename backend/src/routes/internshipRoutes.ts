import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import multer from 'multer';
import {
  parsePdf,
  getOriginalDocument,
  createInternship,
  getInternships,
  updateInternship,
  deleteInternship,
  generateCommissionReport
} from '../controllers/internshipController.js';
import { authenticateToken, requireRole } from '../middlewares/auth.js';
import { validatePdfSignature } from '../middlewares/pdfUpload.js';
import { asyncHandler } from '../shared/asyncHandler.js';

const router = express.Router();

// Configure multer for file uploads (store in memory)
const upload = multer({ 
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024 // 10MB limit
  },
  fileFilter: (req, file, cb) => {
    if (file.mimetype === 'application/pdf') {
      cb(null, true);
    } else {
      cb(new Error('Only PDF files are allowed'));
    }
  }
});

// Authenticate before accepting document uploads.
router.post('/internship/parse-pdf', authenticateToken, requireRole(['General Admin', 'Commission Chair', 'Commission Member']), upload.single('file'), validatePdfSignature, asyncHandler(parsePdf));

function readUploadData(req: Request, res: Response, next: NextFunction) {
  if (req.body.data !== undefined) {
    try { req.body = JSON.parse(req.body.data); }
    catch { return res.status(400).json({ error: 'Geçersiz kayıt bilgisi.' }); }
  }
  next();
}

router.get('/internship/:id/document', authenticateToken, requireRole(['Commission Chair', 'Commission Member', 'General Admin']), asyncHandler(getOriginalDocument));

// Create internship from parsed data (requires authentication)
router.post('/internship/create', authenticateToken, requireRole(['Commission Chair', 'Commission Member', 'General Admin']), upload.single('file'), validatePdfSignature, readUploadData, asyncHandler(createInternship));

// Get internships with filters
router.get('/internships', authenticateToken, asyncHandler(getInternships));

// Update internship
router.put('/internship/:id', authenticateToken, requireRole(['Commission Chair', 'Commission Member', 'General Admin']), asyncHandler(updateInternship));

// Delete internship
router.delete('/internship/:id', authenticateToken, requireRole(['Commission Chair', 'General Admin']), asyncHandler(deleteInternship));

// Generate commission evaluation report
router.post('/internship/generate-report', authenticateToken, requireRole(['Commission Chair', 'Commission Member', 'General Admin']), asyncHandler(generateCommissionReport));

export default router;
