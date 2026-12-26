# Requirement Traceability Matrix (`docs/qa-audit/REQUIREMENT_TRACEABILITY_MATRIX.md`)

| Req ID | Specification | Implementation | Test Case | Status |
|---|---|---|---|---|
| R-01 | npm workspaces (`api`, `web`, `shared`) | Root `package.json` | Build / Typecheck | **PASS** |
| R-02 | MongoDB 7 replica set (`rs0`) + transactions | `docker-compose.yml`, `connection.ts` | `database.test.ts` | **PASS** |
| R-03 | JWT 15m + 7d HttpOnly rotating refresh cookie w/ reuse detection | `auth.service.ts`, `auth.controller.ts` | **T3** (`auth.test.ts`) | **PASS** |
| R-04 | Public registration always assigns `attendee`; NoSQL login rejected | `auth.validation.ts`, `auth.service.ts` | **T9** (`auth.test.ts`) | **PASS** |
| R-05 | Optimistic concurrency (`If-Match` / `version` → `412`) | `event.service.ts` | **T6** (`events.test.ts`) | **PASS** |
| R-06 | Ownership policy (`403` cross-organizer) | `event.policy.ts` | **T5** (`events.test.ts`) | **PASS** |
| R-07 | Atomic booking + FIFO waitlist (no overbooking) | `booking.service.ts` | **T1** (`bookings.test.ts`) | **PASS** |
| R-08 | Waitlist head promotion on cancel | `booking.service.ts` | **T2** (`bookings.test.ts`) | **PASS** |
| R-09 | 24-hour cancellation deadline (`409 CANCELLATION_WINDOW_CLOSED`) | `booking.service.ts`, `cancellation.ts` | `bookings.test.ts` | **PASS** |
| R-10 | `Idempotency-Key` replay & `422` body mismatch | `booking.service.ts`, `idempotency.model.ts` | **T4** (`bookings.test.ts`) | **PASS** |
| R-11 | Reviews exact aggregates under concurrency | `review.service.ts` | **T7, T8** (`reviews.test.ts`) | **PASS** |
| R-12 | Admin analytics MongoDB aggregation pipeline | `analytics.service.ts` | `reviews.test.ts` | **PASS** |
| R-13 | OpenAPI 3 at `/docs` | `src/docs/openapi.ts`, `app.ts` | Mounted & verified | **PASS** |
| R-14 | Backend line coverage ≥ 70% enforced in CI | `vitest.config.mts`, `ci.yml` | `vitest run --coverage` | **FAIL (`66.22%`)** |
| R-15 | Frontend single-flight refresh automated test | `apps/web/src/services/api.ts` | — | **NOT VERIFIED** |
| R-16 | Non-root Docker Compose (`4000`, `5173`) w/ SPA fallback | `Dockerfile`s, `nginx.conf` | `docker compose ps` | **PASS** |
