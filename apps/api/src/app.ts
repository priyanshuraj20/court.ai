import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import { pinoHttp } from 'pino-http';
import { getCorsOrigins, getEnv } from './config/env.js';
import { logger } from './config/logger.js';
import { correlationIdMiddleware } from './middleware/correlation-id.js';
import { errorHandler } from './middleware/error-handler.js';
import { adminAuditRouter } from './modules/audit/audit.routes.js';
import { authRouter } from './modules/auth/auth.routes.js';
import { casesRouter, staffRouter } from './modules/cases/cases.routes.js';
import { courtAdminRouter } from './modules/court-admin/court-admin.routes.js';
import { superAdminRouter } from './modules/courts/courts.routes.js';
import { caseDocumentsRouter, documentsRouter } from './modules/documents/documents.routes.js';
import { hearingsRouter } from './modules/hearings/hearings.routes.js';
import { diagnosticsRouter, healthRouter } from './modules/health/health.routes.js';
import { judgeRouter } from './modules/judge/judge.routes.js';
import { lawyerRouter } from './modules/lawyer/lawyer.routes.js';
import { notificationsRouter } from './modules/notifications/notifications.routes.js';
import { publicRouter } from './modules/public/public.routes.js';
import { citizenRouter } from './modules/citizen/citizen.routes.js';
import { NotFoundError } from './utils/errors.js';

export function createApp(): express.Express {
  const env = getEnv();
  const app = express();

  if (env.NODE_ENV === 'production') {
    app.set('trust proxy', 1);
  }

  app.use(helmet());
  app.use(
    cors({
      origin: getCorsOrigins(),
      credentials: true,
    }),
  );
  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser());
  app.use(correlationIdMiddleware);

  if (env.NODE_ENV !== 'test') {
    app.use(
      pinoHttp({
        logger,
        genReqId: (req) => req.correlationId,
      }),
    );
  }

  app.use('/api/v1/health', healthRouter);
  app.use('/api/v1/admin/diagnostics', diagnosticsRouter);

  app.use('/api/v1/auth', authRouter);
  app.use('/api/v1/admin', superAdminRouter);
  app.use('/api/v1/admin/audit-logs', adminAuditRouter);
  app.use('/api/v1/court-admin', courtAdminRouter);
  app.use('/api/v1/staff', staffRouter);
  app.use('/api/v1/cases/:caseId/documents', caseDocumentsRouter);
  app.use('/api/v1/cases', casesRouter);
  app.use('/api/v1/hearings', hearingsRouter);
  app.use('/api/v1/documents', documentsRouter);
  app.use('/api/v1/judge', judgeRouter);
  app.use('/api/v1/lawyer', lawyerRouter);
  app.use('/api/v1/public', publicRouter);
  app.use('/api/v1/citizen', citizenRouter);
  app.use('/api/v1/notifications', notificationsRouter);

  app.use((_req, _res, next) => {
    next(new NotFoundError('Route not found'));
  });

  app.use(errorHandler);
  return app;
}
