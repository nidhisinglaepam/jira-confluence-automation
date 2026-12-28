# Project Specification: Jira Sprint Dashboard

**Status:** Draft — requirements captured in interview  
**Product owner:** Project Manager  
**Team:** Payment Team, 15 people  
**Source system:** Jira Data Center / Server

## 1. Purpose

Provide the Project Manager with a read-only view of sprint delivery, team workload, and delivery risks. The dashboard should also support individual follow-up and provide a concise weekly PDF for project stakeholders.

## 2. Goals and users

### Goals

- See current sprint health at a glance.
- Review work and story-point workload across the 15-person team.
- Find blocked, stale, overdue, unassigned, and over-capacity work.
- Drill from summaries into the underlying issues.
- Share a weekly PDF progress report with project stakeholders.
- Compare delivery across recent sprints where the imported data supports it.

### User groups

- **Project Manager:** primary user; uploads CSV data, reviews risks, receives risk emails, and generates/reviews reports.
- **Payment Team:** may view the dashboard and issue-level details.
- **Leadership / project stakeholders:** may view the same issue-level detail and receive the weekly PDF.

All dashboard users have the same data visibility. The dashboard is read-only and must not change Jira issues.

## 3. MVP scope

### Included

- Internal web dashboard hosted on an internal server.
- Manual Jira CSV upload by the Project Manager, on demand.
- Current-state sprint summary and issue-level data.
- Story-point workload by assignee, subject to capacity data availability.
- Risk indicators and issue drill-down.
- Filters for sprint, assignee, status, and issue type.
- Risk email to the Project Manager after an upload detects a risk.
- Weekly PDF generation on Friday, available for download and email to the project stakeholder list, subject to data freshness.

### Deferred or blocked

Jira API access is unavailable and cannot currently be requested. Daily CSV snapshots are not available, and the user cannot currently provide a sanitized sample export.

The MVP must not claim to provide historically accurate versions of the following from a single current-state CSV:

- Daily burndown.
- Sprint scope-change history (issues added/removed or estimate changes after sprint start).
- Reliable committed-versus-completed or sprint-predictability trends.
- Historical carryover, unless the export contains enough reliable sprint-membership history.

These remain desired capabilities, but are blocked until a richer data source is approved and available. The MVP should instead clearly label current-state metrics and show unavailable historical metrics as unavailable, not as zero.

## 4. Functional requirements

### 4.1 Data import

1. The Project Manager can upload a standard Jira CSV export.
2. Import is user-initiated; no live polling or Jira API integration is in scope.
3. The dashboard records the import timestamp and displays it prominently.
4. The import must be validated before replacing the current dashboard data.
5. Invalid or incomplete files must produce actionable errors, including the affected column or row where possible. A failed import must not appear successful or silently replace valid data.
6. The implementation must map Jira export column names to the dashboard's required fields. Exact source headers are TBD until an export can be inspected.
7. The data set should include the current sprint and, where available, the three most recently completed sprints.

### 4.2 Required issue data

The CSV must provide, or the import configuration must map, the following fields:

- Jira issue key and summary.
- Project and sprint membership.
- Issue type.
- Workflow status.
- Assignee.
- Story-point estimate from the Jira **Story Points** field.
- Due date.
- Last-updated timestamp.
- A blocker indicator or equivalent data that can identify blocked work.

Capacity comparison also requires the per-person sprint capacity field or report selected by the user. Its name and availability in the CSV are not yet known.

If the export does not contain a required field, the affected dashboard metric must be marked unavailable and the import must explain the missing field. Do not infer historical facts from current issue values.

### 4.3 Dashboard views and calculations

- The default landing view is an **Executive Summary** for the current sprint.
- The summary should show current-state progress, total and completed story points when estimates are available, sprint dates/goal when present, and current risk counts.
- Show issue counts by workflow status.
- Show work by assignee, using story points as the workload measure.
- Include all issue types assigned to the sprint.
- Support filters for sprint, assignee, status, and issue type.
- Allow users to drill from summary cards/charts to the matching issue list, with links to Jira when a Jira base URL and issue keys are available.
- Show the current sprint and up to three recent completed sprints when their data is present.
- Do not calculate or display per-person over-capacity status until a usable capacity field is identified and present.

### 4.4 Risk rules

The dashboard must flag:

