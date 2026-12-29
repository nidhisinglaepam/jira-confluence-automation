# Feature Specification: Jira Sprint Dashboard

**Feature Branch**: `001-jira-sprint-dashboard` (reserved identifier; branch not created)

**Created**: 2026-12-29

**Status**: Draft — prototype decisions recorded

**Input**: User description: Create an internal, read-only dashboard for the Payment Team's Jira sprint delivery using manually imported Jira CSV data, with risk visibility and weekly stakeholder reporting. Based on `project_spec.md`.

## Prototype Scope

This feature is the Jira Sprint Dashboard prototype, not the complete Jira/Confluence Automation project.

### In scope

- Local, single-operator prototype using the mandated React 18/Vite, Node.js 24.21.0/Express, and PostgreSQL 15 stack. PostgreSQL runs in Docker for local development and testing.
- Manual import of a sanitized CSV that follows the canonical schema below.
- Current and available recent sprint summaries, issue filtering/drill-down, and supported current-state risk indicators.
- On-demand PDF generation and download for a fresh import.
- Persistent storage of the latest successful normalized dataset and limited import-attempt metadata in the local prototype database.

### Out of scope for this prototype

- Confluence features, Jira API integration, Jira issue changes, live polling, or any other external-system write.
- SSO, role-based access, stakeholder/team remote access, or deployment to an internal or public server. The prototype MUST bind to localhost and MUST use sanitized or synthetic data only.
- Risk emails, scheduled Friday jobs, stakeholder email delivery, and any production mail integration.
- Sprint-capacity comparisons and sprint scope-change detection.
- Historical burndown, scope-change history, committed-versus-completed trends, predictability, or historical carryover.
- User-managed CSV header mappings or support for arbitrary Jira export header aliases.
- Production retention, backup/recovery, availability, scale, and formal accessibility conformance requirements.

The prototype is read-only with respect to Jira. It may persist its own imported data, risk results, and generated PDF metadata.

## User Scenarios & Testing

### User Story 1 - Import sprint data and review current health (Priority: P1)

As the Project Manager operating the local prototype, I want to import a sanitized Jira CSV and see the current sprint's health so I can review delivery status without live Jira access.

**Why this priority**: A validated import is the source for every dashboard view and report.

**Independent Test**: Import a valid canonical-schema fixture and verify the success state, import timestamp, and current-sprint summary. Then upload a fixture with a missing required column and verify that it is rejected while the prior successful dataset remains unchanged.

**Acceptance Scenarios**:

1. **Given** a valid CSV with exactly one active sprint, **When** the Project Manager imports it, **Then** the prototype validates and atomically replaces the normalized dataset, records the import timestamp, and displays the current-sprint Executive Summary.
2. **Given** a CSV missing a required column, containing a row with an invalid required value, or containing a duplicate Issue Key/Sprint pair, **When** it is imported, **Then** the whole import is rejected with row/column-specific errors where applicable, and the previous successful dataset remains unchanged.
3. **Given** a CSV with missing optional columns or cells, **When** it is imported, **Then** available data is imported and the affected metrics or risks are labeled unavailable; missing optional data is not treated as zero.
4. **Given** the import is successful, **When** the user views the dashboard, **Then** the latest successful import time and whether that dataset is fresh or stale are visible.
5. **Given** there is no active sprint or more than one active sprint, **When** the dashboard loads, **Then** it shows a clear “current sprint unavailable/ambiguous” state and does not silently choose one.

### User Story 2 - Find and inspect work items (Priority: P2)

As the Project Manager, I want to filter sprint issues and drill into the work behind summary results so I can follow up on specific items.

**Why this priority**: Issue-level detail makes current-state summaries useful while keeping the prototype read-only against Jira.

**Independent Test**: Load a fixture with multiple sprints, assignees, statuses, and issue types. Apply each filter and combinations of filters, then compare the summary, risk counts, and issue list against the expected matching records.

**Acceptance Scenarios**:

