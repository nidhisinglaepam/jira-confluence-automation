# Feature Specification: Jira Sprint Dashboard

**Feature Branch**: `001-jira-sprint-dashboard` (proposed; branch not created)

**Created**: 2026-12-29

**Status**: Draft

**Input**: User description: Create an internal, read-only dashboard for the Payment Team's Jira sprint delivery using manually imported Jira CSV data, with risk visibility and weekly stakeholder reporting. Based on `project_spec.md`.

## User Scenarios & Testing

### User Story 1 - Import sprint data and review current health (Priority: P1)

As the Project Manager, I want to import a Jira CSV export and see the current sprint's health so I can review delivery status without relying on live Jira access.

**Why this priority**: A validated import is the source for dashboard views, risk checks, and reports. The current sprint summary is the primary project outcome.

**Independent Test**: Import a representative valid CSV and verify that the import timestamp and a current-sprint summary appear. Then import an invalid CSV and verify that it is rejected with actionable errors while the last valid dashboard data remains available.

**Acceptance Scenarios**:

1. **Given** a valid CSV containing the mapped issue and sprint data, **When** the Project Manager uploads it, **Then** the system validates it, records and displays its import timestamp, and makes the imported current-state data available to the dashboard.
2. **Given** a CSV missing a configured required field or containing invalid rows, **When** the Project Manager uploads it, **Then** the system reports the affected column or row where possible, rejects the import, and preserves the previously successful data.
3. **Given** the latest successful import, **When** the Project Manager opens the dashboard, **Then** the default view is an Executive Summary for the current sprint with the available current-state progress, issue/status counts, story-point totals, and risk counts.
4. **Given** a source field needed for a metric is unavailable, **When** the summary is shown, **Then** the affected metric is identified as unavailable with an explanation rather than displayed as zero or inferred.
5. **Given** sprint data for recent completed sprints is present, **When** the Project Manager reviews the dashboard, **Then** the current sprint and up to three recent completed sprints are available.

### User Story 2 - Find and inspect work items (Priority: P2)

As a Project Manager, Payment Team member, or authorized stakeholder, I want to filter and drill into sprint issues so I can understand the work behind summary counts and follow up on specific items.

**Why this priority**: Issue-level detail makes the summary actionable while retaining the same data visibility for all dashboard audiences.

**Independent Test**: Load a valid fixture with multiple sprints, assignees, statuses, and issue types. Apply each filter and combinations of filters, then verify the matching issues and summary drill-down results.

**Acceptance Scenarios**:

1. **Given** imported sprint issues, **When** a user filters by sprint, assignee, status, or issue type, **Then** the issue list and related summary results reflect the selected filters.
2. **Given** issues with assignees and story-point estimates, **When** a user views workload, **Then** work is grouped by assignee using story points and includes all issue types in the sprint.
3. **Given** a summary card or chart, **When** a user selects it, **Then** the system shows the corresponding matching issue list.
4. **Given** a Jira base URL and issue key are available, **When** an issue is shown, **Then** the user may follow a read-only link to that Jira issue.
5. **Given** a Jira base URL or issue key is unavailable, **When** an issue is shown, **Then** no broken or fabricated Jira link is displayed.
6. **Given** no issues match the selected filters, **When** the results are displayed, **Then** the user sees a clear empty state rather than misleading totals.

### User Story 3 - Identify delivery risks and receive alerts (Priority: P2)

As the Project Manager, I want risks identified from each successful CSV import and an email when a new risk is detected so I can follow up promptly while understanding that the dashboard is not live monitoring.

**Why this priority**: Finding blocked, stale, overdue, and unassigned work is a stated project goal; clear freshness boundaries prevent users from mistaking imported data for real-time status.

**Independent Test**: Import a fixture containing each supported risk condition, verify the risk flags and explanations, and verify that the Project Manager is notified only after a successful import detects a new risk.

**Acceptance Scenarios**:

