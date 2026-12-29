# Jira Sprint Dashboard Implementation Backlog

## Delivery assumptions
- [ ] Phasing: use strict phases in this order: Setup, Core Features, Integration, Testing, Documentation.
- [ ] Priority: deliver CSV import and atomic validation before other MVP workstreams.
- [ ] Keep the MVP internal, read-only, and independent of Jira API access.
- [ ] Treat unresolved sample headers, capacity fields, SSO, email delivery, retention, stakeholder distribution, and report time as blocked inputs, not guessed implementation requirements.
- [ ] Mark unavailable historical metrics and capacity comparisons explicitly as unavailable; never render them as zero.

## GitHub coding agent candidates (Module 19)

Delegate bounded implementation tasks after their requirements and dependencies are settled:
- Phase 1 lint/build/test setup and application health/startup checks, once the framework and runtime are chosen.
- CSV parsing, validation, atomic imports, and mapping tests, once the sanitized export headers and dashboard field mappings are confirmed.
- Executive summary, issue/workload views, filters, and risk calculations, once the data model and metric rules are confirmed.
- PDF rendering and freshness behavior, once report layout, storage, and retention requirements are approved.
- Focused tests and documentation for completed features with stable acceptance criteria.

Keep stakeholder decisions and environment-specific work with the project team: Jira project/board/base URL, source headers, completion status, capacity field, SSO and access groups, approved email service and recipients, retention/backup policy, report schedule/time zone, and internal production access. Do not assign tasks that need unresolved inputs, credentials, or unapproved infrastructure. Give the coding agent one self-contained issue at a time and review its changes before merging.

## Phase 1: Setup

