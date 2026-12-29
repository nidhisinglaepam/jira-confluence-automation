# Implementation Tasks: Jira Sprint Dashboard

**Feature**: `001-jira-sprint-dashboard` (reserved identifier; branch not created)  
**Plan**: [plan.md](./plan.md)  
**Specification**: [specification.md](./specification.md)

## Execution Notes

- Complete milestones in phase order. Within a phase, prioritize low-risk, high-gain tasks when their dependencies are satisfied; dependencies override the displayed order. Tasks marked `[P]` may proceed independently once their listed dependencies are satisfied.
- Every task's acceptance criteria are required for completion.
- Use only synthetic or sanitized fixtures. Do not introduce Jira/Confluence API access, credentials, email, scheduling, authentication, or remote hosting.
- `jira-sprint-dashboard/worker/` remains unused for this prototype.
- The feature implementation is in place through T023. T016 remains open for its component tests, and T024 remains open for automated integrated acceptance coverage; T027 stays open until those quality gates are complete.

## Phase 0 — Research and decision record

**Milestone M0: Local implementation choices confirmed**

- [x] **T002** Create canonical synthetic CSV fixtures. `[P]`
  - **Files**: `jira-sprint-dashboard/tests/fixtures/`
  - **Acceptance criteria**:
    - Include valid current and closed sprint records that exercise every required and optional canonical column.
    - Include separate fixtures for a missing required header, invalid required row, duplicate Issue Key/Sprint pair, and missing optional fields.
    - Fixtures contain no real Jira keys, names, credentials, or customer data.

- [x] **T001** Research and record CSV, PDF, and PostgreSQL libraries. `[P]`
  - **Files**: `jira-sprint-dashboard/README.md`
  - **Acceptance criteria**:
    - Select a maintained CSV parser, PDF generator, PostgreSQL driver, and migration approach compatible with Node.js 24.21.0.
    - Record the selected dependencies, compatibility rationale, and local-only scope in the README.
    - No email, Jira/Confluence API, scheduler, SSO, or remote-hosting dependency is added.

## Phase 1 — Application and database foundation

**Milestone M1: Local app and PostgreSQL start cleanly**

- [x] **T003** Add backend and frontend package manifests and scripts.
  - **Depends on**: T001
  - **Files**: `jira-sprint-dashboard/backend/package.json`, `jira-sprint-dashboard/frontend/package.json`
  - **Acceptance criteria**:
    - Backend and frontend declare the required runtime/framework versions and selected Phase 0 dependencies.
    - Each project has documented development, test, build, and lint scripts.
    - The selected linter is configured for the codebase and its script is exercised in the final quality gate.
    - Backend and frontend lockfiles are generated and committed to make installs reproducible.
    - The backend binds to loopback by default; no secret values are committed.

- [x] **T004** Configure local PostgreSQL 15 in Docker Compose. `[P]`
  - **Depends on**: T001
  - **Files**: `jira-sprint-dashboard/docker-compose.yml`, `jira-sprint-dashboard/.env.example`
  - **Acceptance criteria**:
    - Compose starts PostgreSQL 15 only, with a health check and local-only port binding.
    - Connection settings are read from environment variables; the example file contains placeholders only.
    - No app, worker, or production service is exposed by the compose configuration.

- [x] **T006** Set up the Vite frontend and local API proxy. `[P]`
  - **Depends on**: T003
  - **Files**: `jira-sprint-dashboard/frontend/vite.config.js`, `jira-sprint-dashboard/frontend/src/main.jsx`, `jira-sprint-dashboard/frontend/src/App.jsx`
  - **Acceptance criteria**:
    - The React 18 application starts locally and renders a basic dashboard shell.
    - API requests use the development proxy rather than direct database access.
    - The shell is operable with keyboard navigation and contains no production or authentication flow.

- [x] **T007** Add database connection, migrations, and prototype schema.
  - **Depends on**: T003, T004
  - **Files**: `jira-sprint-dashboard/backend/src/persistence/`, `jira-sprint-dashboard/backend/tests/integration/`
  - **Acceptance criteria**:
    - A reviewable migration creates storage for the latest successful normalized import, per-issue/sprint records, and latest import-attempt metadata.
    - The schema enforces uniqueness of Issue Key/Sprint pairs and represents absent optional columns/values distinctly from false/zero where required.
    - Migration execution and database connection are covered by a PostgreSQL-backed test.
    - No raw CSV bytes or full import history are stored.

