# QA Audit — Test Cases Inventory (`docs/qa-audit/TEST_CASES.md`)

| Test ID | Module | Scenario | Expected Result | Actual Result | Status |
|---|---|---|---|---|---|
| AUTH-001..005 (T9) | Auth | Register valid, duplicate, invalid, client `role: admin` | Valid `201 attendee`, dup `409`, invalid `400`, client role ignored | Verified in `auth.test.ts` | **PASS** |
| AUTH-006..009 (T9) | Auth | Login valid, wrong pass, invalid email, NoSQL `{"$ne": null}` | Valid `200` + HttpOnly cookie, wrong `401`, NoSQL `400` | Verified in `auth.test.ts` | **PASS** |
| AUTH-010..015 (T3) | Auth | Missing/expired token, refresh rotation, replay family revoke, logout | `401`, family revoked on replay, logout revokes | Verified in `auth.test.ts` | **PASS** |
| AUTH-018..020 | Auth | Passwords hashed, refresh token SHA-256 hashed, HttpOnly cookie | No plaintext stored or returned | Verified in `auth.test.ts` | **PASS** |
| RBAC-007 (T5) | RBAC | Organizer A edits B's event | `403 FORBIDDEN` | Verified in `events.test.ts` | **PASS** |
| RBAC-011..014 | RBAC | Admin role change, non-admin denied, unauth `401` | `200` / `403` / `401` | Verified in `reviews.test.ts` & `auth.test.ts` | **PASS** |
| EVT-001..020 (T6) | Events | Create, publish, invalid transition `409`, stale version `412`, cancel tx | All invariants hold | Verified in `events.test.ts` | **PASS** |
| BOOK-001..015 (T1, T4) | Bookings | 50 concurrent bookings cap 10, duplicate index, `Idempotency-Key` replay & `422` | 10 confirmed, 40 waitlisted 1..40, replay identical, new body `422` | Verified in `bookings.test.ts` | **PASS** |
| CAN-001..015 (T2) | Cancellation | `>= 24h` allowed, `23h` `409 CANCELLATION_WINDOW_CLOSED`, FIFO head promoted | Exact 24h rule & head promoted | Verified in `bookings.test.ts` | **PASS** |
| REV-001..016 (T7, T8) | Reviews | Non-attendee `403`, unfinished `409`, dup `409`, parallel aggregates exact | Matches full recomputation | Verified in `reviews.test.ts` | **PASS** |
| FE-001 | Frontend | Single-flight `401` refresh automated RTL test | 1 refresh call, waiting requests retried | Logic implemented; no automated test file | **NOT RUN** |
| ADM-001 | Admin | `/admin/*` create/list endpoints automated integration test | Covered by tests | Removed per user request | **NOT RUN** |
