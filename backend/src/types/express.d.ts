import 'express';

// Request fields set by our auth middlewares (authenticateToken sets `user`,
// requireRole sets `account`). Declared so controllers can read them typed.
declare global {
  namespace Express {
    interface Request {
      user?: { userId: number; email?: string };
      account?: { id: number; departmentId?: number | null; role?: { name: string } };
    }
  }
}

export {};
