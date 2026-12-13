import { z } from 'zod';

export const trackCaseSchema = z.object({
  caseId: z.string().uuid('Invalid case ID'),
  inApp: z.boolean().optional().default(true),
  email: z.boolean().optional().default(false),
});

export const caseIdParamsSchema = z.object({
  caseId: z.string().uuid('Invalid case ID'),
});

export const docIdParamsSchema = z.object({
  id: z.string().uuid('Invalid document ID'),
});

export const conversationIdParamsSchema = z.object({
  id: z.string().uuid('Invalid conversation ID'),
});

export const updatePreferencesSchema = z.object({
  preferredLanguage: z.enum(['en', 'hi']).optional(),
  caseId: z.string().uuid().optional(),
  inApp: z.boolean().optional(),
  email: z.boolean().optional(),
});

export const uploadCitizenDocSchema = z.object({
  title: z.string().trim().min(2, 'Document title is required').max(255),
});

export const explainOrderSchema = z.object({
  documentId: z.string().uuid('Invalid document ID'),
  language: z.enum(['en', 'hi']).optional(),
});

export const citizenAssistantSchema = z.object({
  conversationId: z.string().uuid().optional(),
  caseId: z.string().uuid().optional(),
  documentId: z.string().uuid().optional(),
  message: z.string().trim().min(1, 'Message is required').max(2000),
  language: z.enum(['en', 'hi']).optional(),
});

export type TrackCaseInput = z.infer<typeof trackCaseSchema>;
export type UpdatePreferencesInput = z.infer<typeof updatePreferencesSchema>;
export type UploadCitizenDocInput = z.infer<typeof uploadCitizenDocSchema>;
export type ExplainOrderInput = z.infer<typeof explainOrderSchema>;
export type CitizenAssistantInput = z.infer<typeof citizenAssistantSchema>;
