# COURT AI — SRS Decisions, Final Architecture & Implementation Plan

- **Document Status:** Controlling Baseline (Resolves Draft Open Decisions in `COURT_AI_SRS_v1.docx` v1.0 & Guide `Section 44`)
- **Date:** 12 December 2026
- **Scope:** Educational prototype only (not an official court system; not affiliated with Adalat AI)
- **Precedence Rule:** `COURT_AI_SRS_v1.docx` (`v1.0`) + this Decision & Architecture Baseline govern all implementation. Where `COURT AI — Project Understanding, Product Specification, Architecture & Interview Guide` (`Section 36`, p. 40) shows a different 5-prompt order (`Foundation → Staff → Judge → Lawyer → Citizen + Admin`), **this document and SRS Sections 11–12 supersede it** (`Super Admin → Court Admin → Court Staff → Judge → Lawyer → Citizen`).

---

## 1. Resolved Product, Role & Workflow Decisions

| ID | Topic | Final Decision | Controlling SRS Ref | Architectural Impact |
| :--- | :--- | :--- | :--- | :--- |
| **DEC-01** | **Prompt Sequence** | Strict sequential order: `Prompt 1: Foundation + Super Admin` → `Prompt 2: Court Admin` → `Prompt 3: Court Staff` → `Prompt 4: Judge` → `Prompt 5A: Lawyer` → `Prompt 5B: Citizen`. | SRS `§11–12` | Administrative & operational dependencies exist in DB before downstream consumers; Prompt 5A must pass full checkpoint and Git push before 5B begins. |
| **DEC-02** | **Frontend Design & Visual References** | The 11 supplied screenshots are the complete visual reference set. Do not block waiting for more screenshots. Use their clean high-contrast aesthetic (obsidian `#0B0B0B`, crisp white `#FFFFFF`, neutral grays, subtle warm gold `#EAB34B` accents, split-screen auth, flat bordered cards, segmented 16-char key input, clear inline errors) without copying Adalat AI branding, logos, illustrations, or text. Extend cleanly into an institutional light-first workspace for operational screens not explicitly shown. | SRS `§8`, Guide `§2.2` | Prompt 1 establishes shared COURT AI design tokens and reusable components (`AuthSplitLayout`, `AppShell`, `DataTable`, `FormField`, `StatusBadge`, `ConfirmModal`). |
| **DEC-03** | **Super Admin Provisioning** | Pre-provisioned via an idempotent environment-based CLI/seed script reading `SUPER_ADMIN_EMAIL`, `SUPER_ADMIN_PASSWORD`, and `SUPER_ADMIN_NAME`. No public signup. | SRS `§2.1` | Implemented in Prompt 1 via `apps/api/src/scripts/seed-super-admin.ts`; runs safely multiple times without duplicating rows. |
| **DEC-04** | **Onboarding / Registration Fields** | Both Court Admin invite acceptance (`/accept-invitation`) and Judge/Staff license-key registration (`/register/license`) collect **Full Name, Email, Password, and Invitation Token / 16-char License Key**. | SRS `§2.1`, `SA-03`, `CA-02` | Single atomic transaction creates `users` + `user_court_roles` and marks invitation/license consumed (`used_at`, `accepted_by_user_id`). |
| **DEC-05** | **Court Deactivation** | Deactivating a court (`SA-02`) immediately blocks login and all operational API access for users in that court while retaining all historical records intact (no hard deletes). | SRS `SA-02`, `NFR-04` | Auth login & protected middleware check `court.status === 'active'`; deactivation revokes active court users' `refresh_tokens` inside a transaction. |
| **DEC-06** | **Lawyer Verification Ownership** | **Super Admin** manually reviews, approves, or rejects Lawyer accounts (`L-01`), because Lawyers register platform-wide with a Bar Council enrolment number without a court-specific license. | SRS `L-01`, `§14` | Pending Lawyer cannot access any approved-Lawyer API; Super Admin receives a `Lawyer Verification` review queue in Prompt 5A (keeping Prompt 1 strictly focused on `SA-01..04`). |
| **DEC-07** | **Judge Assignment & Lawyer Case Grants** | **Court Staff** assigns Judges to cases (`J-01`) and grants/revokes `case_access_grants` (`L-02`) within their own court. Scheduling a Judge on a hearing (`CS-04`) assigns that hearing's Judge, while case-level visibility requires explicit case assignment or an active `case_access_grant`. | SRS `J-01`, `L-02`, `CS-04` | Court Staff case workspace (Prompt 3) includes Judge assignment support; Lawyer `case_access_grants` management is exposed cleanly in Staff/Case Access (Prompt 5A). |
| **DEC-08** | **Court Admin User Management** | Court Admin (`CA-03`) may **activate or deactivate** Judges and Court Staff in their own court. **No role switching** between Staff and Judge is permitted. | SRS `CA-03` | Prevents orphaned case/hearing ownership and role confusion; deactivation immediately revokes `refresh_tokens` and fails future protected calls. |
| **DEC-09** | **Default Case & Document Visibility** | Cases default to `visibility = 'restricted'` and uploaded documents default to `visibility = 'private'`. Only explicitly marked `'public'` cases, `'public'` timeline events, and `'public'` orders appear in Citizen search/tracking using a strict public-safe projection. | SRS `C-01`, `C-03`, `AI-DOC-02` | Prevents accidental data leakage; Staff explicitly marks public-safe case records/orders (`CS-01`, `CS-03`). |
| **DEC-10** | **Unauthenticated Public Search** | Public case search (`C-01`) and public case detail/timeline view (`C-03`) are available **without login**. Personal tracking (`C-02`), own order upload/explanation (`C-04`), text assistant (`C-05`), persistent language preference (`C-06`), and notifications (`C-07`) require Citizen sign-in. | SRS `§2.1`, `C-01..C-07` | Public routes (`/api/v1/public/cases*`) enforce strict public field projections and sample/demo labels. |

