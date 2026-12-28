- Input format: Accept a raw Jira REST API response containing issue objects or an issue search payload with `fields`, optionally with `startAt`, `maxResults`, `total`, `key`, `self`, `renderedFields`, and `names`.
- Preserve the requested issue scope and do not fetch or add issues that are not present in the input.
- Normalize nested Jira fields by using Jira field names or API field IDs such as `summary`, `status`, `assignee`, `issuetype`, `priority`, `sprint`, `story`, `customfield_*`, and `duedate` only when those fields exist.
- Flatten each issue into a clean summary without copying unrelated API metadata, links, internal IDs, expansion data, or raw JSON.
- Processing steps:
  + Validate that the payload is a JSON object or array and that each issue contains a usable issue key.
  + Skip malformed issue entries and report the issue position or available key instead of inventing values.
  + Extract issue key, summary, project, issue type, status, priority, assignee or explicit unassigned state, story points or unavailable state, sprint, due date or unavailable state, last-updated timestamp, and blocker indicator or equivalent.
  + Convert nested status, assignee, issue-type, priority, user, and sprint objects into readable names or keys.
  + Preserve source values, dates, timestamps, owners, and statuses when present.
  + Mark missing, unsupported, or unavailable fields explicitly; never display unavailable data as zero or as a false blocker.
  + Deduplicate repeated issue keys while retaining one clearly identified entry.
- Output format: Return Markdown by default, beginning with a short count or pagination summary and followed by an issue table or issue list.
- Use one row per issue and these columns when the fields are available: `Key`, `Summary`, `Project`, `Type`, `Status`, `Priority`, `Assignee`, `Sprint`, `Story Points`, `Due Date`, `Updated`, `Blocked`.
- Omit a column for the entire output only when that field is unsupported by the workflow; otherwise retain the column and mark unavailable values consistently.
- For a non-tabular or compact summary, use one bullet per issue with key, summary, status, assignee, and applicable risk or unavailable information.
- Constraints:
  + Do not expose Jira credentials, API tokens, authorization headers, full raw payloads, or unrelated sensitive fields.
  + Do not perform Jira write actions or imply that the generated summary changed Jira.
  + Do not infer sprint completion, issue completion, story points, due dates, assignee, blocker status, or historical metrics from missing data.
  + Keep links read-only and render them only when both a Jira base URL and issue key are available.
  + Keep output factual, concise, and stable: no filler, speculation, rankings, or invented totals.