1. **Given** imported data with a blocker indicator, **When** risk checks run, **Then** the affected issue is flagged as blocked with a risk reason.
2. **Given** an issue whose last-updated value meets the configured three-day stale threshold, **When** risk checks run after import, **Then** the issue is flagged as stale.
3. **Given** an issue whose due date has passed, **When** risk checks run after import, **Then** the issue is flagged as overdue.
4. **Given** an issue with no assignee, **When** risk checks run after import, **Then** the issue is flagged as unassigned.
5. **Given** a reliable sprint-start baseline, **When** it establishes that work was added after sprint start, **Then** that work may be flagged; **otherwise**, the system does not claim to know that a scope change occurred.
6. **Given** usable per-person sprint-capacity data, **When** assigned story points exceed a person's capacity, **Then** the person is flagged as over capacity; **otherwise**, capacity risk is identified as unavailable.
7. **Given** a successful import that detects a new risk, **When** the configured notification recipient and approved delivery service are available, **Then** an email is sent to the Project Manager and is described as an after-import alert, not a real-time alert.
8. **Given** a failed import or no newly detected risk, **When** the import process completes, **Then** no new-risk email is sent.

### User Story 4 - Review and share a weekly PDF (Priority: P3)

As the Project Manager, I want a weekly PDF report that is available in the dashboard and sent to project stakeholders when the source data is fresh, so stakeholders can review a concise and accurate progress update.

**Why this priority**: Weekly stakeholder reporting is a project goal, but it depends on validated imported data, a confirmed schedule, and approved email delivery.

**Independent Test**: Run the report flow with a fresh import and with an import older than one day. Verify the PDF contents and delivery eligibility in both cases.

**Acceptance Scenarios**:

1. **Given** a latest successful import no more than one day old at the scheduled Friday report time, **When** the report runs, **Then** a PDF is generated, made downloadable, and emailed to the configured project stakeholder list.
2. **Given** the latest successful import is more than one day old at report time, **When** the report runs, **Then** scheduled delivery is withheld and the reason is visible.
3. **Given** a generated report, **When** a user reviews it, **Then** it identifies the data import timestamp and distinguishes current-state data from unavailable or unsupported historical metrics.
4. **Given** an unconfirmed report time, time zone, stakeholder list, or approved email delivery method, **When** the feature is configured, **Then** those values are treated as unresolved dependencies and are not guessed.

### Edge Cases

- The CSV is empty, malformed, has an unsupported encoding, or contains malformed quoted values.
- A required source header is absent, duplicated, renamed, or cannot be mapped to a dashboard field.
- Rows contain missing, invalid, or inconsistent values, including duplicate issue keys, missing sprint membership, or an explicit unassigned assignee.
- A CSV has valid structure but lacks a metric-specific field such as story points, due date, update timestamp, blocker state, sprint dates, goal, or capacity.
- An import fails after validation begins or persistence fails while applying the replacement; the previous successful dataset must remain intact.
- The CSV contains no current sprint or fewer than three completed sprints.
- Filters produce no results, or the source data contains issues without estimates or assignees.
- An issue's update timestamp or due date is at a threshold boundary, is invalid, or cannot be interpreted consistently due to time-zone differences.
- A risk is present in consecutive imports; the definition of a “new” risk and notification deduplication behavior must be confirmed.
- The report scheduler runs without a successful import, with stale data, or during an email/PDF service failure; the system must not claim delivery succeeded.
- The source CSV includes historical-looking fields that are insufficient to establish reliable daily burndown, scope-change history, or carryover.

## Requirements

### Functional Requirements

#### Import and source data

