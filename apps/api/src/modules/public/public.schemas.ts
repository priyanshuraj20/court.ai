import { z } from 'zod';

export const publicCaseListQuerySchema = z.object({
  q: z.string().trim().max(120).optional(),
  courtId: z.string().uuid().optional(),
  caseType: z.enum(['CIVIL', 'CRIMINAL', 'WRIT', 'FAMILY', 'COMMERCIAL', 'OTHER']).optional(),
  status: z
    .enum(['filed', 'scrutiny', 'listed', 'heard', 'order_reserved', 'disposed', 'adjourned'])
    .optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(12),
});

export const publicCaseIdParamsSchema = z.object({
  id: z.string().uuid('Invalid case ID'),
});

export type PublicCaseListQuery = z.infer<typeof publicCaseListQuerySchema>;
