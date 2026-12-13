-- CreateEnum
CREATE TYPE "CaseType" AS ENUM ('CIVIL', 'CRIMINAL', 'WRIT', 'FAMILY', 'COMMERCIAL', 'OTHER');

-- CreateEnum
CREATE TYPE "CaseStatus" AS ENUM ('filed', 'scrutiny', 'listed', 'heard', 'order_reserved', 'disposed', 'adjourned');

-- CreateEnum
CREATE TYPE "CaseVisibility" AS ENUM ('restricted', 'public');

-- CreateEnum
CREATE TYPE "CaseEventVisibility" AS ENUM ('internal', 'public');

-- CreateEnum
CREATE TYPE "CaseAccessType" AS ENUM ('judge_assignment', 'lawyer_representation', 'read_only');

-- CreateEnum
CREATE TYPE "HearingStatus" AS ENUM ('scheduled', 'completed', 'adjourned', 'cancelled', 'rescheduled');

-- CreateEnum
CREATE TYPE "DocumentType" AS ENUM ('pleading', 'order', 'judgment', 'evidence', 'personal_upload', 'other');

-- CreateEnum
CREATE TYPE "DocumentVisibility" AS ENUM ('private', 'case_shared', 'public');

-- CreateEnum
CREATE TYPE "DocumentStatus" AS ENUM ('uploaded', 'queued', 'processing', 'ready', 'failed', 'needs_review');

-- CreateTable
CREATE TABLE "case_sequences" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "court_id" UUID NOT NULL,
    "case_type" "CaseType" NOT NULL,
    "year" INTEGER NOT NULL,
    "last_seq" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "case_sequences_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cases" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "court_id" UUID NOT NULL,
    "case_number" VARCHAR(100) NOT NULL,
    "year" INTEGER NOT NULL,
    "case_type" "CaseType" NOT NULL,
    "title" VARCHAR(300) NOT NULL,
    "status" "CaseStatus" NOT NULL DEFAULT 'filed',
    "filing_date" DATE NOT NULL,
    "assigned_judge_id" UUID,
    "visibility" "CaseVisibility" NOT NULL DEFAULT 'restricted',
    "parties_json" JSONB NOT NULL,
    "public_parties_summary" VARCHAR(300),
    "is_demo_data" BOOLEAN NOT NULL DEFAULT false,
    "source_label" VARCHAR(100),
    "last_synced_at" TIMESTAMP(3),
    "created_by" UUID NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "cases_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "case_access_grants" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "case_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "access_type" "CaseAccessType" NOT NULL,
    "granted_by" UUID NOT NULL,
    "expires_at" TIMESTAMP(3),
    "revoked_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "case_access_grants_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "hearings" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "court_id" UUID NOT NULL,
    "case_id" UUID NOT NULL,
    "judge_id" UUID NOT NULL,
    "scheduled_at" TIMESTAMP(3) NOT NULL,
    "courtroom" VARCHAR(100) NOT NULL,
    "purpose" VARCHAR(300) NOT NULL,
    "status" "HearingStatus" NOT NULL DEFAULT 'scheduled',
    "rescheduled_from_id" UUID,
    "visibility" "CaseVisibility" NOT NULL DEFAULT 'restricted',
    "created_by" UUID NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "hearings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "case_events" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "case_id" UUID NOT NULL,
    "event_type" VARCHAR(100) NOT NULL,
    "actor_id" UUID,
    "visibility" "CaseEventVisibility" NOT NULL DEFAULT 'internal',
    "event_time" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "details_json" JSONB NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "case_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "http_idempotency_keys" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "key" VARCHAR(128) NOT NULL,
    "user_id" UUID NOT NULL,
    "endpoint" VARCHAR(200) NOT NULL,
    "response_status" INTEGER NOT NULL,
    "response_body_json" JSONB NOT NULL,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "http_idempotency_keys_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "documents" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "case_id" UUID,
    "court_id" UUID,
    "owner_id" UUID NOT NULL,
    "title" VARCHAR(255) NOT NULL,
    "document_type" "DocumentType" NOT NULL,
    "object_key" VARCHAR(255) NOT NULL,
    "mime_type" VARCHAR(100) NOT NULL,
    "size_bytes" INTEGER NOT NULL,
    "checksum_sha256" VARCHAR(128) NOT NULL,
    "page_count" INTEGER,
    "visibility" "DocumentVisibility" NOT NULL DEFAULT 'private',
    "status" "DocumentStatus" NOT NULL DEFAULT 'uploaded',
    "extraction_version" INTEGER NOT NULL DEFAULT 1,
    "attempt_count" INTEGER NOT NULL DEFAULT 0,
    "error_category" VARCHAR(100),
    "error_message_safe" VARCHAR(300),
    "is_demo_data" BOOLEAN NOT NULL DEFAULT false,
    "deleted_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "documents_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "case_sequences_court_id_case_type_year_key" ON "case_sequences"("court_id", "case_type", "year");

