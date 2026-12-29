# Implementation Plan: Jira Sprint Dashboard

**Branch**: `001-jira-sprint-dashboard` (reserved identifier; branch not created)  
**Date**: 2026-12-29  
**Spec**: [specification.md](./specification.md)

## Summary

Deliver the local Jira Sprint Dashboard prototype described in the specification: manually import sanitized CSVs using the canonical schema; atomically persist the latest valid dataset; show sprint summaries, issue details, filters, and supported snapshot-based risks; and generate a downloadable PDF only while the data is fresh. The prototype uses React 18/Vite, Node.js 24.21.0/Express, and PostgreSQL 15 in Docker. It runs only on localhost and makes no Jira/Confluence API calls.

The implementation is divided into six sequential milestones. Each milestone has a demonstrable exit gate. No production hosting, authentication, scheduled jobs, email, historical analytics, or Jira/Confluence writes are included.

## Technical Context

**Language/Version**: JavaScript; Node.js 24.21.0  
**Primary Dependencies**: React 18, Vite, Express; select and record a CSV parser and PDF generator during Phase 0  
**Storage**: PostgreSQL 15 in Docker; normalized current dataset and limited import metadata only  
**Testing**: Node.js `node:test` for backend behavior; Vitest and React Testing Library for frontend behavior; PostgreSQL-backed integration tests using sanitized fixtures  
**Target Platform**: Local development machine; localhost-only; desktop Chrome and Edge  
**Project Type**: Local web application with separate frontend and backend  
**Performance Goals**: No production SLA. Accept a CSV up to 10 MB and 10,000 data rows.  
**Constraints**: One local Project Manager operator; sanitized/synthetic data only; no external API, email, scheduler, SSO, or remote access; required/optional CSV rules and UTC date rules are defined in the spec.  
**Scale/Scope**: One prototype, one local operator, up to 10,000 imported issue/sprint records per CSV.

### Architecture Approach

- **Frontend**: Vite-served React application for upload, import result, sprint selection, summary, filterable issue list, risk explanations, and on-demand PDF download.
- **Backend**: Express owns CSV validation, import transactions, summary/risk calculations, data access, freshness checks, and PDF generation. The browser never connects directly to PostgreSQL.
- **Persistence**: PostgreSQL stores the latest successful normalized import and latest import-attempt metadata. Use reviewable SQL migrations and a transaction to replace the dataset; do not retain uploaded CSV bytes or full import history.
- **Import flow**: Enforce file/row limits, parse the canonical headers, validate required values and duplicate Issue Key/Sprint pairs, collect optional-field warnings, then replace the normalized dataset atomically. On failure, return structured errors and preserve the prior import.
- **Reporting**: Generate the aggregate PDF on demand from the selected sprint and latest normalized data. Enforce the 24-hour freshness rule on the server before generating or returning a file. Do not schedule, email, or persist PDF binaries.
- **Jira links**: Construct read-only issue links only when the optional base URL and issue key are present. Do not call Jira APIs.
- **Local operation**: Docker Compose runs PostgreSQL only. Vite and Express run as local Node processes; bind the backend to loopback and configure Vite to proxy API requests to it.

The exact CSV parser and PDF library are implementation dependencies, not architectural decisions. Phase 0 selects maintained packages compatible with Node.js 24.21.0, records the choice, and adds only the dependencies needed by the prototype.

## Constitution Check

| Principle | Plan alignment |
|---|---|
| Preserve Source-System Truth | Use only source values and defined calculations; missing/invalid optional values are explicitly unavailable. Historical metrics are excluded. |
| Secure, Least-Privilege Automation | Localhost-only, sanitized data, no credentials, no external API or write operations. |
| Mandated Technology Stack | React 18/Vite, Node.js 24.21.0/Express, PostgreSQL 15 in Docker. |
| Clear Separation of Responsibilities | UI, API/business rules, and persistence remain separate; browser has no database access. |
| Reliable and Transparent Operations | Structured validation errors, visible import/PDF failures, bounded file size, and server-side freshness checks. |
| Data Integrity and Traceability | SQL migrations, atomic replacement, import attempt metadata, and defined unique key for issue/sprint records. |
| Testable Changes | Unit, integration, and UI tests use synthetic/sanitized fixtures, never production Jira/Confluence. |
| Usable and Maintainable Interfaces | Explicit progress, success, failure, unavailable, stale, and empty states; keyboard operation and supported desktop browsers. |

**Gate result**: Pass for the defined local prototype. No constitution exception is required. The prototype's no-SSO and localhost-only constraints are explicit feature scope, not a production security design.

