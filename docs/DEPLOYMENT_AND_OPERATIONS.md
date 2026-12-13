# COURT AI — Cloud Deployment & Operations Runbook

## 1. Recommended Production Topology

- **Frontend (`apps/web`)**: Vercel (Static SPA with `apps/web/vercel.json` rewrite).
- **API (`apps/api`)**: Render Web Service (`node apps/api/dist/server.js`, health check `/api/v1/health/ready`).
- **Workers (`apps/api`)**: Render Background Worker (`node apps/api/dist/worker.js`) for BullMQ (`document-ingestion`, `audio-transcription`, `email-delivery`).
- **AI Service (`services/ai-service`)**: Render Python Web Service (`uvicorn app.main:app`, health check `/health`).
- **Database**: Neon Managed PostgreSQL (`DATABASE_URL` pooled + `DATABASE_URL_UNPOOLED` for Prisma migrations).
- **Redis / Queues**: Upstash Redis (`rediss://...` TCP URL — never REST URL for BullMQ).
- **Vector DB**: Qdrant Cloud (`QDRANT_URL` + `QDRANT_API_KEY`).
- **Object Storage**: AWS S3 primary (`STORAGE_PRIMARY_PROVIDER=aws_s3`), with MinIO local/fallback only when explicitly configured.

> Note: On Render Free tier, web services sleep after 15 minutes of inactivity and background workers require a paid `starter` plan (or running workers inside `courtai-api`, which already starts `document-ingestion`, `audio-transcription`, and `email-delivery` workers when `NODE_ENV !== 'test'`).

---

## 2. Production Environment Variable Checklist

### Vercel (`apps/web`)
- `VITE_API_BASE_URL=https://<your-render-api>.onrender.com/api/v1`

### Render (`courtai-api` & `courtai-worker`)
- `NODE_ENV=production`
- `PORT=4000`
- `CORS_ORIGIN=https://<your-vercel-app>.vercel.app`
- `APP_BASE_URL=https://<your-vercel-app>.vercel.app`
- `DATABASE_URL=<neon-pooled-url>`
- `DATABASE_URL_UNPOOLED=<neon-direct-url>`
- `REDIS_URL=rediss://default:<token>@<host>.upstash.io:6379`
- `ACCESS_TOKEN_SECRET=<min-32-char-random>`
- `REFRESH_TOKEN_SECRET=<min-32-char-random>`
- `INTERNAL_SERVICE_TOKEN=<shared-min-32-char-random>`
- `AI_SERVICE_URL=https://<your-render-ai>.onrender.com`
- `STORAGE_PRIMARY_PROVIDER=aws_s3` (or `minio` if using hosted MinIO fallback)
- `AWS_REGION`, `AWS_S3_BUCKET`, `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`
- `EMAIL_ENABLED=true`, `SMTP_HOST=smtp.gmail.com`, `SMTP_PORT=587`, `SMTP_USER`, `SMTP_PASS`, `EMAIL_FROM`

### Render (`courtai-ai`)
- `INTERNAL_SERVICE_TOKEN=<same-shared-token>`
- `QDRANT_URL`, `QDRANT_API_KEY`, `QDRANT_COLLECTION=court_ai_chunks`
- `GEMINI_API_KEY`, `GEMINI_LLM_MODEL=gemini-3.5-flash-lite`, `GEMINI_EMBEDDING_MODEL=gemini-embedding-001`
- `GROQ_API_KEY`, `GROQ_WHISPER_MODEL=whisper-large-v3-turbo`

---

## 3. Database Migration Sequence

Run migrations against Neon using the **unpooled** connection string before deploying new code:

```bash
DATABASE_URL="$DATABASE_URL_UNPOOLED" npx prisma migrate deploy --schema=apps/api/prisma/schema.prisma
```

Seed the initial Super Admin once:

```bash
npm run seed:super-admin --workspace=@court-ai/api
```

---

## 4. Rollback, Backup & Service Restart

- **Database Rollback**: Never run `prisma migrate reset` in production. Use Neon Point-in-Time Restore (PITR) / Branching before applying destructive schema changes.
- **Application Rollback**: In Render and Vercel, roll back to the previous deployment artifact/commit.
- **Upstash / Render Idle Wake**: If Redis (`ECONNRESET`) or Render Free sleeps after inactivity, verify database/service status in the provider console and check `/api/v1/health/ready` or Super Admin **System Diagnostics** (`/api/v1/admin/diagnostics`).