---

## 2. Resolved Technical Stack & Architecture Decisions

| ID | Layer | Final Choice | Rationale & Boundaries |
| :--- | :--- | :--- | :--- |
| **ARCH-01** | **Monorepo & Tooling** | `npm workspaces` (`Node.js v22`, `TypeScript 5`) + separate `Python 3.12` FastAPI service | Workspaces: `apps/web`, `apps/api`, `packages/shared-types`; Python service in `services/ai-service`. Shared DTOs/enums prevent frontend/backend type drift (`NFR-02`). |
| **ARCH-02** | **Frontend Stack** | `React` + `TypeScript` + `Vite` + `Tailwind CSS` + `Lucide React` icons + `React Router` + `TanStack Query` | Role-guarded routes, centralized typed HTTP client (`fetch` wrapper with single-flight refresh), reusable UI library, accessible semantic HTML (`NFR-08`). |
| **ARCH-03** | **Business Backend** | `Node.js` + `Express` modular monolith (`apps/api`) | 11 bounded domain modules (`auth`, `users`, `courts`, `licenses`, `cases`, `hearings`, `documents`, `transcripts`, `ai-gateway`, `notifications`, `audit`) + `worker.ts` entrypoint. |
| **ARCH-04** | **Database & ORM** | `PostgreSQL 16` + `Prisma ORM` (`prisma migrate`) | Type-safe queries, declarative schema, repeatable forward SQL migrations, interactive `$transaction` support, raw SQL support for conditional atomic token/license redemption. |
| **ARCH-05** | **Auth & Session Security** | `argon2` (`argon2id`) passwords + short-lived JWT access token (`15m`, in-memory) + rotating hashed refresh token (`7d`, `HttpOnly; SameSite=Lax` cookie scoped to `/api/v1/auth`) | Eliminates CSRF risk on API mutations while protecting refresh tokens from XSS; auth middleware verifies active user + active court status (`NFR-03`). |
| **ARCH-06** | **Private Object Storage** | S3-compatible `MinIO` in Docker (`@aws-sdk/client-s3` + `s3-request-presigner`) *(added in Prompt 3)* | Intentionally deferred from Prompt 1 until document upload (`CS-03`). Zero public bucket policies; random UUID keys; size/MIME/magic-byte validation (`AI-DOC-01`); files served only via authorized Node stream or `<=60s` signed URL (`AI-DOC-02`). |
| **ARCH-07** | **Queue & Realtime** | `Redis 7` + `BullMQ` + `Socket.IO` (with HTTP polling fallback) | `Redis 7` provisioned in `infrastructure/docker/docker-compose.yml` from Prompt 1; BullMQ workers & Socket.IO activate in Prompt 3 with bounded retries (`attempts: 3`, exponential backoff) and polling fallback. |
| **ARCH-08** | **AI Service & Orchestration** | `Python 3.12` + `FastAPI` + `Pydantic v2` + `LangChain` + selective `LangGraph` *(added in Prompt 3)* | Internal-only HTTP service authenticated via `X-Internal-Service-Token` (`ai-gateway`). Simple Q&A/summaries use linear LangChain pipelines; multi-document comparison uses bounded LangGraph (`max_docs=5`, `max_steps=6`). |
| **ARCH-09** | **Vector Store** | `Qdrant` (`court_ai_chunks` collection) *(added in Prompt 3)* | Intentionally deferred from Prompt 1 until document chunking/indexing (`AI-DOC-04`). Appended to `infrastructure/docker/docker-compose.yml` in Prompt 3 without altering Postgres/Redis volumes. Always queried with explicit `document_id` allow-list resolved from Postgres; re-checked in Node before returning citations (`AI-RAG-01`). |
| **ARCH-10** | **AI Provider Adapters** | Swappable env-configured adapters + deterministic `mock` mode for CI | **OCR:** `PyMuPDF` selectable text first, `Tesseract OCR` (`eng+hin`) on scanned pages (`OCR_PROVIDER`). **STT:** local `faster-whisper` + neutral diarisation (`STT_PROVIDER`). **LLM/Embeddings:** `LLM_PROVIDER` (`gemini`/`openai`/`mock`), `EMBEDDING_PROVIDER` (`gemini`/`openai`/`local`/`mock`). Zero keys in frontend or logs (`AI-RAG-04`). |
| **ARCH-11** | **Email & Court Data** | Dev safe-copy & in-app notifications initially; synthetic demo fixtures | `EMAIL_ENABLED=false` by default: invite links & license keys returned **once** in creator HTTP response for modal copy (never logged). Citizen notifications persist in-app (`C-07`). Synthetic fixtures labeled `is_demo_data=true`. |
| **ARCH-12** | **Testing & Observability** | `Vitest` + `Supertest` + `Playwright` + `pytest` + `Pino` / `structlog` | Every request & BullMQ job carries `X-Correlation-Id`. Logs redact `password`, `token`, `licenseKey`, `authorization`, `cookie`, and raw document/transcript bodies (`NFR-04`). |