-- CreateIndex
CREATE UNIQUE INDEX "cases_court_id_case_number_year_case_type_key" ON "cases"("court_id", "case_number", "year", "case_type");

-- CreateIndex
CREATE INDEX "cases_court_id_status_idx" ON "cases"("court_id", "status");

-- CreateIndex
CREATE INDEX "cases_court_id_assigned_judge_id_idx" ON "cases"("court_id", "assigned_judge_id");

-- CreateIndex
CREATE INDEX "cases_court_id_filing_date_idx" ON "cases"("court_id", "filing_date");

-- CreateIndex
CREATE INDEX "case_access_grants_case_id_user_id_revoked_at_idx" ON "case_access_grants"("case_id", "user_id", "revoked_at");

-- CreateIndex
CREATE INDEX "case_access_grants_user_id_revoked_at_idx" ON "case_access_grants"("user_id", "revoked_at");

-- CreateIndex
CREATE INDEX "hearings_court_id_scheduled_at_idx" ON "hearings"("court_id", "scheduled_at");

-- CreateIndex
CREATE INDEX "hearings_judge_id_scheduled_at_status_idx" ON "hearings"("judge_id", "scheduled_at", "status");

-- CreateIndex
CREATE INDEX "hearings_case_id_scheduled_at_idx" ON "hearings"("case_id", "scheduled_at");

-- CreateIndex
CREATE INDEX "case_events_case_id_event_time_idx" ON "case_events"("case_id", "event_time" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "http_idempotency_keys_key_user_id_endpoint_key" ON "http_idempotency_keys"("key", "user_id", "endpoint");

-- CreateIndex
CREATE INDEX "http_idempotency_keys_expires_at_idx" ON "http_idempotency_keys"("expires_at");

-- CreateIndex
CREATE UNIQUE INDEX "documents_object_key_key" ON "documents"("object_key");

-- CreateIndex
CREATE INDEX "documents_case_id_deleted_at_idx" ON "documents"("case_id", "deleted_at");

-- CreateIndex
CREATE INDEX "documents_court_id_status_deleted_at_idx" ON "documents"("court_id", "status", "deleted_at");

-- AddForeignKey
ALTER TABLE "case_sequences" ADD CONSTRAINT "case_sequences_court_id_fkey" FOREIGN KEY ("court_id") REFERENCES "courts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cases" ADD CONSTRAINT "cases_court_id_fkey" FOREIGN KEY ("court_id") REFERENCES "courts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cases" ADD CONSTRAINT "cases_assigned_judge_id_fkey" FOREIGN KEY ("assigned_judge_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cases" ADD CONSTRAINT "cases_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "case_access_grants" ADD CONSTRAINT "case_access_grants_case_id_fkey" FOREIGN KEY ("case_id") REFERENCES "cases"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "case_access_grants" ADD CONSTRAINT "case_access_grants_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "case_access_grants" ADD CONSTRAINT "case_access_grants_granted_by_fkey" FOREIGN KEY ("granted_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "hearings" ADD CONSTRAINT "hearings_court_id_fkey" FOREIGN KEY ("court_id") REFERENCES "courts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "hearings" ADD CONSTRAINT "hearings_case_id_fkey" FOREIGN KEY ("case_id") REFERENCES "cases"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "hearings" ADD CONSTRAINT "hearings_judge_id_fkey" FOREIGN KEY ("judge_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "hearings" ADD CONSTRAINT "hearings_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "hearings" ADD CONSTRAINT "hearings_rescheduled_from_id_fkey" FOREIGN KEY ("rescheduled_from_id") REFERENCES "hearings"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "case_events" ADD CONSTRAINT "case_events_case_id_fkey" FOREIGN KEY ("case_id") REFERENCES "cases"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "case_events" ADD CONSTRAINT "case_events_actor_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "http_idempotency_keys" ADD CONSTRAINT "http_idempotency_keys_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "documents" ADD CONSTRAINT "documents_case_id_fkey" FOREIGN KEY ("case_id") REFERENCES "cases"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "documents" ADD CONSTRAINT "documents_court_id_fkey" FOREIGN KEY ("court_id") REFERENCES "courts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "documents" ADD CONSTRAINT "documents_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
