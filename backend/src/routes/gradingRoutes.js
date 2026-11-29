import express from 'express';
import { gradeInternship, bulkGradeInternships } from '../controllers/gradingController.js';
import { authenticateToken, requireRole } from '../middlewares/auth.js';
import { asyncHandler } from '../shared/asyncHandler.js';

const router = express.Router();

// Grade a single internship
router.post('/grade-internship', authenticateToken, requireRole(['Commission Chair', 'Commission Member']), asyncHandler(gradeInternship));

// Bulk grade multiple internships
router.post('/grade-internships-bulk', authenticateToken, requireRole(['Commission Chair', 'Commission Member']), asyncHandler(bulkGradeInternships));

export default router;
