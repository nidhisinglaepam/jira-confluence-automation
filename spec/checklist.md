# Specification Implementation Checklist

**Specification**: [specification.md](./specification.md)

**Assessment date**: 2026-12-29
**Implementation state**: functional local prototype; changes in this review are
not committed.

## Status key

- **Yes** — implemented and supported by tests or direct verification.
- **Partial** — implementation exists, but an acceptance detail is unverified or
  still depends on an operator constraint.
- **N/A** — explicitly out of scope or a governance requirement, not a feature
  to implement.

## Verification performed

- Backend ESLint passed. `npm test`: 22 passed; 2 PostgreSQL tests were skipped
  in that run because `TEST_DATABASE_URL` was unset.
- PostgreSQL integration command passed separately: 2 passed, 0 failed.
- Frontend ESLint and Vite production build passed. Vitest exits successfully
  with `--passWithNoTests`, but reports that no frontend test files exist.
- The Vite UI was loaded against the loopback API and PostgreSQL. The sanitized
  synthetic fixture was imported through the UI; the success/warning state,
  active and closed sprint summaries, issue row, risk filter, and timestamps
  were checked. Selecting the stale-risk category filtered to the expected
  synthetic issue.
- The fresh report endpoint returned HTTP 200 with `application/pdf`; clicking
  the dashboard report button produced its success state.
- Date-only PostgreSQL values were checked end-to-end. A timezone conversion
  defect that shifted dates back one day was fixed and regression-tested.
- Invalid-import handling, atomic replacement/rollback, summary calculations,
  filter intersections, risk boundaries, and PDF content/failure behavior are
  covered by backend tests.

Evidence: [backend tests](../jira-sprint-dashboard/backend/tests),
[frontend source](../jira-sprint-dashboard/frontend/src/App.jsx),
[frontend styles](../jira-sprint-dashboard/frontend/src/styles.css),
[local setup and prototype limits](../jira-sprint-dashboard/README.md), and
[database integration tests](../jira-sprint-dashboard/backend/tests/integration/database.integration.test.js).

## Functional requirements

