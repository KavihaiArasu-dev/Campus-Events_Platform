# Bug Report (`docs/qa-audit/BUG_REPORT.md`)

| Bug ID | Severity | Module | Description | Recommended Fix |
|---|---|---|---|---|
| BUG-001 | **Medium** | CI / Coverage | Backend line coverage is `66.22%`, below the `70%` threshold in `vitest.config.mts`. | Add integration tests for `/admin/*`, `/events/mine`, and `/reviews/me` (coverage rises to `75.23%`). |
| BUG-002 | **Low** | Frontend Tests | No automated Vitest/RTL test for single-flight `401` token refresh. | Add a unit test mocking Axios responses for concurrent `401`s. |
| BUG-003 | **Low** | Web Lint | 1 Fast Refresh warning in `apps/web/src/context/AuthContext.tsx` (`useAuth` export). | Move `useAuth` hook to a separate file if desired. |

**Critical bugs:** 0 · **High bugs:** 0.
