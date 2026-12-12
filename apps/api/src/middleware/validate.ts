import type { NextFunction, Request, Response } from 'express';
import type { ZodSchema } from 'zod';
import { ValidationError } from '../utils/errors.js';

type ValidationPart = 'body' | 'query' | 'params';

export function validate<T>(schema: ZodSchema<T>, part: ValidationPart = 'body') {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const parsed = schema.safeParse(req[part]);
    if (!parsed.success) {
      const details = parsed.error.issues.map((issue) => ({
        field: issue.path.join('.') || part,
        message: issue.message,
      }));
      next(new ValidationError('Validation failed', details));
      return;
    }
    // Store validated data back onto request
    (req as unknown as Record<ValidationPart, T>)[part] = parsed.data;
    next();
  };
}
