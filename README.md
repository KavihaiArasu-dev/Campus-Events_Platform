# Campus Event Booking & Review Platform

Full-stack MERN monorepo (`apps/api`, `apps/web`, `packages/shared`) with MongoDB 7 replica-set transactions, atomic seat booking, FIFO waitlist promotion, refresh-token rotation with reuse detection, optimistic concurrency, and exact review rating aggregation.

## Quick Start (Docker)

```bash
docker compose up --build
```

- **Web:** http://localhost:5173
- **API:** http://localhost:4000
- **Health:** http://localhost:4000/healthz
- **Readiness:** http://localhost:4000/readyz

MongoDB starts as a self-initialising single-node replica set (`rs0`), and the API container seeds the database automatically on startup.

## Seed Credentials

Default password for all seeded users: `Password123!`

| Role | Email |
|---|---|
| Admin | `admin@campus.edu` |
| Organizer | `organizer1@campus.edu`, `organizer2@campus.edu` |
| Attendee | `attendee1@campus.edu` .. `attendee10@campus.edu` |

## Local Development

```bash
npm install
npm run typecheck
npm run lint
npm run build
npm test
```

Copy `.env.example` to `apps/api/.env` before running the API locally.

## API Surface (`/api/v1`)

- **Auth:** `POST /auth/register`, `POST /auth/login`, `POST /auth/refresh`, `POST /auth/logout`, `GET /auth/me`
- **Events:** `GET /events`, `GET /events/:id`, `POST /events`, `PATCH /events/:id` (`If-Match` / `version` → `412`), `POST /events/:id/publish`, `POST /events/:id/cancel`, `DELETE /events/:id`, `GET /events/:id/attendees`
- **Bookings:** `POST /bookings` (supports `Idempotency-Key`), `GET /bookings/me`, `DELETE /bookings/:id`
- **Reviews:** `GET /events/:id/reviews`, `POST /events/:id/reviews`, `PATCH /reviews/:id`, `DELETE /reviews/:id`
- **Admin:** `PATCH /admin/users/:id/role`, `GET /analytics/events`
- **Ops:** `GET /healthz`, `GET /readyz`

## Test Scenarios Covered

| ID | Scenario | Test File |
|---|---|---|
| T1 | 50 users book capacity 10 at once → 10 confirmed, 40 waitlisted in order | `apps/api/tests/integration/bookings.test.ts` |
| T2 | Confirmed user cancels with waitlist → head promoted | `apps/api/tests/integration/bookings.test.ts` |
| T3 | Used refresh token replayed → 401, whole family revoked | `apps/api/tests/integration/auth.test.ts` |
| T4 | Same `Idempotency-Key` replayed, then different body → 422 | `apps/api/tests/integration/bookings.test.ts` |
| T5 | Organizer A edits B's event → 403 | `apps/api/tests/integration/events.test.ts` |
| T6 | Stale event version update → 412 | `apps/api/tests/integration/events.test.ts` |
| T7 | Review by non-attendee, unfinished event, duplicate | `apps/api/tests/integration/reviews.test.ts` |
| T8 | Parallel review create, edit, delete → exact aggregates | `apps/api/tests/integration/reviews.test.ts` |
| T9 | Register with `role: admin`; login with `{"$ne": null}` | `apps/api/tests/integration/auth.test.ts`, `tests/unit/policies.test.ts` |