1. **Given** imported issues, **When** the user filters by sprint, assignee, status, or issue type, **Then** all dashboard KPIs, charts, risk counts, and issue rows use the same filter intersection.
2. **Given** an issue has an available Jira base URL and valid issue key, **When** the issue is shown, **Then** its link opens the corresponding Jira issue without performing a write action.
3. **Given** no issue matches the active filters, **When** results are shown, **Then** the dashboard displays a clear empty state and zero matching issue count.
4. **Given** a summary card or chart, **When** the user selects it, **Then** the issue list shows the intersection of the active filters and the selected summary category.

### User Story 3 - Identify current-state delivery risks (Priority: P2)

As the Project Manager, I want supported risks identified from each successful import so I can review blocked, stale, overdue, and unassigned work.

**Why this priority**: Risk visibility is a primary goal, but risk results must reflect only the imported snapshot and available source fields.

**Independent Test**: Import fixtures with each supported risk condition and verify the issue flags, risk explanations, and unavailable states when the corresponding optional column is absent.

**Acceptance Scenarios**:

1. **Given** the optional Blocked column contains `true` for an issue, **When** risk checks run, **Then** that issue is flagged as blocked with the source-derived reason.
2. **Given** an issue's valid Updated timestamp is at least 72 hours before the import time, **When** risk checks run, **Then** the issue is flagged as stale.
3. **Given** an issue's Due Date is earlier than the UTC calendar date at import time, **When** risk checks run, **Then** the issue is flagged as overdue.
4. **Given** the Assignee column is present and an issue's value is blank, **When** risk checks run, **Then** the issue is flagged as unassigned. If the column is absent, unassigned-risk detection is unavailable.
5. **Given** risk checks complete, **When** the user reviews a risk, **Then** the dashboard identifies the risk type, issue key, and reason. Results are marked as calculated from the latest import, not as live status.

### User Story 4 - Generate a shareable sprint summary (Priority: P3)

As the Project Manager, I want to generate and download a concise PDF for a fresh sprint dataset so I can share a snapshot outside the prototype.

**Why this priority**: A PDF is useful for stakeholder review, while scheduled delivery and email integrations are intentionally excluded from the prototype.

**Independent Test**: Generate a PDF with an import at most 24 hours old and verify its required content. Repeat with an older import and verify that generation is withheld with a visible reason.

**Acceptance Scenarios**:

1. **Given** a successful import no more than 24 hours old, **When** the Project Manager requests a PDF for a sprint, **Then** the prototype generates a downloadable report with the required summary and source timestamp.
2. **Given** the latest successful import is more than 24 hours old, **When** the Project Manager requests a PDF, **Then** no PDF is generated and the prototype displays the import timestamp and stale-data reason.
3. **Given** a generated report, **When** it is reviewed, **Then** it distinguishes available current-state data from unavailable or unsupported metrics and contains no issue-level detail.

### Edge Cases

- Empty, oversized, malformed, or unsupported CSV; malformed quoting; or unsupported encoding.
- Missing, extra, duplicate, or differently named headers.
- Blank or invalid required values, malformed optional values, duplicate issue keys within a sprint, or the same issue key in different sprints.
- Optional fields absent as a whole column versus blank for one issue; blank Assignee means unassigned only when that column exists.
- No active sprint, multiple active sprints, missing sprint end dates, or fewer than three completed sprints.
- Missing/invalid story-point values, zero total story points, or a mixture of estimated and unestimated issues.
- Update timestamps exactly at the 72-hour threshold; due dates equal to the current UTC date.
- A failed database write during import or a PDF-generation error; neither may be reported as success.
- A dataset becomes stale after import; risk results remain snapshot-based and must not be represented as live.

## Requirements

### Functional Requirements

#### Prototype environment and data import

