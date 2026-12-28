- Input format: Accept a plain-language reporting or backlog request and optional constraints such as project key, board, sprint, issue type, status, assignee, priority, labels, components, fix versions, due dates, update timestamps, story points, blocker state, team, and reporting period.
- Processing steps:
  + Confirm whether the request needs issues, a sprint backlog, changed issues, overdue work, blocked work, stale work, unassigned work, status counts, assignee workload, or recent completed work.
  + Start with explicit Jira project, board, sprint, and issue-key values supplied by the request.
  + Treat confirmed Done-column status mappings, sprint boundaries, stale thresholds, and completion status as required configuration rather than assumptions.
  + Use Jira JQL field names and operators that match Jira Cloud or the specified Jira deployment.
  + Combine filters with `AND`; use `OR` inside explicit parenthesized groups only.
  + Add ordering with `ORDER BY` only when ranking or stable report output is requested or when the input provides a natural sort field.
  + Add bounded date ranges for reporting periods and use ISO-style dates such as `YYYY-MM-DD` when confirmed or easily determined from the request.
  + Include an assignee absence check such as `assignee is EMPTY` only for explicit unassigned queries.
  + Use a blocked or risk condition only from a confirmed blocker field or equivalent; otherwise label blocker filtering unavailable.
  + Include pagination or result-limit guidance only when the Jira environment or API workflow requires it.
  + Produce the primary JQL query and a short explanation of each clause.
  + Provide safe alternative queries for missing or configurable fields, with an explicit note that the field or mapping must be confirmed.
- Output format: Return a Markdown block with the JQL query in a fenced `jql` code block.
- Follow the query with:
  + `Purpose`
  + `Scope`
  + `Unconfirmed inputs`
  + `Limitations`
- Use `Purpose` to state the requested report or backlog subset.
- Use `Scope` to list the project, sprint, period, status, assignee, and other included filters.
- Use `Unconfirmed inputs` to list missing project keys, statuses, sprint names, Done mappings, blocker fields, custom-field IDs, or date boundaries.
- Use `Limitations` to describe fields or behavior that cannot be represented until Jira configuration is confirmed.
- Constraints:
  + Do not invent project keys, sprint names, board IDs, status mappings, custom-field IDs, users, capacity fields, or date boundaries.
  + Do not produce a JQL query that claims a completion, stale, overdue, blocked, capacity, or historical metric when the supporting Jira configuration is unavailable.
  + Do not use `resolution = Done` as a completion mapping unless the request confirms it as the board's completion rule.
  + Do not generate queries that modify Jira data.
  + Preserve the user's requested scope and explain any fallback or omitted condition.
  + Mark unavailable historical or capacity criteria as unavailable rather than substituting approximate values.
