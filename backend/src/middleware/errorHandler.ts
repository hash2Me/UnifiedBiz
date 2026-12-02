import type { NextFunction, Request, Response } from 'express';

export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: string;

  constructor(message: string, statusCode = 400, code = 'BAD_REQUEST') {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
  }
}

export function mapDatabaseError(err: unknown): AppError {
  if (err instanceof AppError) return err;

  const dbErr = err as { code?: string; sqlState?: string; message?: string; errno?: number };
  const msg = dbErr?.message || 'An unexpected error occurred';

  // MySQL SIGNAL SQLSTATE '45000' custom business rule errors from stored procedures/triggers
  if (dbErr?.sqlState === '45000' || dbErr?.errno === 1644) {
    return new AppError(msg, 400, 'BUSINESS_RULE_VIOLATION');
  }
  if (dbErr?.code === 'ER_DUP_ENTRY' || dbErr?.errno === 1062) {
    return new AppError('A record with that unique value already exists.', 409, 'DUPLICATE_ENTRY');
  }
  if (dbErr?.code === 'ER_ROW_IS_REFERENCED_2' || dbErr?.errno === 1451) {
    return new AppError(
      'This record cannot be deleted because financial or operational records depend on it.',
      409,
      'FOREIGN_KEY_RESTRICT',
    );
  }
  if (dbErr?.code === 'ER_NO_REFERENCED_ROW_2' || dbErr?.errno === 1452) {
    return new AppError('Referenced parent record does not exist.', 400, 'INVALID_REFERENCE');
  }
  if (dbErr?.code === 'ER_CHECK_CONSTRAINT_VIOLATED' || dbErr?.errno === 3819) {
    return new AppError('Input violates database validation constraints.', 400, 'CONSTRAINT_VIOLATION');
  }

  return new AppError(msg, 500, 'INTERNAL_ERROR');
}

export function notFoundHandler(_req: Request, res: Response): void {
  res.status(404).json({ error: 'API endpoint not found', code: 'NOT_FOUND' });
}

export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction): void {
  const mapped = err instanceof AppError ? err : mapDatabaseError(err);
  if (mapped.statusCode >= 500) {
    console.error('[UnifiedBiz API Error]', err);
  }
  res.status(mapped.statusCode).json({
    error: mapped.statusCode >= 500 ? 'Internal server error' : mapped.message,
    code: mapped.code,
  });
}