- **FR-001**: The prototype MUST use React 18 with Vite, Node.js 24.21.0 with Express, and PostgreSQL 15 running in Docker for local development/testing.
- **FR-002**: The prototype MUST run on localhost for one Project Manager operator and MUST use only sanitized or synthetic Jira data. It MUST NOT be deployed for remote or production use.
- **FR-003**: The Project Manager MUST be able to initiate a CSV import manually. The prototype MUST NOT poll Jira or require Jira API credentials.
- **FR-004**: A CSV MUST use the canonical column names in the schema below. Header matching MUST trim whitespace and ignore case. Arbitrary header aliases and user-managed mapping are out of scope.
- **FR-005**: An import MUST be rejected as a whole if a required column is missing, a required row value is invalid, or an Issue Key/Sprint pair is duplicated. For a missing column, the error MUST name the missing header; for an invalid value, it MUST identify the row, column, and reason; for a duplicate pair, it MUST identify the key and duplicate rows. The prototype MUST NOT partially import valid rows or echo complete CSV contents in errors.
- **FR-006**: A successful import MUST replace the complete previous normalized dataset atomically. A failed parse, validation, or database write MUST leave the previous successful dataset unchanged.
- **FR-007**: The prototype MUST record and display the latest import attempt time and outcome, the latest successful import time, and the validation result. It MUST retain only the latest attempt metadata and latest successful normalized dataset; it MUST NOT retain uploaded raw CSV files or full import history.
- **FR-008**: CSV uploads MUST be limited to 10 MB and 10,000 data rows. Larger files MUST be rejected with a clear limit message.
- **FR-009**: Missing optional columns or cells MUST be reported as unavailable. Invalid optional cell values MUST be treated as unavailable for that field and shown in import warnings; they MUST NOT invalidate otherwise valid issue rows.

#### Canonical CSV schema

| Column | Requirement | Prototype interpretation |
|---|---|---|
| `Issue Key` | Required | Non-empty Jira issue key |
| `Summary` | Required | Non-empty issue summary |
| `Project` | Required | Non-empty project identifier |
| `Sprint` | Required | Non-empty sprint name |
| `Sprint State` | Required | `Active` or `Closed`; values are case-insensitive |
| `Issue Type` | Required | Non-empty issue type |
| `Status` | Required | Non-empty workflow status |
| `Assignee` | Optional | Blank value means explicitly unassigned; absent column means unavailable |
| `Story Points` | Optional | Non-negative numeric estimate |
| `Due Date` | Optional | ISO date `YYYY-MM-DD` |
| `Updated` | Optional | ISO 8601 timestamp with timezone |
| `Blocked` | Optional | `true` or `false`, case-insensitive |
| `Sprint Start` | Optional | ISO date `YYYY-MM-DD` |
| `Sprint End` | Optional | ISO date `YYYY-MM-DD` |
| `Sprint Goal` | Optional | Sprint goal text |

An issue may occur in multiple sprints. The unique import key is the combination of Issue Key and Sprint. Required values MUST be non-empty for every row. Completed sprint recency uses Sprint End; if end dates are missing or invalid, those sprints are not presented as recent completed sprints.

#### Sprint summary and issue exploration

- **FR-010**: The active sprint MUST be the sprint whose Sprint State is `Active`. A default current-sprint summary is available only when exactly one active sprint is present.
- **FR-011**: The dashboard MUST show up to three `Closed` sprints ordered by Sprint End descending when the end dates are valid. If there are no eligible sprints, the historical sprint view MUST explain that data is unavailable.
- **FR-012**: The default view MUST be the Executive Summary for the single active sprint. If no unique active sprint exists, the dashboard MUST show the unavailable/ambiguous state instead of selecting a sprint.
- **FR-013**: Issue counts MUST count imported issue/sprint records grouped by their exact source Status value.
- **FR-014**: For the prototype, only a Status value equal to `Done` after trimming and case normalization is complete. Board-specific status mapping is out of scope.
- **FR-015**: Story-point totals MUST sum valid estimates. Completed points MUST sum valid estimates for issues whose status is `Done`. The summary MUST show the count of issues with missing estimates. A completion percentage is available only when every issue in the selected sprint has a valid estimate and the total is greater than zero; otherwise it MUST be labeled unavailable.
- **FR-016**: Workload MUST be grouped by assignee using available story points. If any estimates are missing, the view MUST show their count and MUST NOT imply that the available subtotal represents all workload. A blank assignee is shown as `Unassigned`.
- **FR-017**: Filters for sprint, assignee, status, and issue type MUST apply consistently to all dashboard KPIs, charts, risk counts, and issue rows. Selecting a summary category MUST intersect with the active filters.
- **FR-018**: Issue detail MUST show the available issue key, summary, project, sprint, issue type, status, assignee, story points, due date, update time, blocker state, and risk reasons.
- **FR-019**: Jira issue links MAY be shown only when a configured Jira base URL and valid issue key are both present. Links MUST be read-only and MUST NOT trigger Jira API calls or modify issues.
- **FR-020**: Empty filter results MUST show a clear empty state and a matching issue count of zero.