---

## 3. Target Monorepo & Backend Module Boundaries

```text
court-ai/
├── apps/
│   ├── web/                          # React + TypeScript + Tailwind frontend
│   │   └── src/
│   │       ├── app/                  # Router, providers, role route guards
│   │       ├── components/           # Reusable UI primitives (forms, tables, modals, badges, viewers)
│   │       ├── features/             # Role & capability modules (auth, super-admin, court-admin, staff, judge, lawyer, citizen)
│   │       ├── hooks/                # Shared React Query / socket / auth hooks
│   │       ├── lib/                  # Typed API client, error mapper, formatting
│   │       └── styles/               # Design tokens & Tailwind base
│   └── api/                          # Node.js + Express + Prisma modular monolith
│       ├── prisma/                   # schema.prisma, migrations/, seeds
│       └── src/
│           ├── config/               # Zod startup env validation, logger, redis, s3, db
│           ├── middleware/           # auth, rbac, resource-authz, rate-limit, validate, error-handler, correlation-id
│           ├── modules/
│           │   ├── auth/             # login, refresh, logout, invite accept, license register, lawyer/citizen register
│           │   ├── users/            # user queries, language preferences, lawyer profile status
│           │   ├── courts/           # court CRUD, deactivation, Super Admin dashboard
│           │   ├── licenses/         # Judge/Staff 16-char license lifecycle + Court Admin dashboard
│           │   ├── cases/            # case registration, search, state machine, timeline, judge assign, access grants
│           │   ├── hearings/         # scheduling, rescheduling, judge workspace queries
│           │   ├── documents/        # upload validation, private S3 storage, processing state, authorized download
│           │   ├── transcripts/      # audio upload, transcript segments, human review & edit history, summaries
│           │   ├── ai-gateway/       # typed HTTP client to FastAPI + post-retrieval citation permission re-check
│           │   ├── notifications/    # Citizen case tracking, notification preferences, deduped in-app dispatch
│           │   └── audit/            # append-only platform & court audit writer/queries
│           ├── workers/              # BullMQ processors (document-ingestion, audio-transcription, notifications, vector-cleanup)
│           ├── server.ts             # HTTP + Socket.IO entrypoint
│           └── worker.ts             # Standalone BullMQ worker entrypoint
├── services/
│   └── ai-service/                   # Python + FastAPI AI service
│       ├── app/
│       │   ├── api/                  # Internal routers (/internal/documents/*, /audio/*, /rag/*, /workflows/*, /summaries/*)
│       │   ├── core/                 # Pydantic Settings, internal token auth, correlation logging
│       │   ├── providers/            # LLM, embedding, OCR, STT provider adapters + deterministic mock adapter
│       │   ├── pipelines/            # PDF/OCR extraction, page chunker, Qdrant repo, RAG, LangGraph comparison, transcription
│       │   └── schemas/              # Strict Pydantic v2 request/response contracts
│       └── tests/                    # pytest unit, RAG eval, abstention & prompt-injection suites
├── packages/
│   └── shared-types/                 # Shared TypeScript DTOs, enums, error codes, state-machine constants
├── infrastructure/
│   └── docker/                       # docker-compose.yml (PostgreSQL, Redis, Qdrant, MinIO)
├── docs/                             # SRS decisions, API contracts, architecture & test runbooks
├── fixtures/                         # Synthetic PDFs (selectable/scanned/mixed), sample audio, golden Q&A eval JSON
├── tests/e2e/                        # Playwright end-to-end tests per user role
├── .env.example
└── README.md
```

