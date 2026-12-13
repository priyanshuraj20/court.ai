import { z } from 'zod';

export const hearingStatusEnum = z.enum([
  'scheduled',
  'completed',
  'adjourned',
  'cancelled',
  'rescheduled',
]);

export const createHearingSchema = z.object({
  caseId: z.string().uuid('Invalid case ID'),
  judgeId: z.string().uuid('Invalid Judge ID'),
  scheduledAt: z.string().datetime('Scheduled date/time must be a valid ISO timestamp'),
  courtroom: z.string().trim().min(1, 'Courtroom is required').max(100),
  purpose: z.string().trim().min(3, 'Hearing purpose is required').max(300),
  visibility: z.enum(['restricted', 'public']).default('restricted'),
});

export const updateHearingSchema = z.object({
  scheduledAt: z.string().datetime('Scheduled date/time must be a valid ISO timestamp').optional(),
  courtroom: z.string().trim().min(1).max(100).optional(),
  purpose: z.string().trim().min(3).max(300).optional(),
  judgeId: z.string().uuid('Invalid Judge ID').optional(),
  status: hearingStatusEnum.optional(),
  visibility: z.enum(['restricted', 'public']).optional(),
  notes: z.string().trim().max(500).optional(),
});

export const listHearingsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  bucket: z.enum(['all', 'today', 'upcoming', 'past']).default('all'),
  status: hearingStatusEnum.optional(),
  caseId: z.string().uuid().optional(),
});

export const hearingIdParamsSchema = z.object({
  id: z.string().uuid('Invalid hearing ID'),
});

export type CreateHearingInput = z.infer<typeof createHearingSchema>;
export type UpdateHearingInput = z.infer<typeof updateHearingSchema>;
export type ListHearingsQuery = z.infer<typeof listHearingsQuerySchema>;