#### Risk indicators

- **FR-021**: Risk checks MUST run after each successful import and MUST be calculated as of that import's timestamp. They MUST NOT update from live Jira data.
- **FR-022**: An issue is stale when its valid Updated timestamp is at least 72 elapsed hours before the successful import timestamp. Timestamps MUST be compared in UTC.
- **FR-023**: An issue is overdue when its valid Due Date is earlier than the UTC calendar date at the successful import timestamp. A due date equal to that date is not overdue.
- **FR-024**: An issue is blocked only when the Blocked column is present and its value is `true`. If the column is absent or invalid for an issue, blocker risk is unavailable for that data.
- **FR-025**: An issue is unassigned only when the Assignee column is present and blank for that issue. If the column is absent, unassigned-risk detection is unavailable.
- **FR-026**: The dashboard MUST display supported risk type, issue key, and reason, and MUST identify the import timestamp on which the risk result is based.
- **FR-027**: Sprint-capacity risks and work-added-after-sprint-start risks are out of scope for this prototype. The UI MUST identify capacity comparison and scope-change history as unavailable/not supported, not as zero or as verified facts.
- **FR-028**: Risk emails, “new risk” comparisons between imports, and repeat-notification logic are out of scope.

#### On-demand report

- **FR-029**: The Project Manager MUST be able to generate and download a PDF for a selected sprint on demand. Scheduled Friday generation and email delivery are out of scope.
- **FR-030**: PDF generation MUST be allowed only when the latest successful import is no more than 24 elapsed hours old at the time of the request. If older, the prototype MUST withhold generation and display the import timestamp and reason.
- **FR-031**: A PDF MUST include sprint name, available sprint dates and goal, import timestamp, freshness state, issue counts by status, available story-point totals and estimate coverage, supported risk counts, and explicit unavailable-metric labels.
- **FR-032**: A PDF MUST NOT include issue-level details, Jira credentials, or unsupported historical metrics. Dashboard filters other than the selected sprint MUST NOT alter the report; the report represents all imported issues for that sprint.
- **FR-033**: PDF generation and download failures MUST be shown as failures and MUST NOT produce a success state or a misleading download link.

#### Access, data handling, and quality

- **FR-034**: SSO, authentication, role-based access, remote stakeholder access, and internal-server deployment are out of scope. The prototype MUST bind to localhost and MUST NOT be exposed to a network.
- **FR-035**: The prototype MUST use sanitized or synthetic data only. It MUST NOT store Jira credentials, uploaded raw CSVs, or production Jira/Confluence data.
- **FR-036**: The latest successful normalized dataset and latest import attempt metadata MAY persist in the local PostgreSQL database. The database is disposable; clearing the prototype database removes this data. Production retention, backup, and recovery are out of scope.
- **FR-037**: The Project Manager is the feature owner for prototype decisions. Constitution exceptions or changes MUST be recorded in a tracked specification/PR and approved by the Project Manager before implementation.
- **FR-038**: The UI MUST support current stable desktop Chrome and Edge and basic keyboard operation. Mobile layout, formal WCAG conformance, performance SLAs, multiple concurrent users, high availability, and production monitoring are out of scope.
- **FR-039**: Automated tests MUST use sanitized fixtures and MUST NOT call production Jira/Confluence services or modify live customer data.
- **FR-040**: The feature identifier `001-jira-sprint-dashboard` is reserved for this specification only. No Git branch is implied or created by this document.

