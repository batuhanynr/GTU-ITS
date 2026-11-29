import express from 'express';
import { authenticateToken, requireRole } from '../middlewares/auth.js';
import { createUser, getAllUsers } from '../controllers/userController.js';
import { asyncHandler } from '../shared/asyncHandler.js';

const router = express.Router();

// Limit admin checks to account routes so other mounted APIs remain reachable.
router.post('/kullanici', authenticateToken, requireRole(['General Admin']), asyncHandler(createUser));
router.get('/kullanicilar', authenticateToken, requireRole(['General Admin']), asyncHandler(getAllUsers));

export default router;
