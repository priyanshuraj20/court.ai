-- CreateEnum
CREATE TYPE "NotificationChannel" AS ENUM ('in_app', 'email');

-- CreateEnum
CREATE TYPE "NotificationDeliveryStatus" AS ENUM ('pending', 'sent', 'failed');

-- CreateEnum
CREATE TYPE "CitizenMessageSender" AS ENUM ('user', 'assistant');

-- CreateTable
CREATE TABLE "case_tracking" (
    "id" UUID NOT NULL,
    "case_id" UUID NOT NULL,
    "citizen_user_id" UUID NOT NULL,
    "notification_preferences_json" JSONB NOT NULL DEFAULT '{"inApp":true,"email":false}',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "case_tracking_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "notifications" (
    "id" UUID NOT NULL,
    "recipient_id" UUID NOT NULL,
    "case_id" UUID,
    "event_id" UUID,
    "channel" "NotificationChannel" NOT NULL DEFAULT 'in_app',
    "title" VARCHAR(200) NOT NULL,
    "body_safe" VARCHAR(500) NOT NULL,
    "dedupe_key" VARCHAR(180) NOT NULL,
    "delivery_status" "NotificationDeliveryStatus" NOT NULL DEFAULT 'pending',
    "attempt_count" INTEGER NOT NULL DEFAULT 0,
    "read_at" TIMESTAMP(3),
    "sent_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notifications_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "citizen_conversations" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "case_id" UUID,
    "document_id" UUID,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "citizen_conversations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "citizen_messages" (
    "id" UUID NOT NULL,
    "conversation_id" UUID NOT NULL,
    "sender" "CitizenMessageSender" NOT NULL,
    "intent" VARCHAR(80),
    "content" TEXT NOT NULL,
    "citations_json" JSONB NOT NULL DEFAULT '[]',
    "language" "LanguageCode" NOT NULL DEFAULT 'en',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "citizen_messages_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "case_tracking_citizen_user_id_idx" ON "case_tracking"("citizen_user_id");

-- CreateIndex
CREATE UNIQUE INDEX "case_tracking_case_id_citizen_user_id_key" ON "case_tracking"("case_id", "citizen_user_id");

-- CreateIndex
CREATE UNIQUE INDEX "notifications_dedupe_key_key" ON "notifications"("dedupe_key");

-- CreateIndex
CREATE INDEX "notifications_recipient_id_read_at_created_at_idx" ON "notifications"("recipient_id", "read_at", "created_at" DESC);

-- CreateIndex
CREATE INDEX "citizen_conversations_user_id_updated_at_idx" ON "citizen_conversations"("user_id", "updated_at" DESC);

-- CreateIndex
CREATE INDEX "citizen_messages_conversation_id_created_at_idx" ON "citizen_messages"("conversation_id", "created_at");

-- AddForeignKey
ALTER TABLE "case_tracking" ADD CONSTRAINT "case_tracking_case_id_fkey" FOREIGN KEY ("case_id") REFERENCES "cases"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "case_tracking" ADD CONSTRAINT "case_tracking_citizen_user_id_fkey" FOREIGN KEY ("citizen_user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_recipient_id_fkey" FOREIGN KEY ("recipient_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_case_id_fkey" FOREIGN KEY ("case_id") REFERENCES "cases"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_event_id_fkey" FOREIGN KEY ("event_id") REFERENCES "case_events"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "citizen_conversations" ADD CONSTRAINT "citizen_conversations_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "citizen_conversations" ADD CONSTRAINT "citizen_conversations_case_id_fkey" FOREIGN KEY ("case_id") REFERENCES "cases"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "citizen_conversations" ADD CONSTRAINT "citizen_conversations_document_id_fkey" FOREIGN KEY ("document_id") REFERENCES "documents"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "citizen_messages" ADD CONSTRAINT "citizen_messages_conversation_id_fkey" FOREIGN KEY ("conversation_id") REFERENCES "citizen_conversations"("id") ON DELETE CASCADE ON UPDATE CASCADE;
