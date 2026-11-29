import type { Request, Response, NextFunction, RequestHandler } from 'express';

// Wrap an async route handler so a rejected promise is forwarded to the error middleware
// instead of crashing or hanging. Lets handlers throw typed errors and skip try/catch.
export function asyncHandler(fn: (req: Request, res: Response, next: NextFunction) => unknown): RequestHandler {
  return (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
}
