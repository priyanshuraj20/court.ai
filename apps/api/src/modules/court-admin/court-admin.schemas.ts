import { z } from 'zod';

export const licenseRoleEnum = z.enum(['JUDGE', 'COURT_STAFF']);

export const createLicenseSchema = z.object({
  role: licenseRoleEnum,
  intendedEmail: z.string().trim().email('Please enter a valid email address'),
  expiresInHours: z.coerce.number().int().min(1).max(336).default(72),
});

export const listLicensesQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  role: licenseRoleEnum.optional(),
  status: z.enum(['pending', 'accepted', 'expired', 'revoked']).optional(),
  search: z.string().trim().max(100).optional(),
});

export const listCourtUsersQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  role: licenseRoleEnum.optional(),
  status: z.enum(['active', 'inactive']).optional(),
  search: z.string().trim().max(100).optional(),
});

export const licenseIdParamsSchema = z.object({
  id: z.string().uuid('Invalid license ID'),
});

export const userIdParamsSchema = z.object({
  id: z.string().uuid('Invalid user ID'),
});

export const courtAuditQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  action: z.string().trim().max(100).optional(),
  targetType: z.string().trim().max(100).optional(),
  fromDate: z.coerce.date().optional(),
  toDate: z.coerce.date().optional(),
});

export type CreateLicenseInput = z.infer<typeof createLicenseSchema>;
