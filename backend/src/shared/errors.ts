// Typed error hierarchy. Throw these from services/controllers and let the central
// error middleware turn them into HTTP responses (keeps error handling in one place).

interface AppErrorOptions {
  code?: string;
  details?: unknown;
}

export class AppError extends Error {
  readonly statusCode: number;
  readonly code?: string;
  readonly details?: unknown;

  constructor(message: string, statusCode = 500, options: AppErrorOptions = {}) {
    super(message);
    this.name = new.target.name;
    this.statusCode = statusCode;
    this.code = options.code;
    this.details = options.details;
  }
}

export class BadRequestError extends AppError {
  constructor(message: string, options?: AppErrorOptions) { super(message, 400, options); }
}
export class UnauthorizedError extends AppError {
  constructor(message = 'Giriş yapmalısınız.', options?: AppErrorOptions) { super(message, 401, options); }
}
export class ForbiddenError extends AppError {
  constructor(message = 'Bu işlem için yetkiniz yok.', options?: AppErrorOptions) { super(message, 403, options); }
}
export class NotFoundError extends AppError {
  constructor(message = 'Bulunamadı.', options?: AppErrorOptions) { super(message, 404, options); }
}
export class ConflictError extends AppError {
  constructor(message: string, options?: AppErrorOptions) { super(message, 409, options); }
}
