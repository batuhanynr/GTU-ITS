import express from 'express';
import { authenticateToken } from '../middlewares/auth.js';
import { loginLimiter, passwordResetLimiter } from '../middlewares/rateLimit.js';
import { login, forgotPassword, verifyResetCode, resetPasswordWithCode, changePassword } from '../controllers/authController.js';
import { asyncHandler } from '../shared/asyncHandler.js';

const router = express.Router();

router.post('/login', loginLimiter, asyncHandler(login));
router.post('/forgot-password', passwordResetLimiter, asyncHandler(forgotPassword));        // Step 1: Send Code
router.post('/verify-reset-code', asyncHandler(verifyResetCode));     // Step 2: Verify Code
router.post('/reset-password-secure', asyncHandler(resetPasswordWithCode)); // Step 3: Set New Password
router.post('/change-password', authenticateToken, asyncHandler(changePassword)); // Must be the logged-in user

export default router;
