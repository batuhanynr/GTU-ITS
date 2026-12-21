import express from 'express';
import { authenticateToken, requireRole } from '../middlewares/auth.js';
import { memberScope } from '../middlewares/memberScope.js';
import {
    getAllDepartments, getRules, saveRules,
    getDepartmentChair,
    createCommissionChair,
    removeCommissionChair,
    getCommissionChairs,
    assignCommissionChair,
    getCommissionStatus,
    getDepartmentMembers,
    createCommissionMember,
    removeCommissionMember
} from '../controllers/departmentController.js';
import { asyncHandler } from '../shared/asyncHandler.js';

const router = express.Router();
router.use(authenticateToken);

// Department routes
router.get('/departments', asyncHandler(getAllDepartments));

router.get('/departments/:id/rules', requireRole(['General Admin']), asyncHandler(getRules));
router.put('/departments/:id/rules', requireRole(['General Admin']), asyncHandler(saveRules));

// Commission Chair routes
router.get('/department-chair/:departmentId', requireRole(['General Admin']), asyncHandler(getDepartmentChair));
router.post('/create-commission-chair', requireRole(['General Admin']), asyncHandler(createCommissionChair));
router.delete('/remove-commission-chair/:userId', requireRole(['General Admin']), asyncHandler(removeCommissionChair));
router.get('/commission-chairs', requireRole(['General Admin']), asyncHandler(getCommissionChairs));
router.post('/assign-commission-chair', requireRole(['General Admin']), asyncHandler(assignCommissionChair));

// Commission Member routes
router.get('/department-members/:departmentId', requireRole(['General Admin', 'Commission Chair']), memberScope, asyncHandler(getDepartmentMembers));
router.post('/create-commission-member', requireRole(['General Admin', 'Commission Chair']), memberScope, asyncHandler(createCommissionMember));
router.delete('/remove-commission-member/:userId', requireRole(['General Admin', 'Commission Chair']), memberScope, asyncHandler(removeCommissionMember));

// Commission Status
router.get('/commission-status', requireRole(['General Admin']), asyncHandler(getCommissionStatus));

export default router;
