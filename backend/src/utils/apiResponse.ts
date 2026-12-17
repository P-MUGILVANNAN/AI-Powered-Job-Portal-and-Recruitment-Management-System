import { Response } from 'express';

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPrevPage: boolean;
}

export interface ApiResponseBody<T = unknown> {
  success: boolean;
  message: string;
  data?: T;
  pagination?: PaginationMeta;
  errorCode?: string;
  validationErrors?: Record<string, string[]>;
  requestId?: string;
}

export const sendSuccess = <T>(
  res: Response,
  data: T,
  message = 'Success',
  statusCode = 200,
  pagination?: PaginationMeta
): Response => {
  const body: ApiResponseBody<T> = {
    success: true,
    message,
    data,
    requestId: res.locals.requestId,
  };
  if (pagination) {
    body.pagination = pagination;
  }
  return res.status(statusCode).json(body);
};

export const sendError = (
  res: Response,
  message: string,
  statusCode = 500,
  errorCode = 'INTERNAL_ERROR',
  validationErrors?: Record<string, string[]>
): Response => {
  const body: ApiResponseBody = {
    success: false,
    message,
    errorCode,
    requestId: res.locals.requestId,
  };
  if (validationErrors) {
    body.validationErrors = validationErrors;
  }
  return res.status(statusCode).json(body);
};

export const buildPagination = (page: number, limit: number, total: number): PaginationMeta => {
  const totalPages = Math.max(1, Math.ceil(total / limit));
  return {
    page,
    limit,
    total,
    totalPages,
    hasNextPage: page < totalPages,
    hasPrevPage: page > 1,
  };
};
