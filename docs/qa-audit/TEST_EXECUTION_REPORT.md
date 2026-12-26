# Test Execution Report (`docs/qa-audit/TEST_EXECUTION_REPORT.md`)

**Date:** 2026-12-26  
**Environment:** Windows PowerShell · Node.js v24.19.0 · Vitest v5.1.2 · `MongoMemoryReplSet` (single-node replica set)

| Command | Exit Code | Result |
|---|---|---|
| `npm run typecheck` | `0` | `api`, `web`, `shared` passed |
| `npm run lint` (`oxlint`) | `0` | `api`: 0 errors, 0 warnings · `shared`: 0 errors, 0 warnings · `web`: 0 errors, 1 warning (`useAuth`) |
| `npm run build` | `0` | `shared`, `api`, `web` (`449.32 kB` JS / `11.07 kB` CSS) built in `984ms` |
| `npm test` | `0` | **7 passed (7) files, 27 passed (27) tests** (`12.55s`) |
| `vitest run --coverage` (latest measured) | `1` | **Lines: `66.22%`** (below `70%` CI gate) |
