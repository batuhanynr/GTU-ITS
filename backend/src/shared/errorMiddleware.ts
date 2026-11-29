import type { ErrorRequestHandler } from 'express';
import { AppError } from './errors.js';

// Central error handler: turn typed AppErrors into their HTTP response, and anything
// else into a generic 500 (without leaking internals to the client).
export const errorMiddleware: ErrorRequestHandler = (err, _req, res, next) => {
  if (res.headersSent) return next(err);
  if (err instanceof AppError) {
    return res.status(err.statusCode).json({ error: err.message });
  }
  console.error(err);
  return res.status(500).json({ error: 'Bir şeyler yanlış gitti!' });
};
