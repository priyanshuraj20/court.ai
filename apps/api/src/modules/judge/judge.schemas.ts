import { z } from 'zod';

export const caseIdParamsSchema = z.object({
  id: z.string().uuid('Invalid case ID'),
});

export const hearingIdParamsSchema = z.object({
  id: z.string().uuid('Invalid hearing ID'),
});

export const documentIdParamsSchema = z.object({
  id: z.string().uuid('Invalid document ID'),
});

export const listJudgeCasesQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(10),
  search: z.string().trim().max(100).optional(),
  caseType: z.enum(['CIVIL', 'CRIMINAL', 'WRIT', 'FAMILY', 'COMMERCIAL', 'OTHER']).optional(),
  status: z
    .enum(['filed', 'scrutiny', 'listed', 'heard', 'order_reserved', 'disposed', 'adjourned'])
    .optional(),
});

export const listJudgeHearingsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(10),
  status: z.enum(['scheduled', 'completed', 'adjourned', 'cancelled', 'rescheduled']).optional(),
  scope: z.enum(['all', 'today', 'upcoming', 'past']).default('all'),
});

export type ListJudgeCasesQuery = z.infer<typeof listJudgeCasesQuerySchema>;
export type ListJudgeHearingsQuery = z.infer<typeof listJudgeHearingsQuerySchema>;
