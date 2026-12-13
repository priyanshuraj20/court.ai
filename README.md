# COURT AI — Educational Judicial Workflow Prototype

COURT AI is a role-based judicial workflow and legal-information platform prototype built sequentially one user role at a time following [COURT_AI_SRS_DECISIONS_AND_ARCHITECTURE.md](docs/COURT_AI_SRS_DECISIONS_AND_ARCHITECTURE.md).

> **Disclaimer:** Independent educational prototype inspired by publicly described court-workflow problems. Not an official court system and not affiliated with Adalat AI.

## Current Milestone Status

- **Milestone 1 (Foundation + Super Admin):** Implemented (`SA-01` to `SA-04`).
- **Milestone 2 (Court Admin):** Implemented (`CA-01` to `CA-04`). See [docs/api/court-admin.md](docs/api/court-admin.md).
- **Milestone 3 (Court Staff):** Implemented (`CS-01` to `CS-06`, Option B private MinIO + BullMQ + Socket.IO). See [docs/api/court-staff.md](docs/api/court-staff.md).
- **Upcoming Milestones:** Judge (`J-*`) → Lawyer (`L-*`) → Citizen (`C-*`).

## Local Setup

1. **Copy environment template:**
   ```bash
   cp .env.example .env
   ```
   Also create `apps/api/.env` (or export `DATABASE_URL` in your shell) so Prisma CLI commands locate `DATABASE_URL`.

2. **Start PostgreSQL and Redis:**
   ```bash
   docker compose -f infrastructure/docker/docker-compose.yml up -d
   ```

3. **Install dependencies and generate Prisma client:**
   ```bash
   npm install
   npm run prisma:generate --workspace=@court-ai/api
   ```

4. **Apply database migrations and seed Super Admin:**
   ```bash
   npm run prisma:migrate:deploy --workspace=@court-ai/api
   npm run seed:super-admin --workspace=@court-ai/api
   ```

5. **Run backend & frontend dev servers:**
   ```bash
   npm run dev:api
   npm run dev:web
   ```
   - API: `http://localhost:4000/api/v1/health`
   - Web: `http://localhost:5173`

## Verification Commands

```bash
npm run build
npm run typecheck
npm run lint
npm run test
```

To run live PostgreSQL integration tests in `apps/api`:
```bash
RUN_DB_INTEGRATION_TESTS=true npm run test --workspace=@court-ai/api
```
