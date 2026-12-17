export class AppError extends Error {
  public readonly statusCode: number;
  public readonly errorCode: string;
  public readonly validationErrors?: Record<string, string[]>;
  public readonly isOperational: boolean;

  constructor(
    message: string,
    statusCode = 400,
    errorCode = 'BAD_REQUEST',
    validationErrors?: Record<string, string[]>
  ) {
    super(message);
    this.statusCode = statusCode;
    this.errorCode = errorCode;
    this.validationErrors = validationErrors;
    this.isOperational = true;
    Error.captureStackTrace(this, this.constructor);
  }
}
