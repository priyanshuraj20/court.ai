# Court Staff API (`Prompt 3`)

All routes below require:
- Valid Bearer access JWT (`Authorization: Bearer <token>`)
- Active user + active `COURT_STAFF` role + active bound `court`
- Strict tenant derivation from `req.auth.courtId` (client-supplied `courtId` in query/body is rejected with `403 FORBIDDEN`)

---

## Staff Desk & Judges

- `GET /api/v1/staff/dashboard` — Live court metadata, counts (`totalCases`, `activeCases`, `pendingScrutinyCases`, `todayHearings`, `upcomingHearings`, `pendingOrFailedDocuments`), today's hearings, upcoming hearings, recent cases, and pending/failed documents.
- `GET /api/v1/staff/judges` — Active Judges belonging to the Staff member's court.

---

## Cases (`CS-01`, `CS-02`, `CS-05`, `J-01`)

- `GET /api/v1/cases` — Paginated case listing with `search` (case number/title), `caseType`, `status`, `fromDate`, `toDate`.
- `POST /api/v1/cases` — Registers a case inside a PostgreSQL transaction.
  - Supports `Idempotency-Key` header via `http_idempotency_keys`.
  - Auto-generates `{COURT_CODE}/{CASE_TYPE}/{YEAR}/{SEQ:05d}` using atomic `case_sequences` upsert when `caseNumber` is omitted; enforces `UNIQUE(court_id, case_number, year, case_type)`.
  - Defaults `visibility` to `restricted`.
  - If `assignedJudgeId` is provided, verifies the Judge is active in the same court and creates a `judge_assignment` `CaseAccessGrant`.
- `GET /api/v1/cases/:id` — Full case detail, append-only `case_events` timeline, hearings, and non-deleted documents (`404` if not in Staff's court).
- `POST /api/v1/cases/:id/status` — Enforces state-machine transitions (`filed → scrutiny → listed → heard → order_reserved → disposed` + `adjourned`), records `CASE_STATUS_UPDATED` event and audit log.
- `PATCH /api/v1/cases/:id/assign-judge` — Assigns or clears the case Judge and updates `judge_assignment` `CaseAccessGrant` records.

---

## Hearings (`CS-04`)

- `GET /api/v1/hearings` — Paginated hearings with `bucket` (`all` | `today` | `upcoming` | `past`), `status`, and `caseId` filters.
- `POST /api/v1/hearings` — Schedules a hearing with an active same-court Judge.
  - Uses `pg_advisory_xact_lock(hashtext(judgeId))` to serialize concurrent scheduling requests for the same Judge and rejects overlapping `scheduled` hearings within ±30 minutes (`409 CONFLICT`). `cancelled` hearings do not participate in overlap validation.
  - Does **not** grant broader case-level access (`DEC-07`).
- `PATCH /api/v1/hearings/:id` — Updates, cancels (`HEARING_CANCELLED`), or reschedules (`status: 'rescheduled'` creates a linked new hearing with `rescheduledFromId`).

---

## Documents (`CS-03`, `CS-06`, Option B Storage & Queue)

- `GET /api/v1/cases/:caseId/documents` — Lists non-deleted documents for a case in the Staff's court.
- `POST /api/v1/cases/:caseId/documents` — Multipart PDF upload (`file` field + `title`, `documentType`, `visibility` defaulting to `private`).
  - Validates `.pdf` extension, `application/pdf` MIME, `<= MAX_UPLOAD_MB`, and `%PDF-` magic bytes.
  - Stores object in private MinIO bucket under a random UUID key with SHA-256 checksum, creates `documents` row (`status: 'queued'`), enqueues BullMQ `document-ingestion` job, and emits `document:status` via Socket.IO.
- `GET /api/v1/documents/:id/status` — Returns current document processing status.
- `POST /api/v1/documents/:id/retry` — Re-queues a `failed` or `uploaded` document into BullMQ.
- `GET /api/v1/documents/:id/download` — Streams the PDF from private MinIO after verifying `courtId === req.auth.courtId` (`404` otherwise).
