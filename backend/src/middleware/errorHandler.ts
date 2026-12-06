import { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';
import { formatZodError } from './validate';

export class HttpError extends Error {
  statusCode: number;
  errors?: Array<{ field: string; message: string }>;
  code?: string;
  constructor(
    statusCode: number,
    message: string,
    errors?: Array<{ field: string; message: string }>,
    code?: string
  ) {
    super(message);
    this.statusCode = statusCode;
    this.errors = errors;
    this.code = code;
  }
}

export const notFoundHandler = (_req: Request, res: Response): void => {
  res.status(404).json({ success: false, message: 'Resource not found.' });
};

export const errorHandler = (
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
): void => {
  if (err instanceof HttpError) {
    res.status(err.statusCode).json({
      success: false,
      message: err.message,
      ...(err.code ? { code: err.code } : {}),
      ...(err.errors ? { errors: err.errors } : {}),
    });
    return;
  }

  if (err instanceof ZodError) {
    const formatted = formatZodError(err);
    res.status(400).json({
      success: false,
      message: formatted[0]?.message || 'Validation failed.',
      errors: formatted,
    });
    return;
  }

  const anyErr = err as { name?: string; code?: number; message?: string };
  if (anyErr?.name === 'ValidationError') {
    res.status(400).json({ success: false, message: anyErr.message || 'Invalid data provided.' });
    return;
  }

  if (anyErr?.code === 11000) {
    res.status(409).json({ success: false, message: 'A record with this unique value already exists.' });
    return;
  }

  if (anyErr?.name === 'CastError') {
    res.status(400).json({ success: false, message: 'Invalid identifier format.' });
    return;
  }

  console.error('[Error]', err);
  res.status(500).json({
    success: false,
    message: 'An unexpected server error occurred. Please try again.',
  });
};
