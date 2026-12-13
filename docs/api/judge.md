# COURT AI — Judge Module API & AI Service Documentation (Prompt 4)

All Judge endpoints mount under `/api/v1/judge` and require:
- Valid JWT Bearer access token (`requireAuth`)
- Role `JUDGE` (`requireRole('JUDGE')`)
- Active court membership (`requireJudgeCourtScope` — client `courtId` / `judgeId` overrides rejected with `403`)
- Case-level authorization (`cases.assignedJudgeId === user.id` OR active unrevoked `CaseAccessGrant`)

## Endpoints

| Method & Path | Purpose |
| :--- | :--- |
| `GET /api/v1/judge/dashboard` | Court summary, assigned case count, today/upcoming hearings, pending draft transcripts & summaries |
| `GET /api/v1/judge/cases` | Paginated, filterable list of assigned/granted cases |
| `GET /api/v1/judge/cases/:id` | Case detail, timeline, hearings, and documents |
| `GET /api/v1/judge/documents/:id/download` | Authorised private PDF download + `JUDGE_DOCUMENT_DOWNLOADED` audit entry |
| `POST /api/v1/judge/cases/:id/ai/qa` | Cited RAG Q&A via FastAPI + Qdrant + Gemini with PostgreSQL citation re-verification |
| `POST /api/v1/judge/cases/:id/ai/compare` | Bounded LangGraph multi-document comparison (`2..5` ready docs, `max_steps=6`) |
| `GET /api/v1/judge/hearings` | Paginated Judge hearings (`scope=all|today|upcoming|past`) |
| `GET /api/v1/judge/hearings/:id` | Hearing detail, linked transcript status, and AI draft summaries |
| `POST /api/v1/judge/hearings/:id/audio` | Multipart audio upload (`.mp3,.wav,.m4a,.ogg,.webm`, magic-byte validated) → private storage + BullMQ `audio-transcription` |
| `GET /api/v1/judge/hearings/:id/audio-stream` | Authorised private audio stream |
| `GET /api/v1/judge/transcripts/:id` | Transcript + ordered timestamped `segments` (`originalText` preserved) |
| `POST /api/v1/judge/transcripts/:id/retry` | Retry failed transcription job |
| `PATCH /api/v1/judge/transcripts/:id/segments/:segId` | Edit segment text/speaker label (`AUDIT: TRANSCRIPT_SEGMENT_EDITED`) |
| `POST /api/v1/judge/transcripts/:id/review` | Transition transcript `reviewStatus` (`reviewed` / `approved`) + `CaseEvent` + `AuditLog` |
| `POST /api/v1/judge/transcripts/:id/summary` | Generate segment-cited AI draft summary via Gemini |
| `PATCH /api/v1/judge/summaries/:id/review` | Approve/reject/edit AI draft summary + `AuditLog` |

## Python AI Service (`services/ai-service`)

- **Port:** `8000` (internal-only, authenticated via `X-Internal-Service-Token`)
- **PDF Ingestion:** `PyMuPDF` (`fitz`) + `pytesseract` fallback for scanned pages + overlapping page chunking + `Gemini` embeddings + `Qdrant Cloud` upsert (`court_ai_chunks`).
- **Audio Transcription:** `Groq` Whisper Large v3 Turbo (`whisper-large-v3-turbo`, `verbose_json` segment timestamps).
- **RAG & Comparison:** `LangChain` + `Gemini` (`gemini-2.5-flash`) + `LangGraph` bounded comparison.
