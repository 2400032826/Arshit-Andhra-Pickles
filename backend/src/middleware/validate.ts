import { NextFunction, Request, Response } from 'express';
import { ZodSchema, ZodError } from 'zod';

export const formatZodError = (err: ZodError) =>
  err.issues.map((i) => ({
    field: i.path.join('.') || 'root',
    message: i.message,
  }));

export const validateBody =
  (schema: ZodSchema) =>
  (req: Request, res: Response, next: NextFunction): void => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      const formatted = formatZodError(result.error);
      res.status(400).json({
        success: false,
        message: formatted[0]?.message || 'Validation failed. Please check the highlighted fields.',
        errors: formatted,
      });
      return;
    }
    req.body = result.data;
    next();
  };
