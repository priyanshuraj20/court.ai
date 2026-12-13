import { z } from 'zod';

export const lawyerCaseIdParamsSchema = z.object({
  id: z.string().uuid('Invalid case ID'),
});

export const lawyerDocIdParamsSchema = z.object({
  id: z.string().uuid('Invalid document ID'),
});

export const listLawyerCasesQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(10),
  search: z.string().trim().max(100).optional(),
});

export const listLawyerDocsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(20),
  caseId: z.string().uuid().optional(),
});

export const uploadLawyerDocSchema = z.object({
  title: z.string().trim().min(2, 'Document title is required').max(255),
  documentType: z
    .enum(['pleading', 'order', 'judgment', 'evidence', 'personal_upload', 'other'])
    .default('personal_upload'),
  caseId: z.string().uuid().optional(),
});

export const lawyerQaSchema = z.object({
  question: z.string().trim().min(2, 'Question must be at least 2 characters').max(2000),
  caseId: z.string().uuid().optional(),
  documentIds: z.array(z.string().uuid()).max(25).optional(),
});

export const lawyerDocActionSchema = z.object({
  documentId: z.string().uuid('Invalid document ID'),
});

export const lawyerCompareSchema = z.object({
  documentIds: z
    .array(z.string().uuid())
    .min(2, 'Select at least 2 documents to compare')
    .max(5, 'Comparison is bounded to at most 5 documents'),
  focusQuestion: z.string().trim().max(1000).optional(),
});
