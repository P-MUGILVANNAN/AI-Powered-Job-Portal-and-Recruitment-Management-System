import { Request, Response, NextFunction } from 'express';
import mongoose from 'mongoose';
import { ZodError } from 'zod';
import { AppError } from '../utils/AppError';
import { sendError } from '../utils/apiResponse';
import { logger } from '../config/logger';

export const notFoundHandler = (req: Request, res: Response): void => {
  sendError(res, `Route ${req.method} ${req.originalUrl} not found`, 404, 'ROUTE_NOT_FOUND');
};

export const errorHandler = (
  err: unknown,
  req: Request,
  res: Response,
  _next: NextFunction
): void => {
  const requestId = res.locals.requestId;

  if (err instanceof AppError) {
    sendError(res, err.message, err.statusCode, err.errorCode, err.validationErrors);
    return;
  }

  if (err instanceof ZodError) {
    const validationErrors: Record<string, string[]> = {};
    for (const issue of err.issues) {
      const key = issue.path.join('.') || 'body';
      if (!validationErrors[key]) validationErrors[key] = [];
      validationErrors[key].push(issue.message);
    }
    sendError(res, 'Validation failed', 422, 'VALIDATION_ERROR', validationErrors);
    return;
  }

  if (err instanceof mongoose.Error.ValidationError) {
    const validationErrors: Record<string, string[]> = {};
    for (const [field, error] of Object.entries(err.errors)) {
      validationErrors[field] = [error.message];
    }
    sendError(res, 'Database validation failed', 422, 'DB_VALIDATION_ERROR', validationErrors);
    return;
  }

  if (err instanceof mongoose.Error.CastError) {
    sendError(res, `Invalid ${err.path}: ${err.value}`, 400, 'INVALID_IDENTIFIER');
    return;
  }

  if (typeof err === 'object' && err !== null && 'code' in err && (err as { code: number }).code === 11000) {
    sendError(res, 'Duplicate record already exists', 409, 'DUPLICATE_KEY');
    return;
  }

  logger.error('Unhandled error', { requestId, err });
  const message =
    process.env.NODE_ENV === 'production'
      ? 'An unexpected error occurred'
      : err instanceof Error
        ? err.message
        : 'Internal server error';
  sendError(res, message, 500, 'INTERNAL_ERROR');
};
