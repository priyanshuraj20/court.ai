-- AlterTable
ALTER TABLE "documents" ADD COLUMN "storage_provider" VARCHAR(30) NOT NULL DEFAULT 'minio';
