# Court Admin & License API (`Prompt 2`)

All `/api/v1/court-admin/*` routes require:
- Valid Bearer access JWT (`Authorization: Bearer <token>`)
- Active user + active `COURT_ADMIN` role + active bound `court`
- Strict tenant derivation from `req.auth.courtId` (any client-supplied `courtId` in query or body is rejected with `403 FORBIDDEN`)

---

## Endpoints

### 1. `GET /api/v1/court-admin/dashboard`
Returns court metadata, live counts (`totalJudges`, `activeJudges`, `totalStaff`, `activeStaff`, `activeUsers`, `inactiveUsers`, `pendingLicenses`, `expiredLicenses`), and the 10 most recent court-scoped audit log entries.

### 2. `GET /api/v1/court-admin/licenses`
Paginated ledger of licenses issued for the authenticated Court Admin's court.
- Query params: `page`, `pageSize`, `role` (`JUDGE` | `COURT_STAFF`), `status` (`pending` | `accepted` | `expired` | `revoked`), `search` (recipient email).

### 3. `POST /api/v1/court-admin/licenses`
Issues a one-time 16-character license key (`XXXX-XXXX-XXXX-XXXX`, unambiguous uppercase alphanumeric) bound to `(courtId, intendedEmail, role)`.
- Body: `{ role: 'JUDGE' | 'COURT_STAFF', intendedEmail: string, expiresInHours?: number (1..336, default 72) }`
- Returns `201`: `{ license, oneTimeKey, registerUrl }`.
- Security: Only the SHA-256 hash of the normalized key (`uppercase`, hyphens/whitespace stripped) is stored in `licenses.key_hash`. Returns `409 CONFLICT` if an active pending license already exists for `(courtId, email, role)` or if a user with that email already exists.

### 4. `POST /api/v1/court-admin/licenses/:id/revoke`
Revokes a pending license belonging to the Court Admin's court (`404` if not found or belongs to another court; `409` if already used/revoked/expired).

### 5. `GET /api/v1/court-admin/users`
Paginated list of `JUDGE` and `COURT_STAFF` users belonging to the Court Admin's court.
- Query params: `page`, `pageSize`, `role` (`JUDGE` | `COURT_STAFF`), `status` (`active` | `inactive`), `search` (name/email).

### 6. `POST /api/v1/court-admin/users/:id/activate` & `POST /api/v1/court-admin/users/:id/deactivate`
Activates or deactivates a `JUDGE` or `COURT_STAFF` account within the Court Admin's court.
- Self-modification and modification of `COURT_ADMIN` / `SUPER_ADMIN` accounts are rejected with `403 FORBIDDEN`.
- Cross-court user IDs return `404 NOT_FOUND`.
- Deactivation immediately revokes all active `refresh_tokens` for the user in the same transaction and records `COURT_USER_DEACTIVATED` in `audit_logs`.

### 7. `GET /api/v1/court-admin/audit-logs`
Paginated, read-only append-only audit log scoped strictly to `court_id = req.auth.courtId`.
- Query params: `page`, `pageSize`, `action`, `targetType`, `fromDate`, `toDate`.

---

## Public License Redemption

### `POST /api/v1/auth/register/license`
Public endpoint for Judges and Court Staff to redeem a one-time license key.
- Body: `{ name, email, password, licenseKey }`
- Normalizes `licenseKey`, computes SHA-256 hash, and executes an atomic conditional `UPDATE "licenses" SET "used_at" = NOW() ... WHERE "used_at" IS NULL AND "revoked_at" IS NULL AND "expires_at" > NOW() AND LOWER("intended_email") = ... AND c."status" = 'active' RETURNING ...`.
- Creates the `User`, `UserCourtRole` (`JUDGE` or `COURT_STAFF`), updates `licenses.redeemed_by_user_id`, records `LICENSE_REDEEMED` audit entry, and issues an access + refresh cookie session.