---

## 4. System Architecture & Data Flow

```mermaid
flowchart TB
    U["6 User Roles + Unauthenticated Public Visitor"] --> FE["React + TypeScript + Tailwind (apps/web)"]
    FE -->|"HTTPS REST + Auth Bearer + HttpOnly Refresh Cookie"| API["Node.js + Express Modular Monolith (apps/api)"]
    FE <-->|"Authenticated Room Events (Socket.IO / Polling Fallback)"| API

    API --> AUTH["AuthN + RBAC + Resource-Level Policy Guards"]
    API --> PG[("PostgreSQL 16 (Authoritative Source of Truth)")]
    API --> S3[("Private MinIO / S3 Storage")]
    API --> REDIS["Redis 7 + BullMQ Queues"]

    REDIS --> WRK["BullMQ Workers (apps/api worker.ts)"]
    WRK -->|"X-Internal-Service-Token"| AI
    API -->|"Sync RAG / Summary / Compare via ai-gateway"| AI["Python + FastAPI AI Service (services/ai-service)"]

    AI --> S3
    AI --> PG
    AI --> QDRANT[("Qdrant Vector Index (Filtered by Allowed Doc IDs)")]
    AI --> PROV["Configured OCR / STT / Embedding / LLM Providers"]
```

### Mandatory Execution & Consistency Rules
1. **Frontend isolation:** `apps/web` communicates **only** with `apps/api`; it never accesses PostgreSQL, Redis, Qdrant, S3, or FastAPI directly.
2. **Backend ownership:** `apps/api` owns all identity, court scope, case ownership, permissions, transactions, and audit logs.
3. **Worker re-verification:** Before publishing results or marking a job `ready`, workers re-check that the document/hearing has not been deleted or revoked while queued.
4. **Vector consistency:** Qdrant is a derived index, never source of truth. Document retry, document soft-delete, and `case_access_grant` revocation enforce vector invalidation/exclusion and mandatory PostgreSQL re-verification before returning any citation (`AI-RAG-01`).

---

## 5. Finalized Relational Data Model (23 Entities)

Reconciles Guide `Section 20` with every SRS requirement, transaction boundary, and security rule:

### 5.1 Identity, Tenancy & Access Control
1. **`users`**: `id (UUID PK)`, `name`, `email (CI UNIQUE)`, `password_hash`, `global_role (NONE | SUPER_ADMIN | LAWYER | CITIZEN)`, `status (active | inactive)`, `preferred_language (en | hi)`, `created_at`, `updated_at`.
2. **`refresh_tokens`**: `id`, `user_id FK`, `token_hash UNIQUE`, `family_id`, `expires_at`, `revoked_at`, `replaced_by_id`, `created_at`.
3. **`courts`**: `id`, `name UNIQUE`, `code UNIQUE`, `location`, `description`, `status (active | inactive)`, `deactivated_at`, `created_at`, `updated_at`.
4. **`user_court_roles`**: `id`, `user_id FK`, `court_id FK`, `role (COURT_ADMIN | COURT_STAFF | JUDGE)`, `status (active | inactive)`, `created_at`, `updated_at` (`UNIQUE(user_id, court_id)`).
5. **`court_invitations`**: `id`, `token_hash UNIQUE`, `court_id FK`, `email`, `expires_at`, `used_at`, `revoked_at`, `accepted_by_user_id FK?`, `created_by FK`, `created_at`.
6. **`licenses`**: `id`, `key_hash UNIQUE`, `court_id FK`, `role (COURT_STAFF | JUDGE)`, `intended_email`, `expires_at`, `used_at`, `revoked_at`, `redeemed_by_user_id FK?`, `created_by FK`, `created_at`.
7. **`lawyer_profiles`**: `id`, `user_id UNIQUE FK`, `enrolment_number`, `verification_status (pending | approved | rejected)`, `reviewed_by FK?`, `reviewed_at?`, `rejection_reason?`, `created_at`, `updated_at`.
8. **`audit_logs`** *(append-only)*: `id`, `actor_id FK?`, `court_id FK?`, `action`, `target_type`, `target_id`, `correlation_id`, `metadata_json`, `created_at`. Indexed on `(created_at DESC)` and `(court_id, created_at DESC)`.

