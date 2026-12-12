# Prompt 1 API Reference — Auth & Super Admin (`SA-01` to `SA-04`)

Base URL: `/api/v1`

All responses use `{ "data": ... }` (with optional `"meta"` for paginated lists) and errors use:
`{ "error": { "code": "...", "message": "...", "details": [...], "correlationId": "..." } }`.

## Authentication

- `POST /auth/login` — Email + password login. Sets `HttpOnly` refresh cookie `courtai_refresh` and returns `{ accessToken, user }`.
- `POST /auth/refresh` — Rotates `courtai_refresh` cookie and issues a fresh access token. Detects token reuse and revokes token family.
- `POST /auth/logout` — Revokes current refresh token and clears cookie.
- `GET /auth/me` — Returns authenticated user context (`Bearer` JWT).
- `POST /auth/invitations/accept` — Public single-use Court Admin invitation acceptance (`{ token, name, email, password }`).

## Super Admin (`SUPER_ADMIN` role required)

- `GET /admin/dashboard` (`SA-01`) — Platform court/admin/invitation counts, recent courts, recent audit events.
- `GET /admin/courts` (`SA-02`) — Paginated/searchable court list (`?page=1&pageSize=20&search=&status=`).
- `POST /admin/courts` (`SA-02`) — Create court (`{ name, code, location, description? }`).
- `PATCH /admin/courts/:id` (`SA-02`) — Update permitted court metadata.
- `POST /admin/courts/:id/deactivate` (`SA-02`) — Soft-deactivate court and revoke active refresh sessions for court users.
- `GET /admin/invitations` (`SA-03`) — Paginated Court Admin invitations.
- `POST /admin/invitations` (`SA-03`) — Issue expiring single-use invitation (`{ courtId, email, expiresInHours? }`). Returns `oneTimeToken` & `inviteUrl` once.
- `POST /admin/invitations/:id/revoke` (`SA-03`) — Revoke pending invitation.
- `GET /admin/audit-logs` (`SA-04`) — Paginated read-only platform audit log (`?action=&targetType=&actorId=&courtId=&fromDate=&toDate=`).
