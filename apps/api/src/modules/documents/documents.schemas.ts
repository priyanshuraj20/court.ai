import { z } from 'zod';

export const uploadDocumentBodySchema = z.object({
  title: z.string().trim().min(2, 'Document title is required').max(255),
  documentType: z.enum([
    'pleading',
    'order',
    'judgment',
    'evidence',
    'personal_upload',
    'other',
  ]),
  visibility: z.enum(['private', 'case_shared', 'public']).default('private'),
});

export const caseDocumentsParamsSchema = z.object({
  caseId: z.string().uuid('Invalid case ID'),
});

export const documentIdParamsSchema = z.object({
  id: z.string().uuid('Invalid document ID'),
});

export type UploadDocumentInput = z.infer<typeof uploadDocumentBodySchema>;