- Issues marked blocked or identified as blocked by the available export data.
- Issues with no update for **3 days**.
- Issues whose due date has passed.
- Unassigned issues.
- Work added after sprint start, if a reliable baseline is available.
- A person's assigned story points exceeding that person's sprint capacity, once the capacity field is available.

With CSV-based data, risks can only be evaluated when a CSV is imported. A risk email is sent to the Project Manager after an import detects a new risk. The alert must not imply real-time monitoring.

### 4.5 Reporting

- Generate a PDF report every Friday.
- Make the PDF downloadable from the dashboard and email it to the project stakeholder list.
- Only send the scheduled PDF if the latest CSV import is no more than **1 day old** at report time. Otherwise withhold the report.
- The PDF must identify its data import timestamp and distinguish current-state data from historical metrics.
- Email recipients are the project stakeholder list; its address or distribution-list name is TBD.

### 4.6 Data freshness and retention

- Manual CSV imports occur on demand, initiated by the Project Manager.
- The Friday report uses the most recent import, subject to the 1-day freshness rule.
- Retention of CSV files, imported data, and generated PDFs must follow company policy. The applicable policy and retention period are TBD.

## 5. Logical technical design

Implementation technology is not selected. Keep the initial design compatible with an internal-server deployment and separate these responsibilities:

1. **Web UI:** executive summary, issue tables, filters, upload workflow, import timestamp, and PDF download.
2. **Import and validation service:** parse CSV, map headers, validate required fields, report errors, and commit valid imports atomically.
3. **Metrics and risk service:** calculate current-state story-point and status summaries and evaluate the configured risk rules.
4. **Report generator:** render a PDF from the same validated data and metrics shown in the dashboard.
5. **Notification and scheduler component:** run the Friday freshness check/report delivery and send post-import risk notifications.
6. **Persistence:** store validated dashboard data, import metadata, and any minimal state required for risk deduplication and report generation, within company retention policy.

The dashboard may include Jira issue links, but it must not depend on Jira API access for its core MVP behavior.

## 6. Security and operations

- Host only on the approved internal server.
- Company SSO is recommended, but the identity provider and server integration are not confirmed.
- Limit access to the Project Manager, Payment Team, and leadership/project stakeholders.
- Protect uploaded Jira data and generated reports as internal project data.
- Do not store Jira credentials; the MVP has no Jira API integration.
- Email delivery must use an IT-approved company mail relay or API. The method is not confirmed.
- Retention, backup, and deletion behavior must comply with company policy.
- The app must make import failures, missing fields, stale data, and report withholding visible to the user.

## 7. Acceptance criteria

1. A valid CSV can be uploaded and its import timestamp is visible.
2. A CSV missing required fields is rejected with actionable errors, and existing valid dashboard data remains intact.
3. The executive summary and issue breakdown reflect the imported current-state data and selected filters.
4. Users can drill down to matching issues and follow Jira links when the base URL is configured.
5. Blocked, stale (3 days), overdue, and unassigned issues are flagged when the required fields are present.
6. Capacity risk remains unavailable until the capacity field is identified and included in the data.
7. A new detected risk triggers an email to the Project Manager after import, using an IT-approved email service.
8. The Friday PDF is generated, downloadable, and emailed to the project stakeholder list only when the latest import is at most 1 day old; otherwise delivery is withheld.
9. Historical burndown and scope-change metrics are not shown as factual until a suitable history source is available.
10. No dashboard action modifies Jira.

## 8. Open questions and dependencies

1. Identify the Jira project key and board for the Payment Team.
2. Obtain a sanitized sample CSV or confirm its exact headers and coverage.
3. Confirm the issue-status mapping that defines completion (the board's **Done** column was suggested but not confirmed).
4. Identify the Jira field/report for per-person sprint capacity and ensure its values are available to the dashboard.
5. Confirm the Jira base URL for issue links.
6. Confirm the internal SSO provider and access-group mapping.
7. Confirm an IT-approved email delivery method.
8. Provide the project stakeholder distribution list.
9. Confirm company retention policy for CSV data, imported records, and PDFs.
10. If burndown, scope-change history, committed-versus-completed trends, or reliable carryover are required in a later release, approve a data source with sufficient history (for example, daily snapshots or Jira change-history exports).
11. Confirm report-generation time on Fridays and the applicable time zone.