| Requirement | Implemented? | Verification / disposition |
|---|---|---|
| FR-001 — React 18/Vite, Node.js 24.21/Express, PostgreSQL 15 in Docker | Yes | Runtime manifests, Vite build, API, and local PostgreSQL integration tests verify the required stack. |
| FR-002 — Local, single-operator prototype using sanitized/synthetic data | Partial | Services bind to loopback and UI/docs require sanitized or synthetic CSVs. The app cannot determine whether user-supplied source data was sanitized; this remains an operator responsibility. |
| FR-003 — Manual CSV import; no Jira polling or credentials | Yes | UI upload and API import are exercised; code has no Jira polling or credential flow. |
| FR-004 — Canonical headers, trim/case-insensitive match, no aliases | Yes | Parser and validation tests cover header normalization and unsupported/missing headers. |
| FR-005 — Reject invalid files atomically with useful errors; do not echo CSV | Yes | Tests cover missing/invalid/duplicate data, structured row/column errors, no CSV echo, and prior-data preservation. |
| FR-006 — Atomic replacement; failed import preserves successful dataset | Yes | Transactional persistence and PostgreSQL rollback tests pass. |
| FR-007 — Latest attempt/success metadata and validation result; no raw/history retention | Yes | Import status API persists only the singleton latest attempt/success; UI shows timestamps and validation errors/warnings. Raw bytes are parsed in memory only. |
| FR-008 — 10 MB and 10,000-row limits | Yes | Limits are enforced by the parser/upload route and covered by tests. |
| FR-009 — Optional values unavailable; invalid optionals warn without rejecting rows | Yes | Validation tests and the UI warning state verify unavailable optional data behavior. |
| FR-010 — Select active sprint only when exactly one exists | Yes | Sprint-selection tests cover unique, absent, and multiple active sprint cases. |
| FR-011 — Show up to three valid closed sprints, newest first; explain missing history | Yes | Service selects closed sprints with dates and UI displays history or an unavailable explanation; verified with synthetic data. |
| FR-012 — Executive summary; explicit no/multiple-active state | Partial | Default selects the unique active sprint and unavailable/ambiguous states are explicit. If the user selects a closed sprint, the summary panel still labels itself “CURRENT SPRINT,” which is misleading for that selection. |
| FR-013 — Count issue/sprint records by exact source status | Yes | Summary tests verify exact status grouping. |
| FR-014 — `Done` after trim/case normalization is complete | Yes | `isDoneStatus` and summary tests verify completion normalization. |
| FR-015 — Estimate totals, Done points, missing count, guarded completion percent | Yes | Summary tests cover zero, missing, mixed, and complete estimate cases. |
| FR-016 — Assignee workload and missing-estimate disclosure | Yes | Summary/UI group workload, distinguish unavailable assignee data, and show missing estimate counts. |
| FR-017 — Sprint/assignee/status/type filters and category intersections | Yes | API tests verify intersections; browser check selected a risk category and showed the expected filtered row. |
| FR-018 — Show specified issue details and risk reasons | Yes | Dashboard issue DTO and UI show available fields, risk reasons, and explicit unavailable values. |
| FR-019 — Optional read-only Jira links only with configured URL and valid key | Yes | Link generation requires `VITE_JIRA_BASE_URL` plus a valid key; generated links are ordinary read-only browse URLs, with no Jira API calls. |
| FR-020 — Empty filters show empty state and zero count | Yes | API intersection tests and UI empty-state branch cover zero matches. |
| FR-021 — Risk checks use the successful import timestamp, not live Jira | Yes | Evaluator receives the stored import timestamp; tests verify snapshot thresholds and the UI labels results as snapshot-based. |
| FR-022 — Stale at 72 elapsed hours, comparing timestamps in UTC | Yes | Exact 72-hour threshold and timezone-aware risk tests pass. |
| FR-023 — Overdue only before the UTC import date | Yes | Equality/date-boundary tests pass; PostgreSQL DATE serialization now preserves the calendar day. |
| FR-024 — Blocked only for present, valid `true`; otherwise unavailable | Yes | Optional-field validation and risk tests distinguish true, false, invalid, and absent. |
| FR-025 — Unassigned only when Assignee is present and blank | Yes | Validation and risk tests distinguish blank, nonblank, and absent Assignee. |
| FR-026 — Show risk type, issue key, reason, and source import timestamp | Yes | Risk DTO carries type/key/reason/import timestamp; issue table displays reasons alongside the issue key and snapshot timestamp. |
| FR-027 — Label capacity and scope-change metrics unsupported/unavailable | Yes | UI and PDF explicitly state that capacity comparison and scope-change history are not supported. |
| FR-028 — No risk email, cross-import tracking, or repeat notifications | N/A | Explicitly out of scope; no notification or scheduled-risk workflow exists. |
| FR-029 — Generate/download a selected-sprint PDF on demand | Yes | PDF route returns a PDF and the dashboard provides a selected-sprint download action. |
| FR-030 — Allow PDF only for successful imports at most 24 hours old | Yes | Endpoint tests allow the exact 24-hour boundary and reject older imports; UI displays the withholding reason and timestamp. |
| FR-031 — PDF includes required aggregate metrics and unavailable labels | Yes | PDF content tests verify aggregate sections and unsupported metric labels. |
| FR-032 — No issue-level details/credentials/history; ignore unrelated filters | Yes | Report tests check content exclusion; server report calculations use all rows for the selected sprint. |
| FR-033 — Surface PDF failures without false success/link | Yes | Generator failure tests return explicit errors; UI checks response status and PDF content type before success. |
| FR-034 — No auth/remote hosting; bind to localhost | Yes | Backend, Vite, and PostgreSQL bind to loopback; no auth or remote service is configured. This is a configuration/source check, not an egress audit. |
| FR-035 — Sanitized/synthetic only; no credentials/raw CSV/production data | Partial | UI/docs state the restriction and raw uploads are not persisted; actual sanitization of supplied data remains operator-controlled and cannot be inferred by the prototype. |
| FR-036 — Latest normalized dataset/attempt may persist; clearing DB removes it | Yes | Singleton metadata and latest dataset persist locally. README documents `docker compose down --volumes` to remove the local database volume. |
| FR-037 — Project Manager owns decisions; exceptions need approval | N/A | Governance requirement recorded in the specification; no exception was introduced. |
| FR-038 — Current desktop Chrome/Edge and basic keyboard operation | Partial | Basic keyboard access and integrated-browser rendering were checked. Separate current Chrome and Edge smoke tests remain unperformed. |
| FR-039 — Automated tests use sanitized fixtures and never call production services | Yes | Backend fixtures and PostgreSQL records are synthetic; no production Jira/Confluence clients or service calls are present. |
| FR-040 — Reserve the feature identifier; do not imply/create a branch | Yes | The implementation remains on the existing branch; the identifier is not treated as a branch. |