### 5.2 Cases, Hearings & Grants
9. **`cases`**: `id`, `court_id FK`, `case_number`, `year`, `case_type`, `title`, `status (filed | scrutiny | listed | heard | order_reserved | disposed | adjourned)`, `filing_date`, `assigned_judge_id FK?`, `visibility (restricted | public)`, `parties_json`, `public_parties_summary?`, `is_demo_data`, `source_label`, `last_synced_at?`, `created_by FK`, `created_at`, `updated_at`. `UNIQUE(court_id, case_number, year, case_type)`.
10. **`case_access_grants`**: `id`, `case_id FK`, `user_id FK`, `access_type (judge_assignment | lawyer_representation | read_only)`, `granted_by FK`, `expires_at?`, `revoked_at?`, `created_at`.
11. **`hearings`**: `id`, `case_id FK`, `judge_id FK`, `scheduled_at (timestamptz)`, `courtroom`, `purpose`, `status (scheduled | completed | adjourned | cancelled | rescheduled)`, `rescheduled_from_id FK?`, `visibility (restricted | public)`, `created_by FK`, `created_at`, `updated_at`.
12. **`case_events`** *(append-only)*: `id`, `case_id FK`, `event_type`, `actor_id FK?`, `visibility (internal | public)`, `event_time`, `details_json`, `created_at`.
13. **`http_idempotency_keys`**: `id`, `key`, `user_id FK`, `endpoint`, `response_status`, `response_body_json`, `expires_at`, `created_at`. `UNIQUE(key, user_id, endpoint)`.

### 5.3 Documents, Vectors, Transcripts & Summaries
14. **`documents`**: `id`, `case_id FK?`, `court_id FK?`, `owner_id FK`, `title`, `document_type (pleading | order | judgment | evidence | personal_upload | other)`, `object_key UNIQUE`, `mime_type`, `size_bytes`, `checksum_sha256`, `page_count?`, `visibility (private | case_shared | public)`, `status (uploaded | queued | processing | ready | failed | needs_review)`, `extraction_version`, `attempt_count`, `error_category?`, `error_message_safe?`, `is_demo_data`, `deleted_at?`, `created_at`, `updated_at`.
15. **`document_pages`**: `id`, `document_id FK`, `page_number`, `extracted_text`, `extraction_method (selectable | ocr | mixed)`, `extraction_status`, `confidence?`. `UNIQUE(document_id, page_number)`.
16. **`document_chunks`**: `id`, `document_id FK`, `page_number`, `chunk_index`, `char_start?`, `char_end?`, `content`, `vector_id`, `extraction_version`, `embedding_model_version`, `created_at`. `UNIQUE(document_id, chunk_index, extraction_version)`.
17. **`transcripts`**: `id`, `hearing_id UNIQUE FK`, `audio_object_key UNIQUE`, `audio_mime_type`, `audio_size_bytes`, `job_id?`, `status (uploaded | queued | processing | ready | needs_review | failed)`, `review_status (draft | reviewed | approved)`, `provider?`, `model?`, `language?`, `attempt_count`, `error_category?`, `reviewed_by FK?`, `reviewed_at?`, `approved_by FK?`, `approved_at?`, `created_by FK`, `created_at`, `updated_at`.
18. **`transcript_segments`**: `id`, `transcript_id FK`, `segment_index`, `start_ms`, `end_ms`, `speaker_label`, `speaker_confirmed (bool)`, `original_text`, `edited_text?`, `confidence?`, `review_status (draft | edited | confirmed)`, `edited_by FK?`, `edited_at?`.
19. **`summaries`**: `id`, `source_type (transcript | document | multi_document)`, `source_id`, `case_id FK?`, `created_by FK`, `audience_role (judge | lawyer | citizen)`, `language`, `original_content_json`, `edited_content_json?`, `citations_json`, `model`, `is_ai_generated (true)`, `review_status (draft | reviewed | approved | rejected)`, `reviewed_by FK?`, `reviewed_at?`, `created_at`, `updated_at`.

### 5.4 Citizen Tracking, Assistant & Notifications
20. **`case_tracking`**: `id`, `case_id FK`, `citizen_user_id FK`, `notification_preferences_json`, `created_at`. `UNIQUE(case_id, citizen_user_id)`.
21. **`notifications`**: `id`, `recipient_id FK`, `case_id FK`, `event_id FK`, `channel (in_app | email)`, `title`, `body_safe`, `dedupe_key UNIQUE`, `delivery_status (pending | sent | failed)`, `attempt_count`, `read_at?`, `sent_at?`, `created_at`. `dedupe_key = "{recipient_id}:{event_id}:{channel}"`.
22. **`citizen_conversations`**: `id`, `user_id FK`, `case_id FK?`, `document_id FK?`, `expires_at`, `created_at`, `updated_at`.
23. **`citizen_messages`**: `id`, `conversation_id FK`, `sender (user | assistant)`, `intent?`, `content`, `citations_json`, `language`, `created_at`.

---

## 6. Finalized API Contracts & Authorization Matrix

All routes mount under `/api/v1`.
- **Success envelope:** `{ "data": ..., "meta": { "page": 1, "pageSize": 20, "total": 42, "totalPages": 3 } }`
- **Error envelope:** `{ "error": { "code": "FORBIDDEN", "message": "...", "details": [...], "correlationId": "..." } }`

