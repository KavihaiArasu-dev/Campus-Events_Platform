# Performance Report (`docs/qa-audit/PERFORMANCE_REPORT.md`)

- **Frontend bundle (`vite build`):** `index.html` `0.72 kB`, CSS `11.07 kB` (gzip `2.73 kB`), JS `449.32 kB` (gzip `131.04 kB`), built in `984ms`.
- **Concurrency test (T1):** 50 simultaneous `POST /api/v1/bookings` requests for capacity 10 completed in `3,017ms` on `MongoMemoryReplSet` with 0 overbookings.
- **Database indexes:** `users.email` (unique), `events.{organizer, status+startsAt, category+startsAt, text}`, `bookings.{event+attendee}` (partial unique active), `reviews.{event+author}` (unique), `refreshTokens.{familyId, tokenHash, expiresAt TTL}`, `idempotencyKeys.{user+key, expiresAt TTL}`.
- **Limitations:** `k6` / `Artillery` and `Lighthouse` are not installed locally, so external load/CWV metrics were not measured.
