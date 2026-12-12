import { Router } from 'express';
import { z } from 'zod';
import { requireAuth, requireRole } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { listAuditLogs } from './audit.service.js';

const auditQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  courtId: z.string().uuid().optional(),
  actorId: z.string().uuid().optional(),
  action: z.string().trim().max(100).optional(),
  targetType: z.string().trim().max(100).optional(),
  fromDate: z.coerce.date().optional(),
  toDate: z.coerce.date().optional(),
});

export const adminAuditRouter = Router();

adminAuditRouter.use(requireAuth, requireRole('SUPER_ADMIN'));

adminAuditRouter.get('/', validate(auditQuerySchema, 'query'), async (req, res, next) => {
  try {
    const query = req.query as unknown as z.infer<typeof auditQuerySchema>;
    const { items, meta } = await listAuditLogs(query);
    res.json({ data: items, meta });
  } catch (err) {
    next(err);
  }
});