| Phase / Module | Endpoints | Auth & Resource Policy |
| :--- | :--- | :--- |
| **Auth (P1–P5)** | `POST /auth/login`, `/refresh`, `/logout`, `GET /auth/me`, `POST /auth/invitations/accept` (P1), `POST /auth/register/license` (P2), `POST /auth/register/lawyer` (P5A), `POST /auth/register/citizen` (P5B) | Rate-limited; atomic token/license consumption; login verifies `user.status='active'` & active court (`DEC-05`); generic credential errors. |
| **Super Admin (P1 + P5A)** | `GET /admin/dashboard`, `GET/POST/PATCH /admin/courts`, `POST /admin/courts/:id/deactivate`, `GET/POST /admin/invitations`, `POST /admin/invitations/:id/revoke`, `GET /admin/audit-logs`, *(P5A: `GET /admin/lawyers`, `PATCH /admin/lawyers/:id/verify`)* | `requireRole('SUPER_ADMIN')`; zero access to case/document/transcript routes. |
| **Court Admin (P2)** | `GET /court-admin/dashboard`, `GET/POST /court-admin/licenses`, `POST /court-admin/licenses/:id/revoke`, `GET /court-admin/users`, `POST /court-admin/users/:id/activate`, `POST /court-admin/users/:id/deactivate`, `GET /court-admin/audit-logs` | `requireRole('COURT_ADMIN')`; `courtId` derived strictly from authenticated `user_court_roles`; reject client `court_id`; cannot switch roles (`DEC-08`). |
| **Court Staff (P3 + P5A)** | `POST/GET /cases`, `GET /cases/:id`, `PATCH /cases/:id/assign-judge`, `POST /cases/:id/status`, `POST/GET /cases/:id/hearings`, `PATCH /hearings/:id/reschedule`, `POST/GET /cases/:id/documents`, `GET /documents/:id/download`, `GET /documents/:id/status`, `POST /documents/:id/retry`, *(P5A: `GET/POST /cases/:id/access-grants`, `DELETE /cases/:id/access-grants/:grantId`)* | `requireRole('COURT_STAFF')`; `resource.court_id === session.courtId`; Judge assigned to case/hearing must be active in same court. |
| **Judge (P4)** | `GET /judge/dashboard`, `GET /judge/cases`, `GET /judge/cases/:id`, `GET /judge/hearings/:id`, `POST /hearings/:id/audio`, `GET /hearings/:id/audio-stream`, `GET /transcripts/:id`, `PATCH /transcripts/:id/segments/:segId`, `POST /transcripts/:id/review`, `POST /transcripts/:id/summary`, `PATCH /summaries/:id/review`, `POST /judge/cases/:id/ai/qa`, `POST /judge/cases/:id/ai/compare` | `requireRole('JUDGE')` + court match + explicit case assignment (`cases.assigned_judge_id = user.id` or active `case_access_grants`). Unassigned Judge gets `403`/`404`. |
| **Lawyer (P5A)** | `GET /lawyer/status`, `GET /lawyer/cases`, `GET /lawyer/cases/:id`, `POST/GET /lawyer/documents`, `DELETE /lawyer/documents/:id`, `POST /lawyer/ai/qa`, `POST /lawyer/ai/summarize`, `POST /lawyer/ai/extract`, `POST /lawyer/ai/compare` | `requireRole('LAWYER')` + `verification_status === 'approved'` + unrevoked `case_access_grants` or `document.owner_id === user.id` checked on every read, download, Qdrant query, and citation return. |
| **Citizen (P5B)** | `GET /public/cases`, `GET /public/cases/:id` *(unauthenticated)*; `GET/POST/DELETE /citizen/tracked-cases`, `PATCH /citizen/preferences`, `POST/GET /citizen/documents`, `POST /citizen/orders/explain`, `POST /citizen/assistant/messages`, `GET /citizen/assistant/conversations/:id`, `GET/PATCH /notifications*` | Public endpoints strictly return `visibility='public'` projections; Citizen endpoints require `CITIZEN` role & enforce `user_id` ownership. |

---

## 7. Design System & UI Extension Rules

Derived from the reference screenshots and aligned identically across the public landing page, auth flows, and all role workspaces (`DEC-02`, SRS `§8`):
- **Typography:** `"Plus Jakarta Sans"` + `"Inter"` (`heading-editorial`: `font-weight: 500`, `letter-spacing: -0.03em`; body: `font-weight: 400`).
- **Color Tokens:**
  - Pure dark brand surface & sidebar: `#000000` (with `#21201D` warm charcoal hover/CTA surface)
  - Workspace canvas & cards: `#FAFAFA` app background & `#FFFFFF` cards/tables/forms
  - Borders & dividers: `1px solid rgba(0, 0, 0, 0.10)` (`border-black/10`)
  - Primary text: `#111111`, Muted text: `#64748B`
  - Accent gold: `#EAB34B` (role indicator dot `•`, KPI card top rule `border-t-2 border-t-[#EAB34B]`, primary hero CTA)
  - Primary operational action button: `rounded-full bg-[#000000] text-white hover:bg-[#21201D]` (secondary: `rounded-full border border-black/15`)
  - Semantic status colors: Success `#15803D`, Warning `#B45309`, Danger `#DC2626`, Info `#2563EB`