## User-story acceptance scenarios

| Scenario | Implemented? | Verification / disposition |
|---|---|---|
| US1-A1 — Valid import atomically replaces data and displays current summary | Yes | UI import, success state, active summary, and import timestamp verified with the sanitized fixture. |
| US1-A2 — Missing/invalid/duplicate data rejected; prior dataset preserved | Yes | Parser/import tests cover structured rejection; persistence tests verify rollback and existing data preservation. |
| US1-A3 — Missing optional columns/cells remain unavailable, not zero | Yes | Parser tests and UI warnings cover missing/invalid optionals; nullable values remain distinct from zero/false. |
| US1-A4 — Display latest attempt/success timestamps and freshness | Yes | Import status and dashboard display both timestamps/outcomes and freshness. |
| US1-A5 — Explicit no/multiple active sprint states | Yes | Selection tests and UI/API state branches cover no active and ambiguous active sprints. |
| US2-A1 — KPIs, risks, and issue rows use filter intersections | Yes | Shared query/filtering path and intersection tests; risk-category interaction checked in browser. |
| US2-A2 — Optional read-only Jira issue link | Yes | Link is conditionally generated from configured base URL and validated key; no live Jira call is made. |
| US2-A3 — No-match state and zero count | Yes | API returns zero rows/count; UI renders a clear no-match state. |
| US2-A4 — Summary selection intersects with active filters | Yes | API supports status/risk categories as intersections and tests verify matching records. |
| US3-A1 — Valid Blocked=true produces blocked reason | Yes | Risk tests cover blocked state and reason. |
| US3-A2 — Updated timestamp at least 72 hours old produces stale risk | Yes | Exact threshold is tested. |
| US3-A3 — Due date before UTC import date produces overdue risk | Yes | Before/equal date cases are covered, including PostgreSQL DATE conversion. |
| US3-A4 — Blank Assignee flagged only when column exists | Yes | Absent-column versus blank-value cases are tested. |
| US3-A5 — Risk includes type/key/reason and import timestamp | Yes | Risk results carry all fields and dashboard ties them to latest import time. |
| US4-A1 — Fresh selected sprint produces downloadable PDF | Yes | Browser action reports success; API returns HTTP 200 `application/pdf`. |
| US4-A2 — Stale data withholds PDF and explains why | Yes | Endpoint freshness tests and visible UI message cover stale reports. |
| US4-A3 — PDF has aggregate/unavailable labels and no issue details | Yes | PDF line/content tests verify required aggregates, unsupported labels, and no issue keys. |

## Edge-case coverage