- **FR-001**: The system MUST allow the Project Manager to initiate a Jira CSV import on demand.
- **FR-002**: The MVP MUST NOT require Jira API access, poll Jira, or imply that CSV-based status is real time.
- **FR-003**: The system MUST validate an import before it replaces the currently available dashboard data.
- **FR-004**: A failed or invalid import MUST produce actionable feedback, including affected columns or rows when possible, and MUST leave the previous successful dataset intact.
- **FR-005**: The system MUST record and prominently display the timestamp of the latest successful import.
- **FR-006**: The system MUST map source CSV headers to dashboard fields. Exact headers and mappings remain dependent on a sanitized sample export or confirmation of its schema.
- **FR-007**: The imported dataset SHOULD contain the current sprint and, when available, the three most recently completed sprints.
- **FR-008**: The dashboard data MUST support issue key, summary, project, sprint membership, issue type, workflow status, assignee, Story Points estimate, due date, last-updated timestamp, and blocker information or an equivalent signal.
- **FR-009**: Missing or unusable source data MUST be explained. Affected metrics MUST be marked unavailable rather than inferred or reported as zero. The distinction between import-blocking fields and metric-specific unavailable fields requires confirmation.
- **FR-010**: Capacity comparisons MUST remain unavailable unless a usable per-person sprint-capacity field or report is confirmed and present.

#### Dashboard and issue exploration

- **FR-011**: The default dashboard view MUST be an Executive Summary for the current sprint.
- **FR-012**: The summary MUST show available current-state progress, issue counts by workflow status, story-point totals when estimates are available, sprint dates or goal when present, and current risk counts.
- **FR-013**: The system MUST show work by assignee using story points as the workload measure when the required data is available.
- **FR-014**: The system MUST include all issue types assigned to the sprint.
- **FR-015**: Users MUST be able to filter by sprint, assignee, status, and issue type.
- **FR-016**: Users MUST be able to drill from summary cards or charts to the matching issue list.
- **FR-017**: The system MUST provide Jira issue links only when both a configured Jira base URL and a valid issue key are available. Links MUST NOT modify Jira.
- **FR-018**: The system MUST show the current sprint and up to three recent completed sprints when reliable data for them is present.

#### Risk detection and notification

- **FR-019**: After each successful import, the system MUST evaluate supported risks from that imported dataset.
- **FR-020**: The system MUST flag issues identified as blocked by the available source data.
- **FR-021**: The system MUST flag issues with no update for three days, subject to confirmation of the exact threshold boundary and time-zone handling.
- **FR-022**: The system MUST flag issues whose due date has passed, subject to confirmation of the applicable date/time-zone convention.
- **FR-023**: The system MUST flag issues with no assignee.
- **FR-024**: The system MUST flag work added after sprint start only when a reliable sprint-start baseline is available.
- **FR-025**: The system MUST flag over-capacity work only when usable capacity data is available; otherwise, it MUST identify capacity comparison as unavailable.
- **FR-026**: The system MUST email the Project Manager after a successful import detects a new risk, using an approved email service and configured recipient.
- **FR-027**: Risk notifications MUST NOT be sent for failed imports or when no new risk is detected. “New risk” and repeat-notification behavior require confirmation.
- **FR-028**: Risk notifications MUST state that they are generated after import and do not represent real-time monitoring.

#### Reporting

- **FR-029**: The system MUST generate a PDF report on Friday according to a confirmed report time and time zone.
- **FR-030**: The PDF MUST be downloadable from the dashboard and emailed to the configured project stakeholder list when delivery conditions are met.
- **FR-031**: Scheduled report delivery MUST occur only when the latest successful import is no more than one day old at report time. Otherwise, delivery MUST be withheld and the reason made visible.
- **FR-032**: Each PDF MUST identify its source import timestamp and distinguish current-state data from unavailable or unsupported historical metrics.
- **FR-033**: The dashboard and PDF MUST NOT present daily burndown, sprint scope-change history, reliable committed-versus-completed or predictability trends, or historical carryover as factual when a single current-state CSV does not provide sufficient history.

#### Security, access, and operations

- **FR-034**: The dashboard MUST be hosted on an approved internal server and be limited to the Project Manager, Payment Team, and leadership/project stakeholders.
- **FR-035**: All dashboard user groups MUST have the same data visibility as specified; the authentication provider and access-group mapping remain to be confirmed.
- **FR-036**: Uploaded Jira data and generated reports MUST be protected as internal project data.
- **FR-037**: The MVP MUST NOT store Jira credentials and MUST NOT modify Jira issues.
- **FR-038**: Email delivery MUST use an IT-approved company mail relay or API.
- **FR-039**: CSV, imported data, and PDF retention, backup, and deletion MUST follow the applicable company policy; the policy and retention period remain to be confirmed.
- **FR-040**: Import failures, missing fields, stale data, and withheld reports MUST be visible and MUST NOT be represented as successful outcomes.

