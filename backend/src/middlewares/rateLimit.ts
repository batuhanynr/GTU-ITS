import rateLimit from 'express-rate-limit';

// Per-IP throttling for the unauthenticated entry points. Limits are generous
// enough for real users (and CI) but stop password brute-force and reset-email
// flooding. Requires `trust proxy` so the client IP (not Nginx) is the key.

const WINDOW_MS = 15 * 60 * 1000; // 15 minutes

// Login is the brute-force target; allow a handful of retries per window.
export const loginLimiter = rateLimit({
  windowMs: WINDOW_MS,
  limit: 10,
  skipSuccessfulRequests: true,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: 'Çok fazla giriş denemesi yapıldı. Lütfen biraz sonra tekrar deneyin.' },
});

// Forgot-password sends an email each time; cap it to prevent inbox flooding.
export const passwordResetLimiter = rateLimit({
  windowMs: WINDOW_MS,
  limit: 5,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: 'Çok fazla şifre sıfırlama isteği. Lütfen biraz sonra tekrar deneyin.' },
});
