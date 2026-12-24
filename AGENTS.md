# AGENTS.md: Campus Event Booking & Review Platform

## 0. Current task
Read `PROJECT_ROADMAP.md` completely, inspect the project, then do **Phase 1 only**.
Stop after the Phase 1 report and wait for my approval.

**Precedence:** assessment PDF > this file > `PROJECT_ROADMAP.md`.
Deadline: **27 Dec 2026, before 5:30 PM**. Correct backend rules matter more than UI polish.

## 1. Safety rules
- Do not overwrite, regenerate or delete existing files. Inspect first. If an existing file must change for the current phase, make the smallest edit and show the diff.
- Never `git push --force`, `git reset --hard`, or create nested Git repositories.
- Do not rerun a scaffolder over an existing app.
- Never commit `.env`, secrets or `node_modules`.
- Do not blindly approve npm install scripts. List each package and why it is needed.
- Never claim something works unless you ran it. Paste the command and its real result.
- Never skip, delete or weaken a failing test.
- Commit in small, meaningful steps. A single squashed commit loses marks.

## 2. Step 1: inspect before editing
Run and report:
```
git rev-parse --show-toplevel
git branch --show-current
git status
git remote -v
git log --oneline --graph --decorate -10
node -v && npm -v
```
Then inspect the tree, root `package.json`, lockfile, `apps/api`, `apps/web`, `packages/shared`, `.github/workflows` and `infrastructure`.
Inspect the untracked root file `erskavihDesktopProjectprojectscampus-events-platform` if present. Show its contents and ask before deleting it.

Output a table: **Requirement | Done / Partial / Missing | Evidence (file or command)**.

## 3. Stack and architecture
- npm workspaces: `apps/api`, `apps/web`, `packages/shared`.
- API: Node 20+, Express, TypeScript strict, MongoDB 7 replica set, Mongoose, Zod.
- Web: React 18+, TypeScript, Vite, React Router, TanStack Query.
- Tests: Vitest, Supertest, React Testing Library, real replica set (no database mocks).
- API modules: auth, users, events, bookings, reviews, analytics, ops.
- Layers: route > validation > controller > service > model.
- Role and ownership checks live in one central policy layer.
- Organizer and admin features may be API-only.

## 4. Corrections to the roadmap (follow the PDF)
- Booking is `POST /bookings`, not `POST /events/:id/bookings`.
- Error body is exactly `{ "error": { "code", "message", "details", "requestId" } }`.
- Event updates need optimistic concurrency (`If-Match` or `version`); stale gives **412**.
- Pagination is opaque **cursor** based for events and reviews.
- Admins can delete any review and change user roles. Organizers manage only their own events.
- Analytics, `/healthz`, `/readyz`, `category`, `averageRating` and `reviewCount` are required.

## 5. Business rules
**Roles:** admin, organizer, attendee. Registration always creates an attendee.

**Events**
- Fields: title, description, category, venue, startsAt, endsAt, capacity, status, organizer, version.
- Status: draft > published > completed, or cancelled. Invalid transition: **409**.
- Attendees see and book only published events.
- Organizer edits only own events, never after `startsAt`.
- Capacity cannot drop below confirmed bookings.
- Cancelling an event cancels all bookings and waitlist entries in one transaction.

**Bookings**
- At most one active (confirmed or waitlisted) booking per attendee per event, enforced by a partial unique index.
- Never overbook. No read-then-insert capacity checks. Use an atomic conditional update inside a transaction.
- Full event: join a FIFO waitlist and say so in the response. Order by a per-event sequence number, not timestamps alone.
- Cancelling a confirmed booking promotes the waitlist head in the same transaction.
- Cancellation allowed up to 24 h before `startsAt`; later: **409**.
- `Idempotency-Key` on `POST /bookings`: same key and body within 24 h returns the original status and response; same key with a different body: **422**. Must also be safe for simultaneous replays.

**Reviews**
- Only an attendee with a confirmed booking on a completed event; one per event.
- Rating integer 1-5; comment up to 2,000 characters.
- Author can edit or delete; admin can delete any.
- `averageRating` and `reviewCount` stay exact under create, update, delete and concurrency.

## 6. Security
- Access token 15 min. Refresh token 7 days in an httpOnly, Secure, SameSite cookie.
- Store only a hash of refresh tokens. Rotate on every use. Reuse revokes the whole family. Logout revokes server-side.
- Never put refresh tokens in localStorage or sessionStorage.
- bcrypt or argon2. Never log passwords or tokens.
- Helmet, CORS allowlist, body size limit, NoSQL operator injection protection, no mass assignment.
- Rate limit login and refresh (e.g. 5/min per IP and email): **429** with `Retry-After`.
- Validate body, params and query. Never leak stack traces or Mongo internals.
- Validate env config at startup and refuse to start if invalid.
- Structured JSON logs with a request ID on every line.