- **Brand Assets:** `CourtLogo` (`/brand/court-ai-mark-ivory-on-dark.svg` on dark, `/brand/court-ai-mark-on-light.svg` on light) + favicon (`/brand/court-ai-app-icon.svg`).
- **Layout Archetypes (Applies to Prompts 1–5):**
  1. **Auth & Onboarding (`Login`, `/accept-invitation`, `/register/license`, `/register/lawyer`, `/register/citizen`):** 50/50 `AuthSplitLayout` (left crisp white form + `• Educational Prototype` pill + `.heading-editorial` title + inline error alerts + segmented 4×4 input for 16-char keys; right `#000000` COURT AI brand panel).
  2. **Role Dashboards & Operational Workspaces:** Clean light-first `AppShell` (`#000000` left sidebar with `#EAB34B` active dot + `#FAFAFA` main workspace, white `border-black/10` cards/tables, `rounded-full` action pills, zero random gradients, zero emojis).
  3. **Document / Transcript / Order Split Workspace (`Judge`, `Lawyer`, `Citizen`):** Two-column workspace keeping original PDF page / audio timeline / original order visible alongside AI drafts, citations, and mandatory AI-generated / informational disclaimers.
- **Mandatory Screen States:** Every view implements `loading` skeleton, actionable `empty` state, inline `validation` feedback, `success` confirmation / one-time secret modal, `forbidden` (`403`) fallback, `failure` retry banner, and `ConfirmModal` for destructive/irreversible actions.

---

## 8. Five-Prompt Implementation & Verification Plan

| Prompt | Scope & SRS IDs | Key Deliverables | Mandatory Gate Before Next Prompt |
| :--- | :--- | :--- | :--- |
| **Prompt 1: Foundation + Super Admin** | Phase 0 + `SA-01..SA-04` | Monorepo (`apps/web`, `apps/api`, `packages/shared-types`), Docker (`PostgreSQL`, `Redis`), Prisma migrations (`users`, `refresh_tokens`, `courts`, `user_court_roles`, `court_invitations`, `audit_logs`), Super Admin CLI seed, auth/JWT+refresh rotation, RBAC + error + logger framework, Design System, Login + Invite Accept + Super Admin UI. | Unit + integration + permission + Playwright E2E green; lint/typecheck/build pass; `README.md`, `.env.example` & API docs updated; owner approval; **Git init, commit & push**. |
| **Prompt 2: Court Admin** | `CA-01..CA-04` | `licenses` migration, Court Admin dashboard (`CA-01`), atomic 16-char Judge/Staff license issuance + `/register/license` (`CA-02`), user activate/deactivate + immediate session revocation (`CA-03`), court-only audit log (`CA-04`). | Cross-court isolation + concurrent license race + deactivation tests + P1 regression green; UI review; docs updated; owner approval; **Git commit & push**. |
| **Prompt 3: Court Staff** | `CS-01..CS-06`, `AI-DOC-01..05` | Migrations (`cases`, `case_events`, `hearings`, `documents`, `document_pages`, `document_chunks`, `http_idempotency_keys`); Docker adds `MinIO` & `Qdrant`; `services/ai-service` PDF/OCR + chunker + Qdrant indexing; BullMQ worker + Socket.IO/polling; case registration, Judge assignment, status state machine, hearing scheduling, private PDF upload & retry UI. | State machine + duplicate/double-submit + PDF/OCR + worker retry reliability + cross-court authz tests + P1–P2 regression green; owner approval; **Git commit & push**. |
| **Prompt 4: Judge** | `J-01..J-06`, `AI-RAG-01..04`, `AI-AUD-01..05` | Migrations (`transcripts`, `transcript_segments`, `summaries`, `case_access_grants`); BullMQ audio STT worker (`faster-whisper` adapter + neutral diarisation); timestamped editable transcript + edit history + human review; segment-linked AI draft summary; Judge RAG Q&A + bounded LangGraph comparison. | Assigned vs unassigned access + audio upload/retry + transcript edit audit + RAG citation/abstention eval + P1–P3 regression green; owner approval; **Git commit & push**. |
| **Prompt 5A: Lawyer** *(Sub-milestone 1)* | `L-01..L-06` | `lawyer_profiles` migration; Lawyer signup + Super Admin verification queue; Court Staff `case_access_grants` create/revoke UI; private Lawyer PDF uploads; cited Q&A + PDF page viewer; schema-validated summary/extraction; LangGraph multi-doc compare + revocation vector enforcement. | Pending/rejected denial + grant/revocation + Qdrant ACL + RAG/extraction/compare evals + P1–P4 regression green; owner approval; **Git commit & push BEFORE starting 5B**. |
| **Prompt 5B: Citizen** *(Sub-milestone 2)* | `C-01..C-07` | Migrations (`case_tracking`, `notifications`, `citizen_conversations`, `citizen_messages`); unauthenticated public case search & status/history (`C-01`, `C-03`); personal tracking (`C-02`); plain-language order explainer (`C-04`); guarded EN/HI text assistant (`C-05`, `C-06`); deduped event-driven notifications (`C-07`). | Public vs restricted projection + cross-citizen isolation + EN/HI & prompt-injection/refusal evals + notification dedup + full 6-role E2E regression green; final docs; owner approval; **Git commit & push**. |

