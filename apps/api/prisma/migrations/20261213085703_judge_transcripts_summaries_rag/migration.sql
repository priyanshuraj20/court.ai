-- CreateEnum
CREATE TYPE "ExtractionMethod" AS ENUM ('selectable', 'ocr', 'mixed');

-- CreateEnum
CREATE TYPE "TranscriptStatus" AS ENUM ('uploaded', 'queued', 'processing', 'ready', 'needs_review', 'failed');

-- CreateEnum
CREATE TYPE "TranscriptReviewStatus" AS ENUM ('draft', 'reviewed', 'approved');

-- CreateEnum
CREATE TYPE "SegmentReviewStatus" AS ENUM ('draft', 'edited', 'confirmed');

-- CreateEnum
CREATE TYPE "SummarySourceType" AS ENUM ('transcript', 'document', 'multi_document');

-- CreateEnum
CREATE TYPE "SummaryAudienceRole" AS ENUM ('judge', 'lawyer', 'citizen');

-- CreateEnum
CREATE TYPE "SummaryReviewStatus" AS ENUM ('draft', 'reviewed', 'approved', 'rejected');

-- AlterTable
ALTER TABLE "case_access_grants" ALTER COLUMN "id" DROP DEFAULT;

-- AlterTable
ALTER TABLE "case_events" ALTER COLUMN "id" DROP DEFAULT;

-- AlterTable
ALTER TABLE "case_sequences" ALTER COLUMN "id" DROP DEFAULT;

-- AlterTable
ALTER TABLE "cases" ALTER COLUMN "id" DROP DEFAULT;

-- AlterTable
ALTER TABLE "documents" ALTER COLUMN "id" DROP DEFAULT;

-- AlterTable
ALTER TABLE "hearings" ALTER COLUMN "id" DROP DEFAULT;

-- AlterTable
ALTER TABLE "http_idempotency_keys" ALTER COLUMN "id" DROP DEFAULT;

