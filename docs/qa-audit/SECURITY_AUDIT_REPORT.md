# Security Audit Report (`docs/qa-audit/SECURITY_AUDIT_REPORT.md`)

- **Password hashing:** `bcryptjs` with `select: false` and `toJSON` stripping — **PASS**.
- **Privilege escalation:** Public `/auth/register` ignores client `role` and always assigns `attendee` (**T9**) — **PASS**.
- **NoSQL injection:** Strict Zod string validation rejects `{"$ne": null}` login payloads — **PASS**.
- **Refresh-token rotation & reuse:** SHA-256 hash stored; HttpOnly cookie scoped to `/api/v1/auth`; replay revokes whole token family (**T3**) — **PASS**.
- **Security headers, CORS, Rate Limiting:** `helmet()`, explicit `cors` allowlist with credentials, `rateLimit` on `/login` and `/refresh` — **PASS**.
- **RBAC & ownership:** `authenticate`, `requireRole(...)`, `assertCanManageEvent`, self-role-change `409` — **PASS**.
- **Containers:** Non-root `appuser` (API) and `nginxinc/nginx-unprivileged` (web) — **PASS**.
- **Critical / High vulnerabilities found:** **0**.