- [x] **T005** Add Express startup and database health endpoint.
  - **Depends on**: T003, T004, T007
  - **Files**: `jira-sprint-dashboard/backend/src/server.js`, `jira-sprint-dashboard/backend/src/routes/health.js`
  - **Acceptance criteria**:
    - The API starts on loopback and exposes a health endpoint that reports database readiness.
    - Database-unavailable state is returned explicitly and is not reported as healthy.
    - A focused test covers healthy and unavailable database states.

## Phase 2 — CSV import, validation, and atomic persistence

**Milestone M2: Canonical import works end to end**

- [x] **T008** Implement bounded CSV parsing and canonical header normalization.
  - **Depends on**: T001, T002
  - **Files**: `jira-sprint-dashboard/backend/src/import/parseCsv.js`
  - **Acceptance criteria**:
    - Reject files larger than 10 MB and files with more than 10,000 data rows.
    - Normalize header matching by trimming whitespace and ignoring case; do not accept arbitrary aliases.
    - Parse quoted values and supported UTF-8 input without treating CSV contents as executable code.
    - Unit tests cover valid parsing, empty/malformed input, malformed quoting, size/row boundaries, duplicate headers, and header normalization.

- [x] **T009** Validate required and optional canonical fields.
  - **Depends on**: T008, T002
  - **Files**: `jira-sprint-dashboard/backend/src/import/validateCsv.js`
  - **Acceptance criteria**:
    - Reject a missing required column, empty/invalid required value, invalid Sprint State, or duplicate Issue Key/Sprint pair.
    - Errors identify missing headers or the row, column, and reason; duplicate errors identify the key and duplicate rows.
    - Invalid optional values produce warnings and unavailable values rather than rejecting otherwise valid rows.
    - Tests cover ISO date/timestamp parsing, non-negative Story Points, Blocked values, blank versus absent Assignee, and every fixture.

- [x] **T010** Implement atomic import replacement and attempt metadata.
  - **Depends on**: T007, T009
  - **Files**: `jira-sprint-dashboard/backend/src/import/`, `jira-sprint-dashboard/backend/src/persistence/`
  - **Acceptance criteria**:
    - Validate the complete file before writing any replacement rows.
    - Replace the complete normalized dataset and update latest-success metadata in one database transaction.
    - On parse, validation, or database failure, roll back and preserve the prior successful dataset.
    - Record latest attempt timestamp, local operator, outcome, validation details, and source filename without retaining raw file contents or older attempts.
    - Integration tests prove both successful replacement and rollback behavior.

- [x] **T011** Expose the import API and structured outcomes.
  - **Depends on**: T005, T008, T009, T010
  - **Files**: `jira-sprint-dashboard/backend/src/routes/imports.js`, `jira-sprint-dashboard/backend/src/server.js`
  - **Acceptance criteria**:
    - A manual upload endpoint accepts the canonical CSV and returns success metadata or structured validation errors/warnings.
    - File limits are enforced server-side.
    - Error responses do not echo complete CSV contents or sensitive local paths.
    - API tests cover valid import, required-field failure, optional-field warnings, and preservation of the prior import.

- [x] **T012** Build the upload and import-status UI.
  - **Depends on**: T006, T011
  - **Files**: `jira-sprint-dashboard/frontend/src/App.jsx`, `jira-sprint-dashboard/frontend/src/api/`
  - **Acceptance criteria**:
    - The user can select and submit a CSV manually and sees progress, success, or failure states.
    - Validation feedback identifies the missing header or affected row/column and reason; optional warnings are distinguishable from rejection errors.
    - The latest attempt and latest successful import timestamps/outcomes are displayed.
    - Failed imports do not cause the UI to show the failed dataset as current.

## Phase 3 — Sprint summaries and issue exploration

**Milestone M3: Dashboard reflects imported data consistently**

- [x] **T013** Implement sprint selection and summary calculations.
  - **Depends on**: T010
  - **Files**: `jira-sprint-dashboard/backend/src/metrics/summary.js`, `jira-sprint-dashboard/backend/src/routes/sprints.js`
  - **Acceptance criteria**:
    - Select a current sprint only when exactly one sprint is marked Active; otherwise return explicit unavailable/ambiguous state.
    - Return up to three Closed sprints with valid Sprint End dates, ordered newest first.
    - Calculate issue counts by exact source status, valid story-point totals, Done points, estimate coverage, and completion percentage only under the spec's completeness/nonzero rules.
    - Unit tests compare results against hand-calculated fixture values, including missing estimates and zero total points.