-- CreateTable
CREATE TABLE "document_pages" (
    "id" UUID NOT NULL,
    "document_id" UUID NOT NULL,
    "page_number" INTEGER NOT NULL,
    "extracted_text" TEXT NOT NULL,
    "extraction_method" "ExtractionMethod" NOT NULL,
    "extraction_status" VARCHAR(50) NOT NULL DEFAULT 'ready',
    "confidence" DOUBLE PRECISION,

    CONSTRAINT "document_pages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "document_chunks" (
    "id" UUID NOT NULL,
    "document_id" UUID NOT NULL,
    "page_number" INTEGER NOT NULL,
    "chunk_index" INTEGER NOT NULL,
    "char_start" INTEGER,
    "char_end" INTEGER,
    "content" TEXT NOT NULL,
    "vector_id" VARCHAR(128) NOT NULL,
    "extraction_version" INTEGER NOT NULL DEFAULT 1,
    "embedding_model_version" VARCHAR(100) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "document_chunks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "transcripts" (
    "id" UUID NOT NULL,
    "hearing_id" UUID NOT NULL,
    "court_id" UUID NOT NULL,
    "storage_provider" VARCHAR(30) NOT NULL DEFAULT 'minio',
    "audio_object_key" VARCHAR(255) NOT NULL,
    "audio_mime_type" VARCHAR(100) NOT NULL,
    "audio_size_bytes" INTEGER NOT NULL,
    "duration_ms" INTEGER,
    "job_id" VARCHAR(128),
    "status" "TranscriptStatus" NOT NULL DEFAULT 'uploaded',
    "review_status" "TranscriptReviewStatus" NOT NULL DEFAULT 'draft',
    "provider" VARCHAR(50),
    "model" VARCHAR(100),
    "language" VARCHAR(16),
    "is_demo_data" BOOLEAN NOT NULL DEFAULT false,
    "attempt_count" INTEGER NOT NULL DEFAULT 0,
    "error_category" VARCHAR(100),
    "error_message_safe" VARCHAR(300),
    "reviewed_by" UUID,
    "reviewed_at" TIMESTAMP(3),
    "approved_by" UUID,
    "approved_at" TIMESTAMP(3),
    "created_by" UUID NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "transcripts_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "transcript_segments" (
    "id" UUID NOT NULL,
    "transcript_id" UUID NOT NULL,
    "segment_index" INTEGER NOT NULL,
    "start_ms" INTEGER NOT NULL,
    "end_ms" INTEGER NOT NULL,
    "speaker_label" VARCHAR(80) NOT NULL,
    "speaker_confirmed" BOOLEAN NOT NULL DEFAULT false,
    "original_text" TEXT NOT NULL,
    "edited_text" TEXT,
    "confidence" DOUBLE PRECISION,
    "review_status" "SegmentReviewStatus" NOT NULL DEFAULT 'draft',
    "edited_by" UUID,
    "edited_at" TIMESTAMP(3),

    CONSTRAINT "transcript_segments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "summaries" (
    "id" UUID NOT NULL,
    "source_type" "SummarySourceType" NOT NULL,
    "source_id" UUID NOT NULL,
    "case_id" UUID,
    "court_id" UUID NOT NULL,
    "created_by" UUID NOT NULL,
    "audience_role" "SummaryAudienceRole" NOT NULL,
    "language" "LanguageCode" NOT NULL DEFAULT 'en',
    "original_content_json" JSONB NOT NULL,
    "edited_content_json" JSONB,
    "citations_json" JSONB NOT NULL,
    "model" VARCHAR(100) NOT NULL,
    "is_ai_generated" BOOLEAN NOT NULL DEFAULT true,
    "is_demo_data" BOOLEAN NOT NULL DEFAULT false,
    "review_status" "SummaryReviewStatus" NOT NULL DEFAULT 'draft',
    "reviewed_by" UUID,
    "reviewed_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "summaries_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "document_pages_document_id_page_number_key" ON "document_pages"("document_id", "page_number");

-- CreateIndex
CREATE INDEX "document_chunks_document_id_page_number_idx" ON "document_chunks"("document_id", "page_number");

-- CreateIndex
CREATE UNIQUE INDEX "document_chunks_document_id_chunk_index_extraction_version_key" ON "document_chunks"("document_id", "chunk_index", "extraction_version");

-- CreateIndex
CREATE UNIQUE INDEX "transcripts_hearing_id_key" ON "transcripts"("hearing_id");

-- CreateIndex
CREATE UNIQUE INDEX "transcripts_audio_object_key_key" ON "transcripts"("audio_object_key");

-- CreateIndex
CREATE INDEX "transcripts_court_id_status_idx" ON "transcripts"("court_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "transcript_segments_transcript_id_segment_index_key" ON "transcript_segments"("transcript_id", "segment_index");

-- CreateIndex
CREATE INDEX "summaries_case_id_source_type_idx" ON "summaries"("case_id", "source_type");

-- CreateIndex
CREATE INDEX "summaries_source_type_source_id_idx" ON "summaries"("source_type", "source_id");

-- CreateIndex
CREATE INDEX "summaries_court_id_review_status_idx" ON "summaries"("court_id", "review_status");

-- AddForeignKey
ALTER TABLE "document_pages" ADD CONSTRAINT "document_pages_document_id_fkey" FOREIGN KEY ("document_id") REFERENCES "documents"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "document_chunks" ADD CONSTRAINT "document_chunks_document_id_fkey" FOREIGN KEY ("document_id") REFERENCES "documents"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transcripts" ADD CONSTRAINT "transcripts_hearing_id_fkey" FOREIGN KEY ("hearing_id") REFERENCES "hearings"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transcripts" ADD CONSTRAINT "transcripts_court_id_fkey" FOREIGN KEY ("court_id") REFERENCES "courts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transcripts" ADD CONSTRAINT "transcripts_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transcripts" ADD CONSTRAINT "transcripts_reviewed_by_fkey" FOREIGN KEY ("reviewed_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transcripts" ADD CONSTRAINT "transcripts_approved_by_fkey" FOREIGN KEY ("approved_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transcript_segments" ADD CONSTRAINT "transcript_segments_transcript_id_fkey" FOREIGN KEY ("transcript_id") REFERENCES "transcripts"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "transcript_segments" ADD CONSTRAINT "transcript_segments_edited_by_fkey" FOREIGN KEY ("edited_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "summaries" ADD CONSTRAINT "summaries_case_id_fkey" FOREIGN KEY ("case_id") REFERENCES "cases"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "summaries" ADD CONSTRAINT "summaries_court_id_fkey" FOREIGN KEY ("court_id") REFERENCES "courts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "summaries" ADD CONSTRAINT "summaries_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "summaries" ADD CONSTRAINT "summaries_reviewed_by_fkey" FOREIGN KEY ("reviewed_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
