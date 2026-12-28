- Input format: Accept raw sprint backlog items as Jira API issue objects, Jira CSV rows, Markdown/JSON issue lists, or plain issue records containing issue key and at least one of summary, status, assignee, issue type, sprint, story points, due date, update timestamp, or blocker state.
- Processing steps:
  + Validate the sprint scope and identify each distinct sprint represented by the input.
  + Normalize issue keys, status names, assignee names, issue types, sprint values, story-point estimates, due dates, timestamps, and blocker indicators.
  + Include all issue types assigned to the sprint.
  + Group issues by assignee and status for counts and workload totals.
  + Total story points only from numeric estimates that are available; explicitly state `Unavailable` when estimates are missing or invalid.
  + Count issues with missing or explicit unassigned assignee separately and mark them as unassigned.
  + Identify blocked, stale, overdue, and unassigned risks only when the required values and configured thresholds are available.
  + Use the configured 3-day stale threshold and boundary rules consistently.
  + Do not infer capacity or historical metrics without a confirmed capacity field or reliable baseline.
  + Aggregate duplicate issue records by issue key and preserve one canonical summary record.
  + Recalculate totals and groupings from the complete validated input rather than adding values from preexisting summaries.
- Output format: Return a Markdown sprint summary table and supporting aggregate sections.
- Use a sprint overview table with `Sprint`, `Issue Count`, `Completed Issue Count`, `Story Points`, `Completed Story Points`, `Data State` as applicable.
- Use a status summary table with `Status`, `Issue Count`, `Story Points`.
- Use an assignee workload table with `Assignee`, `Issue Count`, `Story Points`, `Blocked`, `Stale`, `Overdue`, `Unassigned`.
- Use an issue detail table with `Key`, `Summary`, `Type`, `Status`, `Assignee`, `Story Points`, `Due Date`, `Updated`, `Risks`.
- For unavailable or unsupported historical metrics, state `Unavailable` or `Not supported` instead of displaying zero or invented comparisons.
- Separate current-state metrics from unavailable historical metrics in separate output sections.
- Constraints:
  + Do not show burndown, scope change, committed-versus-completed, predictability, capacity risk, or reliable carryover metrics from a single current-state dataset.
  + Do not expose credentials or sensitive uploaded-data details.
  + Do not modify Jira and do not present a read-only summary as a Jira workflow action.
  + Keep zero-result filters usable and show zero only for confirmed matching issue counts, never for unavailable estimates or unsupported metrics.
  + Preserve source names, issue keys, dates, owners, statuses, and metrics supplied by the input.
  + Do not invent sprint dates, goals, completion mappings, issue counts, totals, or unavailable field values.