- [x] **T014** Implement sprint summary API and empty/unavailable responses.
  - **Depends on**: T013
  - **Files**: `jira-sprint-dashboard/backend/src/routes/sprints.js`
  - **Acceptance criteria**:
    - The API exposes sprint options and summary values needed by the dashboard.
    - No-active, multiple-active, and no-eligible-history cases return explicit states rather than choosing arbitrary data.
    - Summary calculations are based only on the latest successful import.

- [x] **T015** Implement filtered issue queries and drill-down contracts.
  - **Depends on**: T010, T013
  - **Files**: `jira-sprint-dashboard/backend/src/routes/issues.js`
  - **Acceptance criteria**:
    - Support filters for sprint, assignee, status, and issue type, including combinations.
    - Summary-category selection can be combined with active filters as an intersection.
    - Results include the available issue-detail fields and risk reasons, and empty results return a zero count.
    - Tests verify exact matching issue/sprint records and multiple sprints for the same issue key.

- [ ] **T016** Build the Executive Summary view.
  - **Depends on**: T006, T014
  - **Files**: `jira-sprint-dashboard/frontend/src/pages/`, `jira-sprint-dashboard/frontend/src/components/`
  - **Acceptance criteria**:
    - Display the current sprint's issue/status counts, available story-point values and estimate coverage, freshness, and unavailable/ambiguous states.
    - Display up to three recent completed sprints when available.
    - Missing metrics are labeled unavailable, never substituted with zero.
    - Component tests cover current sprint, no/multiple active sprints, missing history, and missing estimates.

- [x] **T017** Build filters, issue list, drill-down, and read-only Jira links.
  - **Depends on**: T012, T015, T016
  - **Files**: `jira-sprint-dashboard/frontend/src/components/`, `jira-sprint-dashboard/frontend/src/api/`
  - **Acceptance criteria**:
    - Sprint, assignee, status, and issue-type filters update KPIs, charts, risks, and issue rows consistently.
    - Summary selections intersect with active filters; no-result combinations display an explicit empty state.
    - Issue details show the fields available in the spec and remain keyboard operable.
    - A Jira link appears only when base URL and issue key are configured; clicking it makes no API request or write action.

## Phase 4 — Snapshot risk indicators and freshness

**Milestone M4: Supported risks are visible and correctly bounded**

- [x] **T018** Implement snapshot-based risk evaluation.
  - **Depends on**: T009, T010
  - **Files**: `jira-sprint-dashboard/backend/src/risks/evaluateRisks.js`
  - **Acceptance criteria**:
    - Calculate stale at 72 elapsed hours or more before import time, overdue only for due dates earlier than the UTC import date, blocked only for valid `Blocked=true`, and unassigned only when Assignee is present and blank.
    - Missing or invalid optional inputs result in unavailable risk state, distinct from no risk.
    - Tests cover exact thresholds, dates, missing columns, invalid values, and import-time snapshot behavior.
    - Capacity and scope-change calculations are not implemented.

- [x] **T019** Expose risk results and render risk explanations.
  - **Depends on**: T015, T018
  - **Files**: `jira-sprint-dashboard/backend/src/routes/issues.js`, `jira-sprint-dashboard/frontend/src/components/`
  - **Acceptance criteria**:
    - Risk counts and issue-level risk reasons use the same active filters as other dashboard content.
    - Each result identifies risk type, issue key, reason, and source import timestamp.
    - The UI identifies results as snapshot-based and marks capacity/scope-change as not supported.
    - No email or cross-import “new risk” tracking is present.

- [x] **T020** Add dataset freshness display.
  - **Depends on**: T007, T012
  - **Files**: `jira-sprint-dashboard/backend/src/routes/imports.js`, `jira-sprint-dashboard/frontend/src/components/`
  - **Acceptance criteria**:
    - Freshness is computed from the latest successful import time using a 24 elapsed-hour threshold.
    - The UI displays the timestamp and fresh/stale state separately from the 72-hour issue-level stale risk.
    - A failed attempt does not replace the freshness timestamp of the last successful import.

## Phase 5 — On-demand aggregate PDF

**Milestone M5: Fresh sprint report can be downloaded**

