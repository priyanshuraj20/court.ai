import { z } from 'zod';

export const transcriptIdParamsSchema = z.object({
  id: z.string().uuid('Invalid transcript ID'),
});

export const segmentParamsSchema = z.object({
  id: z.string().uuid('Invalid transcript ID'),
  segId: z.string().uuid('Invalid segment ID'),
});

export const summaryIdParamsSchema = z.object({
  id: z.string().uuid('Invalid summary ID'),
});

export const uploadAudioBodySchema = z.object({
  language: z.enum(['en', 'hi']).optional(),
});

export const editSegmentSchema = z.object({
  editedText: z.string().trim().min(1).max(5000).optional(),
  speakerLabel: z.string().trim().min(1).max(80).optional(),
  speakerConfirmed: z.boolean().optional(),
  reviewStatus: z.enum(['draft', 'edited', 'confirmed']).optional(),
});

export const reviewTranscriptSchema = z.object({
  reviewStatus: z.enum(['reviewed', 'approved']),
  notes: z.string().trim().max(500).optional(),
});

export const generateTranscriptSummarySchema = z.object({
  language: z.enum(['en', 'hi']).default('en'),
});

export const reviewSummarySchema = z.object({
  reviewStatus: z.enum(['reviewed', 'approved', 'rejected']),
  editedContent: z
    .object({
      keyIssues: z.array(z.string().trim().min(1)).max(20),
      argumentsSummary: z.array(z.string().trim().min(1)).max(20),
      directionsOrOrders: z.array(z.string().trim().min(1)).max(20),
      nextSteps: z.array(z.string().trim().min(1)).max(20),
    })
    .optional(),
});

export const judgeQaSchema = z.object({
  question: z.string().trim().min(2, 'Question must be at least 2 characters').max(2000),
  documentIds: z.array(z.string().uuid()).max(25).optional(),
});

export const judgeCompareSchema = z.object({
  documentIds: z
    .array(z.string().uuid())
    .min(2, 'Select at least 2 documents to compare')
    .max(5, 'Comparison is bounded to at most 5 documents'),
  focusQuestion: z.string().trim().max(1000).optional(),
});

export type EditSegmentInput = z.infer<typeof editSegmentSchema>;
export type ReviewTranscriptInput = z.infer<typeof reviewTranscriptSchema>;
export type GenerateTranscriptSummaryInput = z.infer<typeof generateTranscriptSummarySchema>;
export type ReviewSummaryInput = z.infer<typeof reviewSummarySchema>;
export type JudgeQaInput = z.infer<typeof judgeQaSchema>;
export type JudgeCompareInput = z.infer<typeof judgeCompareSchema>;