### Key Entities

- **Import**: A user-initiated CSV submission, including source identity, attempt time, validation outcome, and latest successful import time.
- **Issue**: A Jira work item with key, summary, project, sprint membership, issue type, status, assignee, story-point estimate, due date, update time, and available blocker information.
- **Sprint**: A sprint identified by source data, with membership and dates or goal when supplied; may represent the current sprint or a completed sprint.
- **Assignee**: A person associated with assigned issues and, only when supplied, sprint capacity.
- **Risk**: A supported risk condition associated with an issue, its reason, and the import on which it was observed.
- **Dashboard Summary**: Current-state counts and story-point measures derived from a successful import and the user's selected filters.
- **Report**: A PDF snapshot tied to a successful import, its freshness state, generation time, and delivery outcome.
- **Stakeholder Recipient**: The configured project distribution list used for weekly report delivery; exact address or list name is unresolved.

## Success Criteria

### Measurable Outcomes

- **SC-001**: A valid mapped CSV can be imported, and the latest successful import timestamp is visible in the dashboard.
- **SC-002**: An invalid CSV or one missing a configured required field is rejected with actionable feedback, and the previous successful dataset remains available unchanged.
- **SC-003**: The Executive Summary, issue breakdown, and workload view reflect the latest successful import and the selected filters.
- **SC-004**: When source fields are present, blocked, three-day stale, overdue, and unassigned issues are identifiable with their associated issue details.
- **SC-005**: Capacity risk is shown only when a usable capacity field is confirmed and available; otherwise it is explicitly unavailable.
- **SC-006**: Every summary drill-down returns the issue set matching the selected card/chart and active filters; Jira links appear only when their required values are configured.
- **SC-007**: A Friday PDF is delivered only when the latest successful import is at most one day old at report time; stale-data delivery is withheld with a visible reason.
- **SC-008**: Each generated PDF identifies its source import timestamp and does not present unsupported historical metrics as factual.
- **SC-009**: Dashboard operation and report generation do not modify Jira issues.
- **SC-010**: Import, notification, and report failures are surfaced as failures and are not reported as successful completion.

## Assumptions

- The primary user is the Project Manager; Payment Team members and leadership/project stakeholders are viewers.
- All permitted viewers see the same issue-level data.
- A standard Jira CSV export is the MVP's source of data; no live Jira integration is available.
- “Three days” for stale work and “one day” for report freshness are intended as elapsed-time thresholds, but exact boundary and time-zone behavior need confirmation.
- The MVP reports current-state metrics only unless a future approved source supplies reliable history.
- Jira write operations, including issue edits, are outside this feature's scope.
- The project's technology choices are governed by `constitution.md`; this feature specification describes user-visible behavior and does not select implementation details.

## Open Questions

1. What Jira project key and board correspond to the Payment Team?
2. Can a sanitized sample CSV be provided, or can its exact headers and coverage be confirmed?
3. Which CSV fields are mandatory for accepting an import, and which may be absent with only the affected metric marked unavailable?
4. Which workflow statuses map to the board's **Done** column?
5. Which field or report provides per-person sprint capacity, and what is its format?
6. What Jira base URL should be used for issue links?
7. Which SSO provider and access-group mapping should be used?
8. Which IT-approved email delivery method and Project Manager recipient should be configured?
9. What is the project stakeholder distribution list?
10. What company retention, backup, and deletion policy applies to source CSVs, imported data, and PDFs?
11. What Friday report time and time zone should be used?
12. What constitutes a “new” risk across imports, and when should repeat alerts be sent?
13. What date/time-zone convention should govern stale and overdue risk boundaries?
14. If historical burndown, scope changes, committed-versus-completed trends, predictability, or reliable carryover are required later, what approved source will provide sufficient history?
