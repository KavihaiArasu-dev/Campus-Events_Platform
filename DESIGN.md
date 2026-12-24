# Design Overview (Campus Event Booking & Review Platform)

## 1. Data Model
Six MongoDB collections on a replica set (`rs0`):
- **users:** unique `email`, bcrypt `passwordHash` (`select: false`), `role` (`admin` | `organizer` | `attendee`).
- **events:** `organizer`, `status` (`draft` → `published` → `completed` / `cancelled`), `capacity`, `confirmedCount`, `waitlistSeq`, `averageRating`, `reviewCount`, `version`. Indexed on `organizer`, `{status, startsAt}`, `{category, startsAt}`, and text `{title, description}`.
- **bookings:** partial unique index `{event, attendee}` where `status ∈ {confirmed, waitlisted}` prevents duplicate active bookings while allowing re-booking after cancellation.
- **reviews:** unique `{event, author}`, integer `rating` 1–5, `comment` ≤ 2000 chars.
- **refreshTokens:** `familyId`, unique SHA-256 `tokenHash`, TTL `expiresAt`.
- **idempotencyKeys:** unique `{user, key}`, `requestHash`, stored response, 24h TTL `expiresAt`.

## 2. Overbooking Prevention & FIFO Waitlist
Bookings execute inside a MongoDB transaction using an **atomic conditional update**:
`findOneAndUpdate({ _id, status: 'published', $expr: { $lt: ['$confirmedCount', '$capacity'] } }, { $inc: { confirmedCount: 1 } })`.
No read-then-insert check is used. If the update returns `null`, the event is full and the transaction atomically increments `waitlistSeq` to assign a strict per-event FIFO position. On confirmed cancellation, the lowest `waitlistSequence` entry is promoted inside the same transaction so `confirmedCount` never exceeds `capacity`.

## 3. Rating Consistency
Every review create, edit, or delete runs inside a transaction and recomputes `{ averageRating, reviewCount }` directly via an aggregation pipeline over `reviews` for that event. Concurrent mutations remain consistent without drift.

## 4. Token Reuse Detection
Access JWTs expire in 15 min. Refresh tokens (7 days) are stored only as SHA-256 hashes in HttpOnly cookies scoped to `/api/v1/auth`. Every refresh rotates the token and marks the previous one `revokedAt`. Presenting a revoked token triggers family-wide revocation (`updateMany({ familyId })`) and returns `401 REFRESH_TOKEN_REUSED`.

## 5. Scaling to 100x Load
- Add read replicas for `GET /events` and analytics aggregations.
- Shard `bookings` and `events` by `eventId` / `category` if write throughput exceeds a single primary.
- Move rate limiting and idempotency fast-path caching to Redis.
- Add background jobs for event completion transitions and waitlist notifications.

## 6. Cuts & Next Steps
- Organizer/admin UI is API-only; attendee flows are built in React.
- Next steps: OpenAPI 3 `/docs`, ESLint/oxlint rules for `apps/api`, Playwright end-to-end test, and a reconciliation script for `confirmedCount` / `averageRating`.