## Project Structure

The repository already has placeholder files under `jira-sprint-dashboard/`; the plan fills this feature's existing structure. The existing worker is not used because scheduled jobs are out of scope.

### Source Code

```text
jira-sprint-dashboard/
├── docker-compose.yml
├── backend/
│   ├── package.json
│   ├── src/
│   │   ├── server.js
│   │   ├── routes/
│   │   │   ├── health.js
│   │   │   ├── imports.js
│   │   │   ├── sprints.js
│   │   │   ├── issues.js
│   │   │   └── reports.js
│   │   ├── import/
│   │   │   ├── parseCsv.js
│   │   │   └── validateCsv.js
│   │   ├── metrics/
│   │   │   └── summary.js
│   │   ├── risks/
│   │   │   └── evaluateRisks.js
│   │   ├── persistence/
│   │   │   ├── db.js
│   │   │   └── migrations/
│   │   └── reports/
│   │       └── generatePdf.js
│   └── tests/
│       ├── unit/
│       └── integration/
├── frontend/
│   ├── package.json
│   ├── vite.config.js
│   ├── src/
│   │   ├── main.jsx
│   │   ├── App.jsx
│   │   ├── api/
│   │   ├── components/
│   │   └── pages/
│   └── tests/
└── tests/
    └── fixtures/
        ├── valid-current-and-history.csv
        ├── missing-required-header.csv
        ├── invalid-required-row.csv
        ├── duplicate-issue-sprint.csv
        └── optional-fields-missing.csv
```

`worker/src/index.js` remains unused in this prototype; no scheduler or background mail worker is planned. Keep test fixtures synthetic and free of actual Jira issue/customer data.

### Documentation

```text
spec/
├── constitution.md
├── specification.md
├── clarify.md
└── plan.md
```

## Phases and Milestones

The phases are sequential. A milestone is complete only when its exit criteria and focused tests pass.

### Phase 0 — Research and decision record

**Milestone M0: Local implementation choices confirmed**

- Confirm package/library choices for CSV parsing, PDF generation, and PostgreSQL access/migrations. Prefer small, maintained dependencies compatible with the mandated runtime.
- Confirm the exact canonical headers, limits, and fixture values in the specification are reflected in test fixtures.
- Record any dependency decisions and local run commands in the implementation notes or project README; do not add email, Jira API, scheduler, or authentication dependencies.

**Exit criteria**:

- Dependency choices are recorded and compatible with the required stack.
- No unresolved implementation decision changes user-visible behavior in the spec.
- Synthetic fixtures cover a valid import and the import rejection/unavailable-data cases.

### Phase 1 — Application and database foundation

**Milestone M1: Local app and PostgreSQL start cleanly**

- Add backend and frontend package manifests and their development/test scripts.
- Configure Docker Compose for PostgreSQL 15 on local development only, with a health check and environment-variable-based connection settings.
- Add Express startup, a health endpoint, Vite setup, and a frontend-to-backend development proxy.
- Add a safe configuration example without credentials; bind the API to localhost.
- Add initial PostgreSQL migration support and a database connection check.

**Exit criteria**:

- PostgreSQL starts in Docker and the frontend/backend start locally with documented commands.
- Health endpoint reports database readiness accurately and fails explicitly when the database is unavailable.
- No production-data path or network-exposed server is started by the prototype configuration.

### Phase 2 — CSV import, validation, and atomic persistence

**Milestone M2: Canonical import works end to end**

- Implement file-size and row-count limits and canonical-header normalization (trim and case-insensitive matching only).
- Parse required and optional fields according to the specification; validate required values, ISO date/timestamp formats, non-negative story points, blocker values, and Issue Key/Sprint uniqueness.
- Return row/column/reason details for validation failures and warnings for invalid optional values. Do not echo full CSV contents.
- Create normalized import, sprint, and issue/sprint persistence structures and migrations.
- Implement whole-file validation followed by a transactional full replacement. Preserve the previous successful import on any failure.
- Record latest attempt metadata and latest successful import timestamp/outcome; never persist raw CSV bytes or full attempt history.
- Add backend unit and database integration tests for all validation and atomicity cases.

**Exit criteria**:

- Valid fixtures import and can be retrieved after backend restart.
- Invalid fixtures return the specified errors and leave prior successful records unchanged.
- Optional missing/invalid fields remain unavailable and produce warnings rather than fabricated values.
- Size and row-limit boundaries are tested.

### Phase 3 — Sprint summaries and issue exploration

**Milestone M3: Dashboard reflects imported data consistently**

