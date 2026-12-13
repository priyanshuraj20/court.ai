# COURT AI

**Connecting Every Step of the Court Case Lifecycle.**

COURT AI is a full-stack legal-tech workspace that unifies case registration, hearing scheduling, private document indexing, timestamped hearing transcription, and evidence-grounded AI assistance under strict court-level and role-based access control.

![TypeScript](https://img.shields.io/badge/TypeScript-5.x-3178C6?style=flat-square&logo=typescript&logoColor=white)
![React](https://img.shields.io/badge/React-19-149ECA?style=flat-square&logo=react&logoColor=white)
![Node.js](https://img.shields.io/badge/Node.js-Express-339933?style=flat-square&logo=node.js&logoColor=white)
![FastAPI](https://img.shields.io/badge/Python-FastAPI-009688?style=flat-square&logo=fastapi&logoColor=white)
![PostgreSQL](https://img.shields.io/badge/PostgreSQL-Prisma-4169E1?style=flat-square&logo=postgresql&logoColor=white)
![Redis](https://img.shields.io/badge/Redis-BullMQ-DC382D?style=flat-square&logo=redis&logoColor=white)
![Qdrant](https://img.shields.io/badge/Vector_DB-Qdrant-243B53?style=flat-square)
![MinIO](https://img.shields.io/badge/Storage-MinIO-C72E49?style=flat-square)

---

## The Problem

Court workflows span case registration, physical bundles, scanned PDFs, hearing recordings, schedules, and public status updates. When these records live in disconnected tools:

1. **Fragmented case records** — Filings, hearing dates, and status changes sit across separate logs, forcing repeated manual lookups.
2. **Paper-heavy documentation** — Long PDFs and scanned bundles bury key dates and orders until reviewed page by page.
3. **Hard-to-review hearing records** — Spoken submissions and audio recordings cannot be searched or referenced without a transcript.
4. **Disconnected workflows** — Case registration, Judge assignment, hearing scheduling, and document handling require manual coordination across roles.
5. **Limited citizen visibility** — Litigants struggle to find public case progress or understand formal legal orders in plain language.

---

## How COURT AI Solves It

| Challenge | Implemented COURT AI Solution |
| --- | --- |
| Fragmented case records | Centralised case registry (`{COURT_CODE}/{CASE_TYPE}/{YEAR}/{SEQ:05d}`), timelines, and audit events. |
| Paper-heavy documentation | Private MinIO PDF storage, page-by-page extraction (PyMuPDF + optional Tesseract OCR), and Qdrant indexing. |
| Hard-to-review hearing records | Audio upload, Groq Whisper timestamped transcription, editable draft segments, and manual speaker labels. |
| Disconnected workflows | Role-scoped portals across Super Admin, Court Admin, Court Staff, Judge, Lawyer, and Citizen. |
| Limited citizen visibility | Unauthenticated public case search, tracked-case notifications, and English/Hindi plain-language explanations. |

---

## Key Features

- **Case Management (Court Staff)**: Concurrency-safe automatic or manual case numbering, status state-machine validation, Judge assignment, and `±30 minute` overlap-checked hearing scheduling.
- **Document Processing**: Magic-byte & MIME-validated PDF uploads to private MinIO buckets, BullMQ background ingestion, Socket.IO real-time status updates, and failed-job retries.
- **Hearing Transcription & Review (Judge)**: Audio upload (`.mp3`, `.wav`, `.m4a`, `.ogg`, `.webm`) transcribed via Groq Whisper with segment timestamps, immutable `originalText`, editable `editedText`, manually editable speaker labels *(automatic speaker diarization is not implemented)*, and review/approval audit history.
- **AI-Powered Search & Comparison (Judge & Lawyer)**: Case-scoped RAG question answering, document summarization, structured extraction, and multi-document comparison (LangGraph) with page-level citations and abstention when evidence is missing.
- **Lawyer & Access Governance**: Self-registration with Bar Council enrolment verification by Super Admin, explicit case-level grants/revocations by Court Staff, and isolated private PDF workspaces.
- **Public Search & Citizen Portal**: Unauthenticated search over `visibility = 'public'` cases only, case tracking with deduplicated in-app notifications, and guarded English/Hindi order explanations.
- **Access Control & Security**: Multi-tenant court isolation, JWT access tokens, rotating HTTP-only refresh tokens with reuse detection, Argon2id password hashing, and append-only audit logs.

---

## System Architecture

```mermaid
flowchart TB
  User["User Browser\n(6 Role Workspaces + Public Search)"]

  subgraph Frontend["Frontend (apps/web)"]
    ReactUI["React + TypeScript + Vite\nReact Query + Code-Split Routes"]
  end

  subgraph Backend["Node.js API & Workers (apps/api)"]
    API["Express REST API\nJWT Auth + RBAC + Zod Validation"]
    Socket["Socket.IO Server\nReal-time Ingestion & Audio Status"]
    Workers["BullMQ Workers\ndocument-ingestion | audio-transcription | email-delivery"]
  end

  subgraph Data["Core Data & Storage"]
    PG[("PostgreSQL + Prisma\nCase, Hearing, Transcript, Audit")]
    Redis[("Redis\nBullMQ Queues & Backoff")]
    MinIO[("MinIO Object Storage\nPrivate PDFs & Audio")]
  end

  subgraph AI["Python AI Service (services/ai-service)"]
    FastAPI["FastAPI Internal Service\nX-Internal-Service-Token"]
    Pipelines["LangChain & LangGraph\nPyMuPDF / OCR | RAG Q&A | Compare"]
  end

  subgraph Providers["External Providers"]
    Gemini["Google Gemini\nLLM & Embeddings"]
    Groq["Groq Whisper\nAudio Transcription"]
    Qdrant[("Qdrant Cloud\nPage-Level Vector Index")]
    SMTP["Nodemailer SMTP\nOnboarding & Updates"]
  end

  User -->|HTTPS / WSS| ReactUI
  ReactUI -->|REST + Cookie Auth| API
  ReactUI <-->|Live Status| Socket

  API --> PG
  API --> MinIO
  API --> Redis
  API -->|Internal HTTP| FastAPI

  Redis --> Workers
  Workers --> PG
  Workers --> MinIO
  Workers --> Socket
  Workers --> SMTP
  Workers -->|Ingest & Transcribe| FastAPI

  FastAPI --> Pipelines
  Pipelines --> Gemini
  Pipelines --> Groq
  Pipelines --> Qdrant
```

---

## Document Ingestion & AI Q&A Flow

```mermaid
flowchart LR
  A["PDF Upload\n(Staff / Lawyer / Citizen)"] --> B["API Validation\nMIME, Magic Bytes, Size"]
  B --> C["MinIO Private Storage\nObject Key + SHA-256"]
  C --> D["BullMQ Job\n(document-ingestion)"]
  D --> E["FastAPI Ingestion\nPyMuPDF + Optional OCR"]
  E --> F["Page-Level Chunking\n& PostgreSQL Persist"]
  F --> G["Gemini Embeddings\n(gemini-embedding-001)"]
  G --> H["Qdrant Indexing\n+ Socket.IO Ready Event"]

  I["Authorised User Query"] --> J["RBAC & Case-Scope Check\n(Allowed Document IDs)"]
  J --> K["Qdrant Vector Retrieval\nFiltered by Allowed IDs"]
  K --> L["Gemini Answer\nWith Page Citations or Abstain"]
  L --> M["Re-verify Permissions\n& Return to UI"]
```

---

## Database Schema (Core Entities)

```mermaid
erDiagram
  Court ||--o{ UserCourtRole : "scopes"
  User ||--o{ UserCourtRole : "holds"
  User ||--o{ RefreshToken : "authenticates"
  User ||--o| LawyerProfile : "verifies"
  User ||--o{ AuditLog : "records"

  Court ||--o{ Case : "owns"
  User ||--o{ Case : "assigned_judge"
  Case ||--o{ CaseAccessGrant : "grants"
  User ||--o{ CaseAccessGrant : "receives"

  Case ||--o{ Hearing : "schedules"
  User ||--o{ Hearing : "presides"
  Case ||--o{ CaseEvent : "logs"

  Case ||--o{ Document : "attaches"
  Document ||--o{ DocumentPage : "extracts"
  Document ||--o{ DocumentChunk : "chunks"

  Hearing ||--o| Transcript : "transcribes"
  Transcript ||--o{ TranscriptSegment : "segments"
  Case ||--o{ Summary : "summarizes"

  Case ||--o{ CaseTracking : "tracked_by"
  User ||--o{ CaseTracking : "follows"
  User ||--o{ Notification : "receives"
```

---

## Technology Stack

| Layer | Technology | Purpose |
| --- | --- | --- |
| **Frontend** | React, TypeScript, Vite, Tailwind CSS, TanStack Query | Role-based workspaces, public search, and code-split UI state management. |
| **Backend** | Node.js, Express, TypeScript, Socket.IO | REST API, RBAC enforcement, validation, and real-time job status events. |
| **Database** | PostgreSQL, Prisma ORM | Relational persistence, transactions, migrations, and audit records. |
| **Storage** | MinIO (`@aws-sdk/client-s3` compatible) | Private object storage for case PDFs, private legal documents, and hearing audio. |
| **Background Jobs** | Redis, BullMQ | Asynchronous document ingestion, audio transcription, and email delivery queues. |
| **AI Service** | Python, FastAPI, PyMuPDF, Tesseract *(optional)* | PDF text extraction, chunking, RAG orchestration, and transcription gateway. |
| **LLM & Embeddings** | Google Gemini (`langchain-google-genai`), LangGraph | Grounded Q&A, summaries, structured extraction, and multi-document comparison. |
| **Speech-to-Text** | Groq Whisper (`whisper-large-v3-turbo`) | Timestamped hearing audio transcription into draft segments. |
| **Vector Database** | Qdrant Cloud (`qdrant-client`) | Stores and retrieves page-level document embeddings filtered by document IDs. |
| **Auth & Security** | Argon2id, JWT, HTTP-only Cookies, Zod, Helmet | Password hashing, rotating refresh tokens, schema validation, and rate limiting. |

---

## Project Structure

```text
CourtAI/
├── apps/
│   ├── api/                 # Express REST API, Prisma schema/migrations, BullMQ workers & tests
│   └── web/                 # React + Vite frontend (landing page, public search & 6 role portals)
├── packages/
│   └── shared-types/        # Shared TypeScript DTO contracts across API and Web
├── services/
│   └── ai-service/          # Python FastAPI service (PyMuPDF/OCR, LangChain, LangGraph, Qdrant, Groq)
├── infrastructure/
│   └── docker/              # Local Docker Compose (PostgreSQL, Redis, MinIO, Qdrant)
├── docs/                    # SRS decisions, architecture & deployment runbooks
├── render.yaml              # Render multi-service blueprint (API, Worker, FastAPI AI)
└── .env.example             # Environment variable template (no real secrets)
```

---

## Security and Reliability

- **Authentication**: Argon2id password hashing, short-lived JWT access tokens, and HTTP-only refresh tokens with rotation and token-family revocation on reuse.
- **Authorization**: Route-level RBAC (`SUPER_ADMIN`, `COURT_ADMIN`, `COURT_STAFF`, `JUDGE`, `LAWYER`, `CITIZEN`) plus court-tenant isolation and case-level access checks (`CaseAccessGrant`).
- **Private Files & Validation**: Magic-byte + MIME + size validation (`413` on oversize), private MinIO object storage with orphan-file cleanup on DB failure, and `404` mapping for missing objects.
- **Observability & Resilience**: Request correlation IDs, append-only audit logs, centralized HTTP error classification (`400/401/403/404/409/413/422/429/502/503/504`), `/api/v1/health/ready`, and restricted Super Admin `/api/v1/admin/diagnostics`.
- **Background Retries**: BullMQ exponential backoff (`attempts: 3`), email job deduplication (`jobId`), and graceful worker shutdown.

---

## Impact

- Reduces manual cross-checking across disconnected case registers, hearing logs, and document folders.
- Makes lengthy PDFs searchable at the page level with verifiable citations.
- Converts hearing audio into timestamped, reviewable draft transcripts.
- Keeps private court files strictly isolated while giving Citizens public-safe case access and plain-language order explanations.

---

## Setup and Installation

### Prerequisites
- Node.js `>= 20` and `npm`
- Python `3.12+`
- Docker Desktop (for local PostgreSQL, Redis, and MinIO)
- API keys for Gemini, Groq, and Qdrant Cloud (see `.env.example`)

### 1. Clone and Configure Environment
```bash
git clone <your-repo-url>
cd CourtAI
cp .env.example .env
```
Fill in your local database, Redis, MinIO, JWT secrets, `GEMINI_API_KEY`, `GROQ_API_KEY`, `QDRANT_URL`, and `QDRANT_API_KEY` in `.env` (never commit `.env`).

### 2. Start Local Infrastructure
```bash
docker compose -f infrastructure/docker/docker-compose.yml up -d
```

### 3. Install Dependencies & Build Shared Types
```bash
npm install
npm run build --workspace=@court-ai/shared-types
```

Set up the Python AI service virtual environment:
```bash
python -m venv services/ai-service/.venv
# Windows PowerShell:
services\ai-service\.venv\Scripts\pip install -r services/ai-service/requirements.txt
```

### 4. Run Database Migrations & Seed Super Admin
```bash
npm run prisma:generate --workspace=@court-ai/api
npm run prisma:migrate:deploy --workspace=@court-ai/api
npm run seed:super-admin --workspace=@court-ai/api
```

### 5. Start All Services (3 Terminals)
```bash
# Terminal 1 — FastAPI AI Service (port 8000)
services\ai-service\.venv\Scripts\python.exe -m uvicorn app.main:app --app-dir services/ai-service --port 8000 --reload

# Terminal 2 — Node.js API + Embedded Workers (port 4000)
npm run dev:api

# Terminal 3 — React Frontend (port 5173)
npm run dev:web
```

*(To run BullMQ workers as a separate process, set `RUN_EMBEDDED_WORKERS=false` and run `npm run dev:worker --workspace=@court-ai/api`.)*

---

## Closing Note

COURT AI is an independent legal-tech software project and is **not affiliated with or operated by any government or official court authority**. All AI-generated transcripts, summaries, and plain-language explanations are assistive drafts that require authorised human review.