### Key Entities

- **Import Attempt**: Latest submission metadata: attempt timestamp, local operator, outcome, validation errors/warnings, and source filename. The raw file is not retained.
- **Successful Import**: The latest validated normalized dataset and its successful import timestamp; replacing it is atomic.
- **Issue/Sprint Record**: A Jira issue's current imported values for one sprint, uniquely identified in the prototype by Issue Key and Sprint.
- **Sprint**: A source-named sprint marked Active or Closed, with optional start/end dates and goal.
- **Risk Indicator**: A supported risk and reason calculated from a successful import timestamp and available fields.
- **Dashboard Summary**: Current-state counts and estimates for the selected sprint and active filters.
- **PDF Report**: An on-demand, downloadable aggregate summary tied to a successful import and selected sprint.

## Success Criteria

### Measurable Outcomes

- **SC-001**: A valid CSV within the stated size/row limits imports successfully; the latest attempt and successful import timestamps/outcomes are visible.
- **SC-002**: A CSV missing a required header, with an invalid required row, or containing a duplicate Issue Key/Sprint pair is rejected as a whole; the prior successful dataset remains unchanged.
- **SC-003**: Missing optional columns/cells produce explicit unavailable states or warnings and do not become fabricated zero values.
- **SC-004**: Exactly one active sprint produces its Executive Summary; zero or multiple active sprints produce an explicit unavailable/ambiguous state.
- **SC-005**: Issue counts, estimates, completed points, estimate coverage, filters, and drill-down records match the documented calculation rules.
- **SC-006**: Supported blocked, stale, overdue, and unassigned risks match the documented UTC thresholds and are visibly tied to the import timestamp.
- **SC-007**: Capacity and scope-change metrics are labeled unavailable/not supported and are never presented as zero or factual history.
- **SC-008**: A PDF is generated only for an import no more than 24 elapsed hours old; stale data results in a visible reason and no PDF.
- **SC-009**: A PDF contains all required aggregate sections, identifies the import timestamp, and contains no issue-level details.
- **SC-010**: The prototype performs no Jira/Confluence API calls, makes no Jira/Confluence changes, sends no email, and runs only on localhost.
- **SC-011**: Invalid imports and failed PDF generation are surfaced as failures; neither changes the last successful dataset nor appears successful.

## Assumptions and Prototype Decisions

- The Project Manager is the sole local prototype operator. Payment Team and leadership access is deferred until authentication and authorization are approved.
- Canonical CSV headers and value formats in this specification are the complete prototype contract. Users must prepare a sanitized CSV to match them; custom mapping/aliases are deferred.
- `Done` is the prototype's completion status. Board-specific mappings are deferred.
- Dataset freshness means no more than 24 elapsed hours since the latest successful import. Issue staleness means no update for at least 72 elapsed hours. These are separate measures.
- All timestamps are interpreted/compared in UTC; Due Date is a date-only value.
- The project stack is governed by `constitution.md`. Production deployment choices are deferred.
- The Project Manager acts as project owner for this prototype. Approval is recorded by updating the tracked specification and reviewing the corresponding change.

## Out of Scope

- Confluence automation and all Jira/Confluence write actions.
- Live Jira API access, automatic polling, and Jira credentials.
- SSO, authentication, role enforcement, remote/internal-server hosting, and stakeholder access.
- Email notifications, email delivery, scheduled Friday jobs, and automated report distribution.
- Sprint capacity and scope-change detection.
- Historical burndown, scope-change history, committed-versus-completed trends, predictability, and carryover.
- Production data, production retention policy, backup/recovery, production operations, and deployment.
- Arbitrary CSV header mapping, mobile support, formal WCAG certification, scaling, and availability guarantees.