- [x] **T021** Implement aggregate PDF generation.
  - **Depends on**: T001, T013, T018
  - **Files**: `jira-sprint-dashboard/backend/src/reports/generatePdf.js`
  - **Acceptance criteria**:
    - Generate the specified sprint name, available dates/goal, source import timestamp/freshness, status counts, available story-point totals/coverage, risk counts, and unavailable-metric labels.
    - Exclude issue-level detail, credentials, and unsupported historical claims.
    - Report calculations cover all issues in the selected sprint, not the current assignee/status/type filters.
    - Tests verify required content, omitted issue-level content, and unavailable labels.

- [x] **T022** Add the report endpoint and server-side freshness gate.
  - **Depends on**: T005, T021
  - **Files**: `jira-sprint-dashboard/backend/src/routes/reports.js`, `jira-sprint-dashboard/backend/src/server.js`
  - **Acceptance criteria**:
    - A report request for a selected sprint is accepted when the latest successful import is at most 24 elapsed hours old.
    - At exactly 24 hours it remains eligible; older data is refused with import timestamp and reason and no PDF response.
    - Generation errors return explicit failure responses; no email, scheduler, or persistent PDF file is created.
    - Endpoint tests cover fresh, exact-boundary, stale, and generation-failure cases.

- [x] **T023** Add the PDF request/download UI.
  - **Depends on**: T017, T020, T022
  - **Files**: `jira-sprint-dashboard/frontend/src/components/`, `jira-sprint-dashboard/frontend/src/api/`
  - **Acceptance criteria**:
    - The user can request a PDF for the selected sprint and download the returned file.
    - Stale data disables or refuses generation and displays the timestamp and reason.
    - API failure never presents a success state or a broken/false download link.

## Phase 6 — Integrated verification and prototype handoff

**Milestone M6: Prototype acceptance complete**

- [ ] **T024** Add end-to-end prototype acceptance tests.
  - **Depends on**: T011, T017, T019, T023
  - **Files**: `jira-sprint-dashboard/backend/tests/`, `jira-sprint-dashboard/frontend/tests/`
  - **Acceptance criteria**:
    - Exercise import → current summary → filters/drill-down → supported risks → fresh PDF using synthetic fixtures.
    - Verify all applicable success criteria SC-001 through SC-011 from the specification.
    - Verify failed import leaves the prior dataset and failed PDF generation is surfaced.

- [x] **T025** Verify local-only and data-handling constraints.
  - **Depends on**: T005, T011, T022, T023, T024
  - **Files**: `jira-sprint-dashboard/backend/tests/`, `jira-sprint-dashboard/docker-compose.yml`
  - **Acceptance criteria**:
    - Backend and database ports bind only to loopback; the app does not expose a network listener beyond localhost.
    - Tests or inspection confirm no Jira/Confluence API requests, no email/scheduler activity, no credential storage, and no raw CSV persistence.
    - The database can be cleared to remove latest normalized data and metadata.

- [x] **T026** Document local setup, schema, and prototype limits.
  - **Depends on**: T001, T024
  - **Files**: `jira-sprint-dashboard/README.md`
  - **Acceptance criteria**:
    - Document required Node.js/Docker versions, startup/shutdown commands, test/build commands, and localhost URL.
    - Document the canonical CSV schema, limits, optional-data behavior, and use of sanitized/synthetic fixtures.
    - Clearly state that SSO, remote use, Jira/Confluence integration, email, scheduling, capacity, historical analytics, and production deployment are out of scope.

- [ ] **T027** Run final quality gates and record the result.
  - **Depends on**: T024, T025, T026
  - **Files**: N/A
  - **Acceptance criteria**:
    - Backend tests, database integration tests, frontend tests, build, and lint checks pass.
    - The documented sample flow succeeds from a clean local database.
    - Any known failure or unrun check is reported explicitly; no success claim is made for a failed check.

## Milestone Map

| Milestone | Tasks | Completion evidence |
|---|---|---|
| M0 — Implementation choices confirmed | T001–T002 | Dependency decision recorded; sanitized fixtures ready |
| M1 — Local app and PostgreSQL start | T003–T007 | Local services start; database health and migrations pass |
| M2 — Canonical import works | T008–T012 | Upload, validation, atomic replacement, and UI states pass |
| M3 — Dashboard and issue exploration | T013–T017 | Summary, filters, drill-down, and links pass |
| M4 — Risks and freshness | T018–T020 | Risk boundary tests and separate freshness states pass |
| M5 — Fresh PDF download | T021–T023 | Required PDF content and freshness gate pass |
| M6 — Acceptance and handoff | T024–T027 | End-to-end, local-only, documentation, and quality gates pass |

