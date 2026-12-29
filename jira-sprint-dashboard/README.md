# Jira Sprint Dashboard Prototype

This directory contains the local-only Jira Sprint Dashboard prototype. It is
not the complete Jira/Confluence automation project.

## Recommended Backend Libraries

Selections below were checked on 2026-12-29 against Node.js 24.21.0 and
PostgreSQL 15. Exact versions are recorded in the backend manifest.

| Purpose | Package | License | Compatibility and rationale |
|---|---|---|---|
| CSV parsing | `csv-parse` 7.0.3 | MIT | Provides a Node stream API and callback/synchronous alternatives; supports quoted values, delimiters, escaping, and line-break discovery. Its documentation states support for Node 7.6+, so Node 24.21.0 is within its documented runtime range. |
| PDF generation | `pdfkit` 0.21.0 | MIT | Generates PDFs in Node and can pipe output to a response stream, matching the on-demand download flow. Its package metadata does not declare a Node engine range; verify it with Node 24.21.0 in the implementation tests. |
| PostgreSQL access | `pg` 8.23.1 | MIT | `node-postgres` supports current/LTS Node releases including Node 24 and PostgreSQL versions including 15. The package declares Node `>=16.0.0`. Use parameterized queries and transactions for atomic dataset replacement. |
| PostgreSQL migrations | `node-pg-migrate` 9.0.1 | MIT | Provides PostgreSQL schema migration management and declares Node `>=20.11.0`. Its `pg` peer dependency allows versions `>=4.3.0 <9.0.0`, which includes `pg` 8.23.1. Use reviewable migrations for schema changes. |

Keep backend data and report dependencies in the backend only. The frontend
must not connect directly to PostgreSQL.

## Compatibility and Installation Notes

- Node.js 24.21.0 is the prototype runtime. `pg` and `node-pg-migrate` declare
  compatible engine ranges; `csv-parse` documents Node 7.6+ support. PDFKit
  does not publish an `engines` field, so its Node 24.21.0 compatibility must
  be verified by the project's tests after installation.
- Direct dependency versions are pinned in the package manifests. Review
  transitive dependencies and keep both generated lockfiles in source control.
- Do not add an ORM for this prototype; use `pg` with parameterized SQL and
  transactions, plus `node-pg-migrate` for schema migrations.

## Local API Startup

Requires Node.js 24.21.x and Docker with the Compose plugin. Install the pinned
backend and frontend dependencies once:

```powershell
npm.cmd --prefix backend ci
npm.cmd --prefix frontend ci
```

From PowerShell in this directory, set a disposable local-only database
password and start PostgreSQL:

```powershell
$env:POSTGRES_PASSWORD = "local-development-only"
docker compose up -d
```

In the same PowerShell session, configure the backend connection, apply
migrations, and start the API:

```powershell
$env:DATABASE_URL = "postgresql://jira_dashboard:local-development-only@127.0.0.1:5432/jira_dashboard"
npm.cmd --prefix backend run migrate:up
npm.cmd --prefix backend start
```

The API binds to `127.0.0.1`; `GET http://127.0.0.1:3000/api/health` returns
`200` only when PostgreSQL accepts a readiness query and `503` when it does
not. To stop PostgreSQL, run `docker compose down` (the local database volume
is retained). To permanently remove the local database volume and its imported
synthetic dataset and metadata, run `docker compose down --volumes` from this
directory.

In another PowerShell session, start the Vite frontend:

```powershell
npm.cmd --prefix frontend run dev
```

Open `http://127.0.0.1:5173`. The development server proxies `/api` requests
to the loopback backend at `http://127.0.0.1:3000`.

## CSV Import Contract

Import a sanitized or synthetic CSV through the dashboard. The upload is
limited to 10 MB and 10,000 data rows; raw upload bytes are parsed in memory
and are not stored. Header matching trims surrounding whitespace and ignores
case, but does not support aliases. Required columns are:

```text
Issue Key, Summary, Project, Sprint, Sprint State, Issue Type, Status
```

Optional columns are:

```text
Assignee, Story Points, Due Date, Updated, Blocked, Sprint Start, Sprint End, Sprint Goal
```

`Sprint State` accepts `Active` or `Closed`. Dates use `YYYY-MM-DD`;
`Updated` is an ISO 8601 timestamp with a timezone; `Story Points` is
non-negative; and `Blocked` accepts `true` or `false`. A blank Assignee means
unassigned only when that column exists. Missing or invalid optional values
remain unavailable and generate warnings. A successful import atomically
replaces the latest normalized dataset; a rejected import preserves it.

To enable optional read-only issue links, configure `VITE_JIRA_BASE_URL` for
the frontend with the Jira site base URL (for example
`https://jira.example.test`). Links are composed only for valid issue keys and
open the issue's `/browse/<key>` page; the prototype does not call Jira APIs.

## Verification Commands

Run these commands from this directory after local dependencies are installed:

```powershell
npm.cmd --prefix backend run lint
npm.cmd --prefix backend test
$env:DATABASE_URL = "postgresql://jira_dashboard:local-development-only@127.0.0.1:5432/jira_dashboard"
$env:TEST_DATABASE_URL = $env:DATABASE_URL
npm.cmd --prefix backend run test:integration
npm.cmd --prefix frontend run lint
npm.cmd --prefix frontend test
npm.cmd --prefix frontend run build
```

The PostgreSQL integration tests use transactions and synthetic `TEST-ONLY`
records. The frontend test command currently reports that no test files exist;
the dashboard is covered by backend tests and the local manual workflow.

## Prototype Scope and Safety

- Run the web application on localhost for one Project Manager operator.
- Run PostgreSQL 15 in Docker for local development and testing.
- Use only sanitized or synthetic CSV data. Do not retain uploaded raw CSVs.
- Do not add Jira or Confluence API access, credentials, issue writes, email,
  scheduled jobs, SSO, remote access, or production hosting.
- Sprint-capacity comparison, scope-change detection/history, historical
  burndown, predictability, carryover analytics, and production deployment are
  out of scope. The dashboard labels unsupported capacity and scope-change
  metrics explicitly.
- `worker/` remains unused because scheduled processing is out of scope.

## Research Sources

- [`csv-parse` documentation](https://csv.js.org/parse/) and [npm package](https://www.npmjs.com/package/csv-parse)
- [PDFKit documentation](https://pdfkit.org/) and [npm package](https://www.npmjs.com/package/pdfkit)
- [node-postgres documentation and compatibility](https://node-postgres.com/) and [npm package](https://www.npmjs.com/package/pg)
- [`node-pg-migrate` repository and license](https://github.com/salsita/node-pg-migrate) and [npm package](https://www.npmjs.com/package/node-pg-migrate)