### Repository and architecture
- [ ] Create or confirm the chosen web application, build, and package structure for an internal-server deployment. ([#1](https://github.com/nidhisinglaepam/jira-confluence-automation/issues/1))
- [ ] Define separate modules or services for Web UI, CSV import/validation, metrics/risk calculation, report generation, notifications/scheduling, and persistence.
- [ ] Add environment-based configuration for application data paths, Jira base URL, mail settings, stakeholder recipients, retention, time zone, and report schedule.
- [ ] Configure development, test, staging, and internal production environments using least-privilege access.
- [ ] Add linting, formatting, type checking or compilation checks, and a standard test command.
- [ ] Add application health and startup checks.

### Data model
- [ ] Define persistent models for imported datasets, import metadata, issues, sprint membership, assignees, and current import status.
- [ ] Store import ID, initiated-by user, import timestamp, source filename, validation status, and row/column counts.
- [ ] Define report metadata, including report timestamp, data freshness, and generation status.
- [ ] Define minimal risk state needed to deduplicate repeated risk notifications.
- [ ] Document which historical fields are supported only when a reliable source contains them.

### Security and operations foundation
- [ ] Configure authentication integration behind an application feature flag until SSO is available.
- [ ] Add authorization roles or access groups for Project Manager, Payment Team, and leadership users.
- [ ] Restrict dashboard, upload, report, and email operations to authorized users.
- [ ] Ensure uploaded CSV data and generated PDFs are stored only in approved internal locations.
- [ ] Prevent Jira credentials or API tokens from being stored or logged.
- [ ] Add redacted application logging and actionable operational error handling.

### Open dependency tasks
- [ ] Blocked: confirm the Jira project key and board.
- [ ] Blocked: obtain a sanitized sample Jira CSV and record its exact source headers.
- [ ] Blocked: confirm the Jira base URL.
- [ ] Blocked: confirm the issue status that represents completion.
- [ ] Blocked: identify the per-person sprint capacity field/report and its value format.
- [ ] Blocked: confirm the internal SSO provider and access-group mapping.
- [ ] Blocked: confirm an IT-approved email relay or API.
- [ ] Blocked: confirm the stakeholder distribution list.
- [ ] Blocked: confirm retention periods and deletion/backup behavior.
- [ ] Blocked: confirm Friday report time and time zone.

## Phase 2: Core Features

### CSV import and validation - Priority
- [ ] Add a Project Manager upload control that accepts standard Jira CSV files.
- [ ] Parse CSV files with clear handling for encodings, BOMs, delimiters, quoted values, empty values, and malformed rows. (Approach 3)
- [ ] Define a configurable source-header mapping from Jira export columns to dashboard fields. (Approach 3)
- [ ] Capture header aliases and show the unmapped source header and required dashboard field for each unresolved mapping. (Approach 2)
- [ ] Validate mandatory issue fields: issue key, summary, project, sprint membership, issue type, status, assignee or explicit unassigned state, story-point estimate or unavailable state, due date or unavailable state, last-updated timestamp, and blocker indicator or equivalent. (Approach 3)
- [ ] Validate required field formats, including Jira issue keys, dates/timestamps, sprint values, and numeric story points. (Approach 3)
- [ ] Report row-level and column-level validation errors in an actionable error summary. (Approach 3)
- [ ] Reject an entire import if required structural fields or configured required fields are missing.
- [ ] Keep the current valid dashboard dataset intact when an import fails.
- [ ] Commit a successful import atomically, including issues, import metadata, and sprint/assignee derived data. (Approach 3)
- [ ] Record and prominently display the latest successful import timestamp and source filename.
- [ ] Display stale-data status based on the latest import age.
- [ ] Support the current sprint and up to three recent completed sprints when reliable sprint data is present.
- [ ] Add an import history view limited to metadata and status required by retention policy.

### Header mapping
- [ ] Add an initial mapping configuration covering the confirmed sanitized sample export.
- [ ] Allow the import configuration to mark a field unavailable rather than guessing or fabricating a value.
- [ ] Add a mapping test that validates the current configuration against a representative CSV fixture.
- [ ] For missing required fields, mark the affected metric unavailable and show the missing-field explanation.
- [ ] Add unit coverage for duplicate headers, extra headers, missing headers, and unknown header values. (Approach 3)

### Executive summary
- [ ] Implement the default Executive Summary view for the current sprint.
- [ ] Show sprint name, sprint dates, goal when present, import timestamp, and data-freshness state.
- [ ] Show current-state issue count and total/completed story points only when estimates are available.
- [ ] Show issue counts grouped by workflow status.
- [ ] Implement completion classification from the confirmed board Done-column mapping.
- [ ] Show current risk counts for blocked, stale, overdue, and unassigned issues.
- [ ] Show unavailable metric states rather than zero for missing or unsupported data.
- [ ] Do not show burndown, scope-change, committed-versus-completed, predictability, or reliable carryover metrics from a single current-state CSV.

### Issue and workload views
- [ ] Build an issue table with issue key, summary, project, sprint, issue type, status, assignee, story points, due date, last update, blocker state, and risk indicators.
- [ ] Add sprint, assignee, status, and issue type filters.
- [ ] Ensure all filter combinations return the matching issue set and aggregate cards/charts consistently. (Approach 3)
- [ ] Implement story-point workload totals by assignee. (Approach 3)
- [ ] Include all issue types assigned to the sprint.
- [ ] Drill from summary cards/charts into the matching issue list.
- [ ] Render Jira issue links only when a Jira base URL and issue key are available.
- [ ] Keep Jira links read-only and ensure no dashboard action modifies Jira.
- [ ] Keep the view usable for zero-result filters and missing assignee/story-point values.

### Risk calculations
- [ ] Implement blocked-risk detection from the blocker field or its confirmed equivalent.
- [ ] Implement stale-risk detection using the configured 3-day threshold.
- [ ] Implement overdue-risk detection for due dates before the current date.
- [ ] Implement unassigned-risk detection for issues with no assignee.
- [ ] Implement work-added-after-sprint-start detection only with a reliable sprint-start baseline.
- [ ] Implement per-person over-capacity detection only after a usable capacity field and value format are confirmed.
- [ ] Mark capacity risk unavailable while capacity data is absent or unusable.
- [ ] Record risk details on each issue and expose a human-readable risk reason.
- [ ] Recalculate risks from the current imported dataset after every successful import. (Approach 3)

### PDF report
- [ ] Create a report data model based on the same validated import and metrics shown by the dashboard.
- [ ] Render a Friday report with Executive Summary, issue/status/workload/risk information, and issue-level detail where approved. (Approach 3)
- [ ] Display the latest successful import timestamp and report data-freshness state.
- [ ] Label current-state metrics separately from unavailable historical metrics.
- [ ] Add a PDF download endpoint or button for authorized users.
- [ ] Store generated PDFs using an internal approved retention location.
- [ ] Prevent PDF generation or delivery from using stale data older than one day.

## Phase 3: Integration

### Import integration
- [ ] Add a user-initiated upload workflow with progress, success, and failure states.
- [ ] Surface import validation errors without exposing the full uploaded file or sensitive system details.
- [ ] Refresh dashboard data from the newly committed import after success.
- [ ] Add an audit entry for each upload attempt, success, and rejection.
- [ ] Add protected file-size and format limits.

### Metrics and dashboard integration
- [ ] Wire Executive Summary cards to persisted metrics derived from the latest successful import.
- [ ] Ensure filters affect summary, chart, workload, risk, and issue-list views consistently.
- [ ] Add navigation for current and recent completed sprint views.
- [ ] Add unavailable-data placeholders for missing fields and unsupported historical metrics.

### Risk notification integration
- [ ] Add an integration abstraction for IT-approved email delivery.
- [ ] Configure the Project Manager recipient from approved application settings.
- [ ] After a successful import, compare newly detected risks with prior risk state. (Approach 3)
- [ ] Send a risk email only when a new risk is detected.
- [ ] Include a concise list of risk type, issue key, summary, and dashboard action link in the email.
- [ ] State clearly that the alert is generated after an import and not real-time monitoring.
- [ ] Do not send an alert for a failed import or a dataset with no newly detected risk.
- [ ] Log delivery, acceptance, rejection, and retry status without exposing Jira data unnecessarily.

### Scheduling and report integration
- [ ] Implement a Friday scheduler using the confirmed report time and time zone.
- [ ] Check the latest successful import timestamp immediately before report generation.
- [ ] Generate and make downloadable the report only when the latest import is no more than one day old.
- [ ] Withhold and log report delivery when data is stale.
- [ ] Show a visible in-dashboard reason when Friday report delivery is withheld.
- [ ] Email the generated PDF to the confirmed stakeholder distribution list.
- [ ] Support a manual authenticated report-generation action for operational testing and on-demand review.
- [ ] Prevent duplicate report delivery from scheduler retries.

### Security, freshness, and operations integration
- [ ] Integrate SSO/provider configuration once the provider and access groups are confirmed.
- [ ] Enforce internal-server network and application access controls.
- [ ] Apply retention and deletion rules to CSV files, imported records, risk state, and PDFs. (Approach 3)
- [ ] Add backup/restore behavior approved by the operations owner.
- [ ] Add operational alerts for scheduler failure, email failure, PDF failure, and persistence failure.

## Phase 4: Testing

### Import validation tests
- [ ] Test successful upload and timestamp visibility with a representative valid CSV fixture.
- [ ] Test missing mandatory headers and each affected dashboard metric state. (Approach 3)
- [ ] Test invalid required values and malformed or extra CSV rows. (Approach 3)
- [ ] Test duplicate headers, encoding issues, BOMs, quotes, and delimiter edge cases. (Approach 3)
- [ ] Test failed import atomicity so valid dashboard data remains unchanged. (Approach 3)
- [ ] Test header mapping for every confirmed Jira export field. (Approach 3)
- [ ] Test current sprint and up to three completed sprints when data is available.

### Dashboard and calculation tests
- [ ] Test Executive Summary totals and status counts against known fixtures. (Approach 3)
- [ ] Test story-point totals by assignee and all issue-type inclusion. (Approach 3)
- [ ] Test sprint, assignee, status, and issue-type filters independently and together. (Approach 3)
- [ ] Test drill-down from every summary card or chart into the matching issue list.
- [ ] Test blocked, stale, overdue, and unassigned risk rules. (Approach 3)
- [ ] Test exactly the 3-day stale boundary and due-date boundary.
- [ ] Test unavailable capacity, estimates, due dates, updates, and historical metrics.
- [ ] Test Jira links with and without a configured base URL.
- [ ] Test that no dashboard action sends a Jira modification request.

### Reporting tests
- [ ] Test PDF content for current-state metrics and import timestamp. (Approach 3)
- [ ] Test PDF display of unavailable historical metrics.
- [ ] Test PDF download for authorized users.
- [ ] Test the one-day freshness boundary.
- [ ] Test report generation and delivery with fresh data.
- [ ] Test report withholding with stale data.
- [ ] Test no duplicate Friday report delivery after retry.
- [ ] Test that failed PDF/report generation is visible to operations and/or users.

### Notification tests
- [ ] Test risk email delivery after a successful import detects a new risk. (Approach 3)
- [ ] Test no email for unchanged or previously detected risks.
- [ ] Test no email for failed imports.
- [ ] Test email recipient configuration and missing-recipient handling.
- [ ] Test mail relay/API error logging and retry behavior.

### Security and operations tests
- [ ] Test access for Project Manager, Payment Team, and stakeholder roles.
- [ ] Test unauthorized upload, report download, and administrative operations.
- [ ] Test internal data is not exposed in logs or browser/network responses.
- [ ] Test CSV/PDF cleanup according to the approved retention policy.
- [ ] Test backup and restore of validated data and import metadata.
- [ ] Run dependency and application security checks.

### Acceptance testing
- [ ] Verify acceptance criterion 1: valid upload succeeds and timestamp is visible.
- [ ] Verify acceptance criterion 2: invalid CSV is rejected and existing data remains intact.
- [ ] Verify acceptance criterion 3: summary and issue breakdown reflect filters and imported data.
- [ ] Verify acceptance criterion 4: issue drill-down and configured Jira links work.
- [ ] Verify acceptance criterion 5: blocked, stale, overdue, and unassigned issues are flagged.
- [ ] Verify acceptance criterion 6: capacity risk remains unavailable until configured.
- [ ] Verify acceptance criterion 7: new risk triggers email using an approved service.
- [ ] Verify acceptance criterion 8: Friday PDF is delivered only for fresh data.
- [ ] Verify acceptance criterion 9: unsupported historical metrics are not shown as factual.
- [ ] Verify acceptance criterion 10: no action modifies Jira.

## Phase 5: Documentation

### User documentation
- [ ] Document the CSV upload workflow and import prerequisites. (Approach 1)
- [ ] Document supported Jira fields and source-header mapping requirements. (Approach 1)
- [ ] Document dashboard views, filters, workload calculations, and issue drill-down. (Approach 1)
- [ ] Document risk definitions, including the 3-day stale threshold and boundary rules.
- [ ] Explain that risk notifications occur after imports and are not real-time monitoring.
- [ ] Explain which metrics are unavailable without required fields or historical data.
- [ ] Document Friday PDF access, freshness rules, and stakeholder delivery behavior.
- [ ] Document the read-only relationship with Jira and issue-link behavior.
- [ ] Create a troubleshooting guide for failed imports, missing fields, stale data, withheld reports, and email failures. (Approach 1)

### Operations documentation
- [ ] Document internal server deployment and environment configuration. (Approach 1)
- [ ] Document authentication/SSO configuration, access groups, and least-privilege roles.
- [ ] Document IT-approved mail relay/API configuration.
- [ ] Document Friday scheduler configuration and time zone.
- [ ] Document retention, backup, restore, deletion, and audit procedures. (Approach 1)
- [ ] Document monitoring, health checks, log locations, and operational alert ownership.
- [ ] Document recovery steps for failed uploads, report jobs, notification jobs, and database/persistence issues.

### Delivery documentation
- [ ] Record sample data expectations and data-quality limitations once a sanitized export is available.
- [ ] Record confirmed Jira status, sprint, project, assignee, estimate, due-date, update, and blocker mappings.
- [ ] Record capacity-field decisions and mark capacity as unavailable until confirmed.
- [ ] Update open dependencies with confirmed owners and target dates.
- [ ] Add a release checklist for internal-server deployment and stakeholder enablement.
