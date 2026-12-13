import { z } from 'zod';

export const caseTypeEnum = z.enum(['CIVIL', 'CRIMINAL', 'WRIT', 'FAMILY', 'COMMERCIAL', 'OTHER']);
export const caseStatusEnum = z.enum([
  'filed',
  'scrutiny',
  'listed',
  'heard',
  'order_reserved',
  'disposed',
  'adjourned',
]);
export const caseVisibilityEnum = z.enum(['restricted', 'public']);

export const createCaseSchema = z.object({
  caseNumber: z
    .string()
    .trim()
    .min(3, 'Case number must be at least 3 characters')
    .max(100)
    .regex(/^[A-Za-z0-9/\-_]+$/, 'Case number may only contain letters, numbers, /, -, _')
    .optional()
    .or(z.literal('')),
  year: z.coerce.number().int().min(1950).max(2100),
  caseType: caseTypeEnum,
  title: z.string().trim().min(3, 'Case title is required').max(300),
  filingDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Filing date must be YYYY-MM-DD'),
  visibility: caseVisibilityEnum.default('restricted'),
  assignedJudgeId: z.string().uuid('Invalid Judge ID').nullable().optional(),
  parties: z.object({
    petitioner: z.string().trim().min(2, 'Petitioner / Plaintiff name is required').max(150),
    respondent: z.string().trim().min(2, 'Respondent / Defendant name is required').max(150),
    petitionerAdvocate: z.string().trim().max(150).optional(),
    respondentAdvocate: z.string().trim().max(150).optional(),
  }),
  publicPartiesSummary: z.string().trim().max(300).nullable().optional(),
});

export const listCasesQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().max(100).optional(),
  caseType: caseTypeEnum.optional(),
  status: caseStatusEnum.optional(),
  fromDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  toDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
});

export const caseIdParamsSchema = z.object({
  id: z.string().uuid('Invalid case ID'),
});

export const updateCaseStatusSchema = z.object({
  status: caseStatusEnum,
  notes: z.string().trim().max(500).optional(),
});

export const assignJudgeSchema = z.object({
  judgeId: z.string().uuid('Invalid Judge ID').nullable(),
});

export const grantAccessParamsSchema = z.object({
  id: z.string().uuid('Invalid case ID'),
  grantId: z.string().uuid('Invalid grant ID'),
});

export const grantLawyerAccessSchema = z.object({
  lawyerUserId: z.string().uuid('Invalid lawyer user ID'),
  accessType: z.enum(['lawyer_representation', 'read_only']).default('lawyer_representation'),
  expiresAt: z.string().datetime().optional(),
});

export type CreateCaseInput = z.infer<typeof createCaseSchema>;
export type ListCasesQuery = z.infer<typeof listCasesQuerySchema>;
export type UpdateCaseStatusInput = z.infer<typeof updateCaseStatusSchema>;
export type GrantLawyerAccessInput = z.infer<typeof grantLawyerAccessSchema>;
