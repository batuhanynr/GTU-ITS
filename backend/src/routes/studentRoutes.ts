import express from 'express';
import { authenticateToken, requireRole } from '../middlewares/auth.js';
import {
    getAllTerms,
    createTerm,
    getStudentsByDepartmentAndTerm,
    getStudentDetails,
    upsertStudent
} from '../controllers/studentController.js';
import { asyncHandler } from '../shared/asyncHandler.js';

const router = express.Router();
router.use(authenticateToken, requireRole(['General Admin', 'Commission Chair', 'Commission Member']));

// Term routes
router.get('/terms', asyncHandler(getAllTerms));
router.post('/terms', requireRole(['General Admin', 'Commission Chair']), asyncHandler(createTerm));

// Student routes
router.get('/students/:departmentId/:termId', asyncHandler(getStudentsByDepartmentAndTerm));
router.get('/student/:studentId', asyncHandler(getStudentDetails));
router.post('/student', asyncHandler(upsertStudent));

export default router;
