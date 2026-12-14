import type { NextFunction, Request, Response } from 'express';
import { Prisma } from '@prisma/client';
import { MulterError } from 'multer';
import { ZodError } from 'zod';
import type { ApiErrorResponse } from '@court-ai/shared-types';
import { logger } from '../config/logger.js';
import { AppError } from '../utils/errors.js';

export function errorHandler(err: unknown, req: Request, res: Response, _next: NextFunction): void {
  const correlationId = req.correlationId ?? 'unknown';

  if (err instanceof AppError) {
    const body: ApiErrorResponse = {
      error: {
        code: err.code,
        message: err.message,
        ...(err.details ? { details: err.details } : {}),
        correlationId,
      },
    };
    res.status(err.statusCode).json(body);
    return;
  }

  if (err instanceof ZodError) {
    res.status(422).json({
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Validation failed',
        details: err.issues.map((issue) => ({
          field: issue.path.join('.') || 'body',
          message: issue.message,
        })),
        correlationId,
      },
    } satisfies ApiErrorResponse);
    return;
  }

  if (err instanceof MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      res.status(413).json({
        error: {
          code: 'PAYLOAD_TOO_LARGE',
          message: 'Uploaded file exceeds the maximum allowed size.',
          correlationId,
        },
      } satisfies ApiErrorResponse);
      return;
    }
    res.status(400).json({
      error: {
        code: 'BAD_REQUEST',
        message: err.message,
        correlationId,
      },
    } satisfies ApiErrorResponse);
    return;
  }

  if (err instanceof SyntaxError && 'status' in err && (err as { status?: number }).status === 400) {
    res.status(400).json({
      error: {
        code: 'BAD_REQUEST',
        message: 'Malformed JSON request body.',
        correlationId,
      },
    } satisfies ApiErrorResponse);
    return;
  }

  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2002') {
      res.status(409).json({
        error: {
          code: 'CONFLICT',
          message: 'A record with the provided unique identifier already exists.',
          correlationId,
        },
      } satisfies ApiErrorResponse);
      return;
    }
    if (err.code === 'P2025') {
      res.status(404).json({
        error: {
          code: 'NOT_FOUND',
          message: 'Requested record was not found.',
          correlationId,
        },
      } satisfies ApiErrorResponse);
      return;
    }
    if (['P1001', 'P1002', 'P1008', 'P1017', 'P2024', 'P2028'].includes(err.code)) {
      logger.error({ errCode: err.code, correlationId }, 'Database connectivity/pool error');
      res.status(503).json({
        error: {
          code: 'SERVICE_UNAVAILABLE',
          message: 'Database is temporarily unavailable. Please try again shortly.',
          correlationId,
        },
      } satisfies ApiErrorResponse);
      return;
    }
  }

  if (err instanceof Prisma.PrismaClientInitializationError) {
    logger.error({ correlationId }, 'Database initialization error');
    res.status(503).json({
      error: {
        code: 'SERVICE_UNAVAILABLE',
        message: 'Database connection could not be established. Please try again shortly.',
        correlationId,
      },
    } satisfies ApiErrorResponse);
    return;
  }

  logger.error({ err, correlationId, path: req.originalUrl, method: req.method }, 'Unhandled error');

  res.status(500).json({
    error: {
      code: 'INTERNAL_SERVER_ERROR',
      message: 'An unexpected error occurred. Please try again later.',
      correlationId,
    },
  } satisfies ApiErrorResponse);
}