## 7. API surface
- Auth: `POST /auth/register|login|refresh|logout`, `GET /auth/me`
- Events: `GET /events`, `GET /events/:id`, `POST /events`, `PATCH /events/:id`, `POST /events/:id/publish`, `POST /events/:id/cancel`, `DELETE /events/:id`, `GET /events/:id/attendees`
- Bookings: `POST /bookings`, `GET /bookings/me`, `DELETE /bookings/:id`
- Reviews: `GET|POST /events/:id/reviews`, `PATCH|DELETE /reviews/:id`
- Admin: `PATCH /admin/users/:id/role`, `GET /analytics/events`
- Ops: `GET /healthz`, `GET /readyz`
- OpenAPI 3 at `/docs`.

Event list: filters for category, date range, status, minimum rating; full-text search on title and description; sort by date, rating, popularity. Justify indexes in README and include `explain()` showing an index scan.

Analytics (admin only): one aggregation pipeline giving, per category per month, event count, confirmed bookings, fill rate % and average rating.

## 8. Frontend
- Pages: register/login, event list (search, category filter, load more), event detail (book, join waitlist, waitlisted #n, confirmed, cancel, reviews), My Bookings.
- On 401, one shared refresh call; other requests wait, then retry. Failed refresh logs out.
- Optimistic review submit and edit with rollback and a visible error.
- Protected routes, clear 409 and 429 messages, labelled controls, phone-width layout.

## 9. Required tests
| ID | Scenario | Expected |
|---|---|---|
| T1 | 50 users book capacity 10 at once | 10 confirmed, 40 waitlisted in arrival order, no duplicates |
| T2 | Confirmed user cancels with a waitlist | Head promoted, capacity never exceeded |
| T3 | Used refresh token replayed | 401, whole family revoked |
| T4 | Same key replayed, then new body | Same response and one booking, then 422 |
| T5 | Organizer A edits B's event | 403 |
| T6 | Stale version update | 412, nothing written |
| T7 | Review by non-attendee, unfinished event, duplicate | Each rejected with correct status |
| T8 | Parallel review create, edit, delete | Aggregates equal full recomputation |
| T9 | Register with `role: admin`; login password `{"$ne": null}` | Attendee created; login rejected |

Backend line coverage at least 70%, enforced in CI. One frontend test proving single-flight refresh.

## 10. Delivery
- `docker compose up --build` starts API, web and a self-initialising single-node replica set, and seeds data, with no other manual step.
- Non-root containers; no secrets in images.
- Ports: web 5173, API 4000. Root `npm test` runs backend and frontend tests with coverage.
- CI on every push: lint, type-check, tests, coverage gate.
- Seed: 1 admin, 2 organizers, 10 attendees, about 10 events across statuses and categories, one full with a waitlist, one completed with reviews. List credentials in README.
- README, DESIGN.md (**max 1 page**: data model, overbooking prevention, rating consistency, token reuse flow, 100x load, cuts and next steps), `.env.example`, CI run link or screenshot, AI-assistant use note.
- Bonus only after all required items: reconcile script, graceful shutdown, Playwright test, dashboards.

## 11. Phases
1. Foundation
2. Database, models, indexes
3. Auth and authorization
4. Events
5. Bookings and waitlist
6. Reviews, ratings, analytics
7. Frontend
8. Tests, security, quality
9. Docker, CI, docs, submission

Write tests with each feature from Phase 2 onward; do not leave them to Phase 8.

## 12. Phase 1: Foundation
State the files you expect to create or change, then:
- [ ] Workspaces configured and installing cleanly; `EALLOWSCRIPTS` resolved safely.
- [ ] Strict TypeScript in API and web; shared package exports working.
- [ ] Root scripts: `dev`, `build`, `lint`, `typecheck`, `test`.
- [ ] Express entry point with `GET /healthz`; React entry point.
- [ ] `.gitignore` and `.env.example` (placeholders only).

**Verify (all must pass):** `npm install`, `npm run typecheck`, `npm run lint`, `npm run build`, `npm test`, API returns 200 on `/healthz`, web page loads in a browser, `git status` shows no unwanted files.

Stop any dev servers you started.

## 13. End-of-phase report
1. Requirement status table
2. Files created or changed
3. Commands run and actual results
4. Failures and blockers
5. Decisions made and why
6. Remaining tasks

Then **stop**. Do not start Phase 2 until I approve. If any check fails, Phase 1 is not complete.
