import { z } from 'zod';

export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().max(100).optional(),
  status: z.enum(['active', 'inactive']).optional(),
});

export const courtIdParamsSchema = z.object({
  id: z.string().uuid('Invalid court ID'),
});

export const invitationIdParamsSchema = z.object({
  id: z.string().uuid('Invalid invitation ID'),
});

export const createCourtSchema = z.object({
  name: z.string().trim().min(2, 'Court name is required').max(200),
  code: z
    .string()
    .trim()
    .min(2, 'Court code is required')
    .max(50)
    .regex(/^[A-Za-z0-9_-]+$/, 'Code may only contain letters, numbers, hyphens and underscores'),
  location: z.string().trim().min(2, 'Location is required').max(255),
  description: z.string().trim().max(1000).optional(),
});

export const updateCourtSchema = z
  .object({
    name: z.string().trim().min(2).max(200).optional(),
    code: z
      .string()
      .trim()
      .min(2)
      .max(50)
      .regex(/^[A-Za-z0-9_-]+$/, 'Code may only contain letters, numbers, hyphens and underscores')
      .optional(),
    location: z.string().trim().min(2).max(255).optional(),
    description: z.string().trim().max(1000).nullable().optional(),
  })
  .refine((v) => Object.keys(v).length > 0, { message: 'At least one field must be provided' });

export const createInvitationSchema = z.object({
  courtId: z.string().uuid('Please select a valid court'),
  email: z.string().trim().email('Please enter a valid email address'),
  expiresInHours: z.coerce.number().int().min(1).max(168).default(48),
});

export const listInvitationsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  courtId: z.string().uuid().optional(),
});

export const lawyerProfileIdParamsSchema = z.object({
  id: z.string().uuid('Invalid lawyer profile ID'),
});

export const listLawyersQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  status: z.enum(['pending', 'approved', 'rejected']).optional(),
  search: z.string().trim().max(100).optional(),
});

export const verifyLawyerSchema = z.object({
  verificationStatus: z.enum(['approved', 'rejected']),
  rejectionReason: z.string().trim().max(300).optional(),
});

export type CreateCourtInput = z.infer<typeof createCourtSchema>;
export type UpdateCourtInput = z.infer<typeof updateCourtSchema>;
export type CreateInvitationInput = z.infer<typeof createInvitationSchema>;
export type VerifyLawyerInput = z.infer<typeof verifyLawyerSchema>;