| Edge case | Implemented? | Evidence |
|---|---|---|
| Empty/oversized/malformed CSV, malformed quotes, unsupported encoding | Yes | Parser tests cover empty/bad input, 10 MB/row limits, quoting, and invalid UTF-8. |
| Missing/extra/duplicate/differently named headers | Yes | Header validation tests cover canonical names, case/whitespace, missing, and duplicate headers. |
| Invalid required/optional cells; duplicate key/sprint; same key across sprints | Yes | Validation tests cover required errors, optional warnings, duplicate pairs, and valid same-key/different-sprint rows. |
| Optional column absent versus blank cell | Yes | Validation and risk tests preserve the distinction. |
| No/multiple active sprint, invalid end dates, fewer than three closed sprints | Yes | Sprint selection/history tests cover unavailable/ambiguous states and only valid dated closed sprints. |
| Missing/invalid/zero/mixed story-point estimates | Yes | Summary and validation tests cover availability, zero totals, and incomplete estimates. |
| Exactly 72-hour update threshold; due date equals UTC date | Yes | Risk boundary tests pass; date-only value regression is covered. |
| DB write failure or PDF error must not appear successful | Yes | Import rollback and report-generation failure tests pass; UI success requires a successful PDF response. |
| Dataset becomes stale while risks remain snapshot-based | Yes | Freshness is independent from import-time risk evaluation; snapshot timestamp is shown. |

## Success criteria

| Criterion | Implemented? | Evidence |
|---|---|---|
| SC-001 — Bounded valid import and visible timestamps/outcomes | Yes | Synthetic fixture imported through the UI; attempt/success times and status displayed. |
| SC-002 — Invalid import rejected without replacing prior data | Yes | Validation, API failure, and transactional rollback tests. |
| SC-003 — Optional data unavailable/warned, not fabricated as zero | Yes | Validation and metric tests plus visible import warning. |
| SC-004 — Unique active sprint summary; no/multiple active explicit | Yes | Sprint service tests and dashboard state branches. |
| SC-005 — Metrics, estimates, coverage, filters, and drill-down match rules | Yes | Summary/filter tests and browser check of issue detail and filtered risk result. |
| SC-006 — Risk thresholds and import timestamp are correct/visible | Yes | Risk threshold tests and UI snapshot timestamp. |
| SC-007 — Capacity/scope-change metrics explicitly unsupported | Yes | Explicit dashboard and PDF labels. |
| SC-008 — PDF only for fresh import; stale reason shown | Yes | Endpoint freshness boundary tests and UI stale-state message. |
| SC-009 — PDF contains aggregate content and no issue details | Yes | PDF content tests. |
| SC-010 — No Jira/Confluence calls/writes/email; localhost only | Yes | Source/config inspection confirms local-only listeners and no integrations. This is not a network-egress audit. |
| SC-011 — Invalid import/PDF failures surfaced without false success | Yes | Import/report failure tests; frontend validates HTTP status and PDF response type. |

## Remaining gaps

1. **Automated frontend coverage is missing.** Vitest currently reports no test
   files. The UI behavior was manually exercised, but the explicit component
   test acceptance in T016 and automated integrated workflow in T024 are not
   complete.
2. **Cross-browser verification is incomplete.** The current stable desktop
   Chrome and Edge requirement (FR-038) needs separate smoke tests; only the
   integrated browser was checked.
3. **Sanitization is an operator boundary.** The prototype can enforce local
   storage and avoid persisting raw files, but cannot prove a user-supplied CSV
   contains only sanitized data (FR-002/FR-035).
4. **Sprint-summary heading is static.** Selecting a closed sprint changes the
   summary data but leaves the panel eyebrow as “CURRENT SPRINT.” Use a neutral
   “SPRINT SUMMARY” label or make it conditional on the selected sprint
   (FR-012).

## Nice to have

- Add a small frontend component test suite and an automated browser flow for
  import, filtering, and report download; backend behavior and the manual UI
  flow are currently verified separately.
- Run and record the desktop Chrome and Edge smoke checks.
- Consider adding a user-facing pre-import reminder that data sanitization is
  the operator's responsibility.
