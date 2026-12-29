# Jira/Confluence Automation Constitution

These principles govern design and implementation across the project. They are
binding unless explicitly amended and approved by the project owner.

## Core Principles

### I. Preserve Source-System Truth

Automation MUST preserve the meaning of Jira and Confluence data. It MUST NOT
invent missing values, infer unsupported history, or report an action as
successful without confirming its outcome. Missing, stale, partial, or
unsupported data MUST be identified clearly. Generated summaries and reports
MUST distinguish source facts from calculations or interpretation.

### II. Secure, Least-Privilege Automation

Integrations MUST use the least privilege needed for their specific function.
Operations SHOULD be read-only by default. Jira or Confluence changes MUST only
be performed when explicitly required, authorized, narrowly scoped, and
validated; destructive or broad changes require an appropriate confirmation
step. Credentials and tokens MUST be kept out of source control, client-side
code, logs, and user-visible errors.

### III. Mandated Technology Stack

The application stack MUST use React 18 with Vite for the frontend, Node.js
with Express for the backend, and PostgreSQL 15 for relational persistence.
PostgreSQL MUST run via Docker for the project's containerized database
environment. Replacing or upgrading these choices requires an explicit,
documented approval. Database access and integration credentials MUST remain
server-side.

### IV. Clear Separation of Responsibilities

The React application MUST handle presentation and user interaction; the
Express backend MUST own business rules, authorization, and Jira/Confluence
integration; PostgreSQL MUST persist application data. Boundaries between
these layers MUST use explicit, validated contracts. External API details MUST
not leak into UI components or become duplicated business logic.

### V. Reliable and Transparent Operations

Inputs and external API responses MUST be validated. Network calls MUST use
bounded timeouts and respect service limits; retries MUST be bounded and safe
for the operation being retried. Failures MUST be surfaced with actionable
messages and appropriate status, not hidden behind success-shaped defaults.
Operational logs MUST support diagnosis while redacting credentials and
unnecessary sensitive content.

### VI. Data Integrity and Traceability

Database changes MUST use reviewable schema migrations and preserve integrity
through constraints and transactions where appropriate. Automated actions
that change external or persisted state MUST be traceable to their initiating
user or process, target, time, and outcome, subject to data-minimization and
retention requirements. Duplicate execution MUST be prevented or safely
handled where retries or repeated requests are possible.

### VII. Testable Changes

Changes MUST include focused tests for new or changed behavior. Tests SHOULD
cover validation, failure paths, permissions, and important integration
boundaries. Automated tests MUST NOT depend on production Jira or Confluence
accounts or modify live customer data. A change is complete only after
relevant tests and applicable build or lint checks pass, or any limitation is
reported.

### VIII. Usable and Maintainable Interfaces

User-facing flows MUST communicate scope, progress, and outcome clearly,
including partial results and required follow-up. UI behavior SHOULD be
accessible and consistent. APIs and persisted data structures MUST be
documented when they form shared contracts, and implementation choices SHOULD
favor simple, maintainable solutions over unnecessary abstraction.

## Governance

This constitution applies to features, fixes, integrations, and operational
changes. A proposal that conflicts with a principle MUST identify the
principle, explain the reason, document the risk and mitigation, and receive
project-owner approval before implementation. Amendments MUST be recorded in
this file and reviewed for impact on existing specifications, tests, and
documentation.
