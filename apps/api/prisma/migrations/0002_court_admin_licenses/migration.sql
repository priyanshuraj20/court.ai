-- Prompt 2: Court Admin licenses table & active uniqueness constraint
CREATE TABLE "licenses" (
    "id" UUID NOT NULL,
    "key_hash" VARCHAR(128) NOT NULL,
    "court_id" UUID NOT NULL,
    "role" "CourtRole" NOT NULL,
    "intended_email" VARCHAR(255) NOT NULL,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "used_at" TIMESTAMP(3),
    "revoked_at" TIMESTAMP(3),
    "redeemed_by_user_id" UUID,
    "created_by" UUID NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "licenses_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "licenses_role_not_court_admin_chk" CHECK ("role" IN ('JUDGE', 'COURT_STAFF'))
);

CREATE UNIQUE INDEX "licenses_key_hash_key" ON "licenses"("key_hash");
CREATE INDEX "licenses_court_id_role_idx" ON "licenses"("court_id", "role");
CREATE INDEX "licenses_court_id_intended_email_idx" ON "licenses"("court_id", "intended_email");
CREATE INDEX "licenses_expires_at_idx" ON "licenses"("expires_at");

-- Prevent duplicate active (unused, unrevoked) licenses for the same court + email + role
CREATE UNIQUE INDEX "licenses_active_court_email_role_idx"
  ON "licenses"("court_id", LOWER("intended_email"), "role")
  WHERE "used_at" IS NULL AND "revoked_at" IS NULL;

ALTER TABLE "licenses" ADD CONSTRAINT "licenses_court_id_fkey" FOREIGN KEY ("court_id") REFERENCES "courts"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "licenses" ADD CONSTRAINT "licenses_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "licenses" ADD CONSTRAINT "licenses_redeemed_by_user_id_fkey" FOREIGN KEY ("redeemed_by_user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