---

## 9. Prompt 2 Traceability & Verification Status (`CA-01..CA-04`)

| SRS ID | Requirement | Implementation | Verification |
| :--- | :--- | :--- | :--- |
| `CA-01` | Court Admin Dashboard | `GET /api/v1/court-admin/dashboard`, `CourtAdminDashboardPage.tsx` | Verified via `court-admin.db.test.ts` & `CourtAdminDashboardPage.test.tsx` |
| `CA-02` | Judge & Court Staff 16-char License Issuance & Redemption | `POST /api/v1/court-admin/licenses`, `POST /api/v1/court-admin/licenses/:id/revoke`, `POST /api/v1/auth/register/license`, `LicensesPage.tsx`, `RegisterLicensePage.tsx`, `SegmentedKeyInput.tsx` | Verified via `crypto-and-env.test.ts`, `court-admin-rbac.test.ts`, `court-admin.db.test.ts`, `RegisterLicensePage.test.tsx` |
| `CA-03` | Court User Activation/Deactivation & Session Revocation | `GET /api/v1/court-admin/users`, `POST /api/v1/court-admin/users/:id/activate`, `POST /api/v1/court-admin/users/:id/deactivate`, `CourtUsersPage.tsx` | Verified via `court-admin.db.test.ts` (includes self/peer `COURT_ADMIN` protection & refresh revocation) |
| `CA-04` | Court-Scoped Append-Only Audit Log | `GET /api/v1/court-admin/audit-logs`, `CourtAuditLogsPage.tsx` | Verified via `court-admin.db.test.ts` (cross-court isolation) |

---

## 10. Prompt 3 Traceability & Verification Status (`CS-01..CS-06`, Option B)

| SRS ID | Requirement | Implementation | Verification |
| :--- | :--- | :--- | :--- |
| `CS-01` | Case Registration & Concurrency-Safe Case Numbering | `POST /api/v1/cases`, `case_sequences`, `http_idempotency_keys`, `RegisterCaseModal.tsx` | Verified via `staff.db.test.ts` (concurrent auto-numbering, `409` duplicate, `Idempotency-Key`) |
| `CS-02` / `CS-05` | Case Search, Filtering, State Machine & Timeline | `GET /api/v1/cases`, `GET /api/v1/cases/:id`, `POST /api/v1/cases/:id/status`, `cases.state-machine.ts`, `CasesPage.tsx`, `CaseDetailPage.tsx` | Verified via `staff-cases-docs.test.ts` & `staff.db.test.ts` |
| `J-01` (`DEC-07`) | Judge Assignment & Explicit `CaseAccessGrant` | `PATCH /api/v1/cases/:id/assign-judge`, `GET /api/v1/staff/judges` | Verified via `staff.db.test.ts` (court check + `judge_assignment` grant) |
| `CS-04` | Hearing Scheduling, ±30m Overlap Guard, Reschedule & Cancel | `GET/POST /api/v1/hearings`, `PATCH /api/v1/hearings/:id`, `HearingsPage.tsx`, `ScheduleHearingModal.tsx` | Verified via `staff.db.test.ts` (concurrent ±30m conflict `409`, cancelled excluded) |
| `CS-03` / `CS-06` | Private MinIO PDF Upload/Download, BullMQ Queue, Status & Retry *(OCR/Qdrant deferred per Option B)* | `POST /api/v1/cases/:caseId/documents`, `GET /api/v1/documents/:id/download`, `POST /api/v1/documents/:id/retry`, `s3.ts`, `queue.ts`, `socket.ts`, `worker.ts` | Verified via `staff-cases-docs.test.ts` & `staff.db.test.ts` (magic bytes, MinIO roundtrip, cross-court `404`) |