- Implement active/closed sprint identification, the exactly-one-active-sprint rule, and recent-sprint ordering by Sprint End.
- Implement status counts, story-point sums, completed points (`Done`), estimate coverage, and unavailable completion-percentage behavior.
- Build the Executive Summary and issue list/detail view.
- Add sprint, assignee, status, and issue-type filters and ensure they update all dashboard measures consistently.
- Add summary-to-issue drill-down, empty states, optional Jira issue links, and unavailable-data messages.
- Add focused backend and UI tests using deterministic fixtures.

**Exit criteria**:

- Summary calculations match hand-checked fixture results.
- Zero/multiple active sprints, missing end dates, incomplete estimates, zero totals, blank assignees, and empty filters show the specified states.
- Drill-down and all filter combinations return the expected issue records.

### Phase 4 — Snapshot risk indicators and freshness

**Milestone M4: Supported risks are visible and correctly bounded**

- Calculate stale, overdue, blocked, and unassigned risks after each successful import using the specified UTC rules.
- Tie each risk result to the successful import timestamp and show the issue key and reason.
- Distinguish missing optional columns/values from a negative risk result.
- Display dataset freshness separately from issue-level staleness.
- Display capacity and scope-change functionality as unavailable/not supported; do not implement email alerts or cross-import “new risk” tracking.

**Exit criteria**:

- Tests pass at exactly 72 hours and for timestamps before/after that threshold.
- Due dates equal to the UTC import date are not overdue; prior dates are overdue.
- Missing Blocked/Assignee/Updated/Due Date inputs produce unavailable states as specified.
- The UI identifies risk data as snapshot-based and does not imply live monitoring.

### Phase 5 — On-demand aggregate PDF

**Milestone M5: Fresh sprint report can be downloaded**

- Implement a server-side 24-hour import freshness guard.
- Generate an aggregate PDF for the selected sprint with the required summary fields, timestamp, freshness, risk counts, and unavailable-metric labels.
- Exclude issue-level detail and ensure the report ignores dashboard filters other than selected sprint.
- Withhold generation for stale data with an explicit reason; show generation failures without a success state or misleading download link.
- Add tests for report content, fresh/stale boundaries, error handling, and download behavior.

**Exit criteria**:

- A fresh dataset produces a downloadable PDF containing every required section and no issue-level data.
- Data exactly 24 elapsed hours old is eligible; older data is not.
- Missing data is labeled unavailable and is never represented as zero or historical fact.

### Phase 6 — Integrated verification and prototype handoff

**Milestone M6: Prototype acceptance complete**

- Run backend unit/integration tests, frontend tests, build, and lint checks.
- Verify the complete import → dashboard → risk → PDF flow using only synthetic fixtures.
- Verify localhost binding, no Jira/Confluence network/API calls, no email/scheduler activity, and no secret/raw CSV persistence.
- Add local setup, Docker database, import schema, supported limits, test commands, and known out-of-scope behavior to the project documentation.
- Verify the database can be cleared to remove prototype data.

**Exit criteria**:

- All applicable success criteria SC-001 through SC-011 in `specification.md` pass.
- A new developer can start the prototype and complete the sample flow using documented commands.
- No production deployment or real Jira/Confluence data is required for acceptance.

## Cross-Phase Quality Gates

- Preserve the last successful import on every failed import path.
- Use explicit unavailable states for missing, invalid, or unsupported values.
- Keep credentials and uploaded raw CSV contents out of logs, browser code, error responses, and persistence.
- Keep database access on the backend; use transactions for full-dataset replacement.
- Do not add a package, integration, or feature solely to support out-of-scope production behavior.
- Any change to prototype scope or a constitution principle requires a tracked spec change and Project Manager approval.

## Dependencies and Risks

| Item | Impact | Handling |
|---|---|---|
| No sanitized Jira export is available | Real export headers may differ from the prototype contract | Use synthetic canonical-schema fixtures; header alias support remains out of scope |
| Node/PostgreSQL libraries are not yet selected | Import, migrations, and PDF implementation depend on library behavior | Select during Phase 0, record choices, then pin dependencies |
| Jira status/field conventions may differ by project | Board-specific status and field interpretation may be inaccurate | Use only the canonical fixture contract; `Done` is the prototype definition |
| Local-only and sanitized-data limits | Prototype cannot be used by the team with live data | Treat remote access, SSO, production data, and internal deployment as later approved scope |

## Complexity Tracking

No constitution violations or additional architectural layers are planned. The frontend, backend, and database are the three required application components; the existing worker remains unused because scheduled processing is out of scope.

