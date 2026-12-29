import { useEffect, useState } from 'react';

const riskTypes = [
  ['blocked', 'Blocked', 'Explicit Blocked=true'],
  ['stale', 'Stale', 'No update for at least 72 hours'],
  ['overdue', 'Overdue', 'Due before the UTC import date'],
  ['unassigned', 'Unassigned', 'Blank Assignee when column exists'],
];

const initialFilters = {
  assignee: '',
  status: '',
  issueType: '',
  category: '',
};

async function requestJson(url, options) {
  const response = await fetch(url, options);
  let body;
  try {
    body = await response.json();
  } catch {
    throw new Error('The local API returned an unreadable response.');
  }
  if (!response.ok) {
    throw new Error(body.message || `Request failed with HTTP ${response.status}.`);
  }
  return body;
}

function formatTime(value) {
  if (!value) {
    return 'None recorded';
  }
  const date = new Date(value);
  if (Number.isNaN(date.valueOf())) {
    return 'Unavailable';
  }
  return `${date.toLocaleString('en-GB', { timeZone: 'UTC' })} UTC`;
}

function formatMetric(value, suffix = '') {
  return value === null || value === undefined
    ? 'Unavailable'
    : `${Number.isInteger(value) ? value : Number(value).toFixed(1)}${suffix}`;
}

function jiraIssueUrl(issueKey) {
  const base = import.meta.env.VITE_JIRA_BASE_URL;
  if (!base || !/^[A-Z][A-Z0-9_]*-\d+$/i.test(issueKey)) {
    return null;
  }
  try {
    const url = new URL(base);
    if (
      !['http:', 'https:'].includes(url.protocol) ||
      url.username ||
      url.password ||
      url.search ||
      url.hash
    ) {
      return null;
    }
    url.pathname = `${url.pathname.replace(/\/+$/, '')}/browse/${encodeURIComponent(issueKey)}`;
    return url.toString();
  } catch {
    return null;
  }
}

function ImportNotice({ notice }) {
  if (!notice) {
    return null;
  }
  return (
    <div className={`import-notice import-notice--${notice.type}`} role="status" aria-live="polite">
      <strong>{notice.title}</strong>
      <span>{notice.message}</span>
      {notice.details?.slice(0, 5).map((detail, index) => (
        <small key={`${detail.row}-${detail.column}-${index}`}>
          {detail.row ? `Row ${detail.row} · ` : ''}
          {detail.column ? `${detail.column}: ` : ''}
          {detail.reason}
        </small>
      ))}
    </div>
  );
}

function App() {
  const [apiState, setApiState] = useState('checking');
  const [sprintData, setSprintData] = useState(null);
  const [importStatus, setImportStatus] = useState(null);
  const [snapshot, setSnapshot] = useState(null);
  const [selectedSprint, setSelectedSprint] = useState('');
  const [filters, setFilters] = useState(initialFilters);
  const [refreshKey, setRefreshKey] = useState(0);
  const [file, setFile] = useState(null);
  const [importBusy, setImportBusy] = useState(false);
  const [notice, setNotice] = useState(null);
  const [pageError, setPageError] = useState('');
  const [reportBusy, setReportBusy] = useState(false);

  useEffect(() => {
    let active = true;

    async function loadDashboard() {
      setPageError('');
      setApiState('checking');
      try {
        await requestJson('/api/health');
        if (!active) {
          return;
        }
        setApiState('ready');

        const [status, sprints] = await Promise.all([
          requestJson('/api/imports/status'),
          requestJson('/api/sprints'),
        ]);
        if (!active) {
          return;
        }
        setImportStatus(status);
        setSprintData(sprints);

        const chosenSprint =
          selectedSprint && sprints.sprints.some((item) => item.name === selectedSprint)
            ? selectedSprint
            : sprints.currentSprint.state === 'available'
              ? sprints.currentSprint.name
              : '';
        if (chosenSprint !== selectedSprint) {
          setSelectedSprint(chosenSprint);
        }

        const parameters = new URLSearchParams();
        if (chosenSprint) {
          parameters.set('sprint', chosenSprint);
        }
        for (const [key, value] of Object.entries(filters)) {
          if (value) {
            parameters.set(key, value);
          }
        }
        const query = parameters.toString();
        const dashboard = await requestJson(
          `/api/dashboard${query ? `?${query}` : ''}`,
        );
        if (active) {
          setSnapshot(dashboard);
        }
      } catch (error) {
        if (active) {
          setApiState('unavailable');
          setPageError(error.message);
        }
      }
    }

    loadDashboard();
    return () => {
      active = false;
    };
  }, [filters, refreshKey, selectedSprint]);

  async function submitImport(event) {
    event.preventDefault();
    const form = event.currentTarget;
    if (!file) {
      setNotice({
        type: 'error',
        title: 'Choose a CSV file',
        message: 'Select a sanitized CSV before importing.',
      });
      return;
    }

    setImportBusy(true);
    setNotice(null);
    try {
      const response = await fetch('/api/imports', {
        method: 'POST',
        headers: {
          'Content-Type': 'text/csv',
          'X-Source-Filename': file.name,
        },
        body: file,
      });
      let result;
      try {
        result = await response.json();
      } catch {
        throw new Error('The local API returned an unreadable import response.');
      }
      if (!response.ok) {
        setNotice({
          type: 'error',
          title: 'Import was not applied',
          message: result.message || `Import failed with HTTP ${response.status}.`,
          details: result.errors,
        });
      } else {
        setNotice({
          type: result.warnings.length > 0 ? 'warning' : 'success',
          title: `Imported ${result.rowCount} issue/sprint records`,
          message: result.warnings.length > 0
            ? `${result.warnings.length} optional values or columns are unavailable.`
            : `Latest successful import: ${formatTime(result.importedAt)}.`,
          details: result.warnings,
        });
        setFile(null);
        form.reset();
        setSelectedSprint('');
        setFilters(initialFilters);
      }
    } catch (error) {
      setNotice({
        type: 'error',
        title: 'Import request failed',
        message: error.message,
      });
    } finally {
      setImportBusy(false);
      setRefreshKey((key) => key + 1);
    }
  }

  async function downloadReport() {
    if (!selectedSprint) {
      return;
    }
    setReportBusy(true);
    setNotice(null);
    try {
      const response = await fetch(
        `/api/reports?sprint=${encodeURIComponent(selectedSprint)}`,
      );
      const contentType = response.headers.get('content-type')?.toLowerCase() ?? '';
      if (!response.ok) {
        let body;
        try {
          body = await response.json();
        } catch {
          throw new Error(`Report request failed with HTTP ${response.status}.`);
        }
        throw new Error(body.message || `Report request failed with HTTP ${response.status}.`);
      }
      if (!contentType.includes('application/pdf')) {
        throw new Error('The report endpoint did not return a PDF file.');
      }

      const blob = await response.blob();
      const downloadUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = downloadUrl;
      link.download = `${selectedSprint.replace(/[^a-zA-Z0-9_-]+/g, '-')}-summary.pdf`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(downloadUrl), 1000);
      setNotice({
        type: 'success',
        title: 'Report downloaded',
        message: `Aggregate PDF created for ${selectedSprint}.`,
      });
    } catch (error) {
      setNotice({
        type: 'error',
        title: 'Report was not created',
        message: error.message,
      });
    } finally {
      setReportBusy(false);
    }
  }

  function updateFilter(key, value) {
    setFilters((current) => ({ ...current, [key]: value, category: '' }));
  }

  function toggleCategory(category) {
    setFilters((current) => ({
      ...current,
      category: current.category === category ? '' : category,
    }));
  }

  const summary = snapshot?.summary;
  const importRecord = importStatus?.latestSuccessfulImport;
  const attemptedImport = importStatus?.latestAttempt;
  const completedSprints = sprintData?.completedSprints ?? [];
  const dataFreshness = snapshot?.latestImport?.isFresh === undefined
    ? 'Unavailable'
    : snapshot.latestImport.isFresh
      ? 'Fresh'
      : 'Stale';
  const currentSprintName = snapshot?.selectedSprint?.name ??
    (snapshot?.currentSprint?.state === 'ambiguous'
      ? 'Ambiguous'
      : 'Unavailable');

  return (
    <div className="app-shell">
      <a className="skip-link" href="#main-content">Skip to content</a>

      <aside className="sidebar">
        <a className="brand" href="#overview" aria-label="Sprintboard overview">
          <span className="brand-mark" aria-hidden="true">S</span>
          <span className="brand-name">SPRINT<span>BOARD</span></span>
        </a>
        <div className="workspace">
          <span className="workspace-label">WORKSPACE</span>
          <span className="workspace-name">Payment Team</span>
          <span className="workspace-caption">Local prototype</span>
        </div>
        <nav className="primary-nav" aria-label="Dashboard sections">
          <span className="nav-heading">WORKSPACE</span>
          <a className="nav-link nav-link--active" href="#overview"><span className="nav-glyph" aria-hidden="true">O</span>Overview</a>
          <a className="nav-link" href="#sprints"><span className="nav-glyph" aria-hidden="true">S</span>Sprint summary</a>
          <a className="nav-link" href="#issues"><span className="nav-glyph" aria-hidden="true">I</span>Issue explorer</a>
          <a className="nav-link" href="#risks"><span className="nav-glyph" aria-hidden="true">R</span>Risk snapshot</a>
          <a className="nav-link" href="#reports"><span className="nav-glyph" aria-hidden="true">P</span>Reports and import</a>
        </nav>
        <div className="sidebar-note">
          <span className="sidebar-note-dot" aria-hidden="true" />
          <div><strong>Local and read-only</strong><span>Sanitized CSV data only</span></div>
        </div>
      </aside>

      <div className="main-column">
        <header className="topbar">
          <p className="breadcrumb">PAYMENT TEAM <span aria-hidden="true">/</span> DELIVERY</p>
          <div className={`api-status api-status--${apiState}`} role="status" aria-live="polite">
            <span className="api-status-dot" aria-hidden="true" />
            {apiState === 'ready'
              ? 'Local API connected'
              : apiState === 'checking'
                ? 'Checking local API'
                : 'Local API unavailable'}
          </div>
        </header>

        <main id="main-content" className="dashboard">
          <section className="page-heading" id="overview">
            <div>
              <p className="eyebrow">SPRINT DELIVERY</p>
              <h1>Sprint overview</h1>
              <p className="page-subtitle">A clear view of delivery health from your latest Jira snapshot.</p>
            </div>
            <div className="source-chip">
              <span className="source-chip-icon" aria-hidden="true">CSV</span>
              <span><strong>Manual import</strong><small>Local data source</small></span>
            </div>
          </section>

          {pageError && (
            <div className="import-notice import-notice--error" role="alert">
              <strong>Dashboard data is unavailable</strong>
              <span>{pageError}</span>
            </div>
          )}
          <ImportNotice notice={notice} />

          <section className="welcome-panel" aria-labelledby="welcome-title">
            <div className="welcome-icon" aria-hidden="true"><span /><span /><span /></div>
            <div className="welcome-copy">
              <p className="eyebrow">{importRecord ? 'LATEST SNAPSHOT' : 'READY WHEN YOU ARE'}</p>
              <h2 id="welcome-title">
                {importRecord
                  ? `Latest successful import: ${formatTime(importRecord.imported_at)}`
                  : 'Your dashboard is ready for its first import'}
              </h2>
              <p>
                {importRecord
                  ? `${importRecord.source_filename} · ${dataFreshness} data`
                  : 'Import a sanitized CSV to populate sprint metrics. Missing or unsupported data remains clearly marked.'}
              </p>
            </div>
            <span className="welcome-tag">
              {importRecord ? (dataFreshness === 'Fresh' ? 'FRESH SNAPSHOT' : 'STALE SNAPSHOT') : 'NO DATA IMPORTED'}
            </span>
          </section>

          <section className="metric-grid" aria-label="Sprint metrics">
            <article className="metric-card">
              <div className="metric-card-top"><span>Selected sprint</span><span className="metric-mark" aria-hidden="true">01</span></div>
              <p className="metric-value">{currentSprintName}</p>
              <p className="metric-detail">{snapshot?.selectedSprint?.state ?? 'No unique active sprint selected'}</p>
            </article>
            <article className="metric-card">
              <div className="metric-card-top"><span>Recent sprints</span><span className="metric-mark" aria-hidden="true">02</span></div>
              <p className="metric-value">{completedSprints.length > 0 ? `${completedSprints.length} / 3` : 'Unavailable'}</p>
              <p className="metric-detail">{completedSprints.length > 0 ? 'Eligible closed sprints' : 'No eligible history available'}</p>
            </article>
            <article className="metric-card">
              <div className="metric-card-top"><span>Issues in view</span><span className="metric-mark" aria-hidden="true">03</span></div>
              <p className="metric-value">{summary ? summary.issueCount : 'Unavailable'}</p>
              <p className="metric-detail">{snapshot?.issueCount === 0 && summary ? 'No issues match these filters' : 'Selected sprint and active filters'}</p>
            </article>
            <article className="metric-card">
              <div className="metric-card-top"><span>Data freshness</span><span className="metric-mark" aria-hidden="true">04</span></div>
              <p className="metric-value">{dataFreshness}</p>
              <p className="metric-detail">{importRecord ? formatTime(importRecord.imported_at) : 'No successful import recorded'}</p>
            </article>
          </section>

          <section className="panel filter-panel" aria-labelledby="filters-heading">
            <div className="panel-heading">
              <div><p className="eyebrow">EXPLORE</p><h2 id="filters-heading">Sprint and issue filters</h2></div>
              <button
                type="button"
                className="text-button"
                onClick={() => {
                  setSelectedSprint('');
                  setFilters(initialFilters);
                }}
              >
                Clear filters
              </button>
            </div>
            <div className="filter-grid">
              <label>
                Sprint
                <select
                  value={selectedSprint}
                  onChange={(event) => setSelectedSprint(event.target.value)}
                >
                  <option value="">
                    {sprintData?.currentSprint?.state === 'ambiguous'
                      ? 'Choose a sprint (multiple active)'
                      : 'No sprint selected'}
                  </option>
                  {(sprintData?.sprints ?? []).map((sprint) => (
                    <option key={sprint.name} value={sprint.name}>
                      {sprint.name} · {sprint.state}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Assignee
                <select value={filters.assignee} onChange={(event) => updateFilter('assignee', event.target.value)}>
                  <option value="">All assignees</option>
                  {(snapshot?.filters?.assignees ?? []).map((assignee) => (
                    <option key={assignee} value={assignee === 'Unassigned' ? '__unassigned__' : assignee}>
                      {assignee}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Status
                <select value={filters.status} onChange={(event) => updateFilter('status', event.target.value)}>
                  <option value="">All statuses</option>
                  {(snapshot?.filters?.statuses ?? []).map((status) => <option key={status}>{status}</option>)}
                </select>
              </label>
              <label>
                Issue type
                <select value={filters.issueType} onChange={(event) => updateFilter('issueType', event.target.value)}>
                  <option value="">All issue types</option>
                  {(snapshot?.filters?.issueTypes ?? []).map((issueType) => <option key={issueType}>{issueType}</option>)}
                </select>
              </label>
            </div>
            {filters.category && (
              <p className="active-category" role="status">
                Summary selection: {filters.category.replace(':', ' · ')}
                <button type="button" onClick={() => updateFilter('category', '')}>Remove</button>
              </p>
            )}
          </section>

          <div className="content-grid">
            <section className="panel sprint-panel" id="sprints">
              <div className="panel-heading">
                <div><p className="eyebrow">CURRENT SPRINT</p><h2>Sprint summary</h2></div>
                <span className="state-pill">{snapshot?.selectedSprint?.state ?? snapshot?.currentSprint?.state ?? 'Unavailable'}</span>
              </div>
              {!snapshot?.selectedSprint ? (
                <div className="empty-state">
                  <span className="empty-state-mark" aria-hidden="true">S</span>
                  <h3>{snapshot?.currentSprint?.state === 'ambiguous' ? 'Choose one of the active sprints' : 'No unique active sprint to show'}</h3>
                  <p>Select a sprint above or import a CSV with exactly one active sprint.</p>
                </div>
              ) : (
                <>
                  <div className="summary-meta">
                    <span>{snapshot.selectedSprint.startDate ?? 'Start unavailable'}</span>
                    <span>{snapshot.selectedSprint.endDate ?? 'End unavailable'}</span>
                    <span>{snapshot.selectedSprint.goal ?? 'Sprint goal unavailable'}</span>
                  </div>
                  <div className="status-counts" aria-label="Issue counts by status">
                    {Object.entries(summary?.statusCounts ?? {}).map(([status, count]) => (
                      <button
                        type="button"
                        key={status}
                        className={filters.category === `status:${status}` ? 'status-count status-count--selected' : 'status-count'}
                        aria-pressed={filters.category === `status:${status}`}
                        onClick={() => toggleCategory(`status:${status}`)}
                      >
                        <span>{status}</span><strong>{count}</strong>
                      </button>
                    ))}
                    {summary && Object.keys(summary.statusCounts).length === 0 && (
                      <p className="empty-inline">No issues match the active filters (0).</p>
                    )}
                  </div>
                  <div className="summary-numbers">
                    <div><span>Available story points</span><strong>{formatMetric(summary?.availableStoryPoints)}</strong></div>
                    <div><span>Completed points</span><strong>{formatMetric(summary?.completedStoryPoints)}</strong></div>
                    <div><span>Estimate coverage</span><strong>{formatMetric(summary?.estimateCoveragePercent, '%')}</strong></div>
                    <div><span>Completion</span><strong>{formatMetric(summary?.completionPercent, '%')}</strong></div>
                    <div><span>Missing estimates</span><strong>{summary?.missingEstimateCount ?? 'Unavailable'}</strong></div>
                  </div>
                  <div className="workload-list">
                    <h3>Workload by assignee</h3>
                    {summary?.workload === null || !summary?.workload ? (
                      <p className="empty-inline">Assignee data is unavailable.</p>
                    ) : summary.workload.length === 0 ? (
                      <p className="empty-inline">No workload matches the active filters.</p>
                    ) : summary.workload.map((group) => (
                      <div className="workload-row" key={group.assignee}>
                        <span>{group.assignee}</span>
                        <span>{formatMetric(group.availableStoryPoints)} points · {group.missingEstimateCount} missing</span>
                      </div>
                    ))}
                  </div>
                </>
              )}
              <div className="panel-footer">
                <span>Summary values</span>
                <span>{snapshot?.latestImport ? `Based on ${formatTime(snapshot.latestImport.importedAt)}` : 'Unavailable until import'}</span>
              </div>
            </section>

            <section className="panel history-panel">
              <div className="panel-heading">
                <div><p className="eyebrow">RECENT HISTORY</p><h2>Completed sprints</h2></div>
                <span className="history-count">{completedSprints.length > 0 ? `${completedSprints.length} / 3` : 'Unavailable'}</span>
              </div>
              {completedSprints.length === 0 ? (
                <div className="history-empty">
                  <p>{importRecord ? 'No eligible closed sprint history is available.' : 'Recent sprint history will appear after a CSV import.'}</p>
                </div>
              ) : (
                <ul className="completed-sprint-list">
                  {completedSprints.map((sprint) => (
                    <li key={sprint.name}>
                      <button type="button" onClick={() => setSelectedSprint(sprint.name)}>
                        <span><strong>{sprint.name}</strong><small>{sprint.endDate}</small></span>
                        <span>{sprint.issueCount} issues</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              <div className="panel-footer"><span>Source</span><span>Latest successful import</span></div>
            </section>
          </div>

          <div className="content-grid content-grid--lower">
            <section className="panel issue-panel" id="issues">
              <div className="panel-heading">
                <div><p className="eyebrow">WORK ITEMS</p><h2>Issue explorer</h2></div>
                <span className="state-pill">{snapshot?.issueCount ?? 'Unavailable'} issues</span>
              </div>
              {!snapshot?.selectedSprint ? (
                <p className="panel-description">Select a sprint to inspect its imported issue/sprint records.</p>
              ) : snapshot.issues.length === 0 ? (
                <div className="empty-state empty-state--short">
                  <h3>No matching issues</h3>
                  <p>0 issues match the selected sprint and active filters.</p>
                </div>
              ) : (
                <div className="table-scroll">
                  <table>
                    <thead>
                      <tr>
                        <th scope="col">Issue</th><th scope="col">Type</th><th scope="col">Status</th>
                        <th scope="col">Assignee</th><th scope="col">Points</th><th scope="col">Due</th>
                        <th scope="col">Updated (UTC)</th><th scope="col">Blocked</th><th scope="col">Risk reasons</th>
                      </tr>
                    </thead>
                    <tbody>
                      {snapshot.issues.map((issue) => {
                        const url = jiraIssueUrl(issue.issueKey);
                        const hasUnavailableRisk = Object.values(issue.riskStates ?? {}).some((risk) => risk.state === 'unavailable');
                        return (
                          <tr key={`${issue.issueKey}-${issue.sprint}`}>
                            <td>
                              {url
                                ? <a href={url} target="_blank" rel="noreferrer">{issue.issueKey}</a>
                                : <strong>{issue.issueKey}</strong>}
                              <small>{issue.summary}<br />{issue.project} · {issue.sprint}</small>
                            </td>
                            <td>{issue.issueType}</td>
                            <td>{issue.status}</td>
                            <td>{issue.assignee ?? 'Unavailable'}</td>
                            <td>{issue.storyPoints ?? 'Unavailable'}</td>
                            <td>{issue.dueDate ?? 'Unavailable'}</td>
                            <td>{formatTime(issue.updated)}</td>
                            <td>{issue.blocked === null ? 'Unavailable' : String(issue.blocked)}</td>
                            <td>
                              {issue.riskReasons.length > 0
                                ? issue.riskReasons.map((risk) => `${risk.type}: ${risk.reason}`).join('; ')
                                : hasUnavailableRisk ? 'Some checks unavailable' : 'No flagged risks'}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
              <div className="panel-footer"><span>Issue-level details</span><span>Read-only snapshot</span></div>
            </section>

            <section className="panel risk-panel" id="risks">
              <div className="panel-heading">
                <div><p className="eyebrow">SNAPSHOT SIGNALS</p><h2>Risk indicators</h2></div>
                <span className="state-pill">As of import</span>
              </div>
              <ul className="risk-list">
                {riskTypes.map(([type, label, detail], index) => {
                  const counts = snapshot?.riskCounts?.[type];
                  const value = !counts || (counts.unavailable > 0 && counts.risk === 0)
                    ? 'Unavailable'
                    : counts.unavailable > 0
                      ? `${counts.risk} flagged · ${counts.unavailable} unavailable`
                      : String(counts.risk);
                  return (
                    <li className="risk-row" key={type}>
                      <span className={`risk-icon risk-icon--${index}`} aria-hidden="true">{index + 1}</span>
                      <span className="risk-copy"><strong>{label}</strong><small>{detail}</small></span>
                      <button
                        className="risk-value"
                        type="button"
                        disabled={!counts || counts.risk === 0}
                        aria-label={`Filter to ${label} risks`}
                        aria-pressed={filters.category === `risk:${type}`}
                        onClick={() => toggleCategory(`risk:${type}`)}
                      >{value}</button>
                    </li>
                  );
                })}
              </ul>
              <div className="unsupported-metrics">
                <span>Capacity comparison</span><strong>Not supported</strong>
                <span>Scope-change history</span><strong>Not supported</strong>
              </div>
              <div className="panel-footer"><span>Snapshot-based</span><span>{snapshot?.latestImport ? formatTime(snapshot.latestImport.importedAt) : 'Not live Jira data'}</span></div>
            </section>
          </div>

          <section className="panel import-workflow" id="reports" aria-labelledby="import-title">
            <div className="panel-heading">
              <div><p className="eyebrow">LOCAL DATA WORKFLOW</p><h2 id="import-title">Import a sanitized sprint snapshot</h2></div>
              <button
                type="button"
                className="primary-button"
                disabled={!selectedSprint || !snapshot?.latestImport?.isFresh || reportBusy}
                onClick={downloadReport}
              >
                {reportBusy ? 'Generating PDF…' : 'Download sprint PDF'}
              </button>
            </div>
            <p className="panel-description">
              CSV uploads are limited to 10 MB and 10,000 rows. Uploaded bytes are parsed in memory and are not retained.
            </p>
            <form className="upload-form" onSubmit={submitImport}>
              <label className="file-input-label">
                Sanitized CSV file
                <input
                  type="file"
                  accept=".csv,text/csv"
                  onChange={(event) => setFile(event.target.files?.[0] ?? null)}
                />
              </label>
              <button type="submit" className="primary-button" disabled={importBusy || !file}>
                {importBusy ? 'Importing…' : 'Import CSV'}
              </button>
            </form>
            <div className="import-history">
              <div><span>Latest attempt</span><strong>{attemptedImport ? `${attemptedImport.outcome} · ${formatTime(attemptedImport.attempted_at)}` : 'None recorded'}</strong></div>
              <div><span>Latest successful import</span><strong>{importRecord ? formatTime(importRecord.imported_at) : 'None recorded'}</strong></div>
            </div>
            {attemptedImport?.validation_details && (
              <div className="validation-feedback" aria-label="Latest import validation feedback">
                <strong>Latest validation feedback</strong>
                {[
                  ...(attemptedImport.validation_details.errors ?? []),
                  ...(attemptedImport.validation_details.warnings ?? []),
                ].length === 0 ? (
                  <span>No validation errors or optional-data warnings.</span>
                ) : [
                  ...(attemptedImport.validation_details.errors ?? []).map((detail) => ({ ...detail, type: 'Error' })),
                  ...(attemptedImport.validation_details.warnings ?? []).map((detail) => ({ ...detail, type: 'Warning' })),
                ].slice(0, 5).map((detail, index) => (
                  <span key={`${detail.type}-${detail.row}-${detail.column}-${index}`}>
                    {detail.type}{detail.row ? ` · row ${detail.row}` : ''}
                    {detail.column ? ` · ${detail.column}` : ''}: {detail.reason}
                  </span>
                ))}
              </div>
            )}
            {importRecord?.optional_columns && (
              <p className="optional-columns">
                Optional columns available: {importRecord.optional_columns.length > 0
                  ? importRecord.optional_columns.join(', ')
                  : 'None; related metrics are unavailable.'}
              </p>
            )}
            <p className="report-availability" role="status">
              {!selectedSprint
                ? 'Select a sprint to enable PDF reporting.'
                : !snapshot?.latestImport?.isFresh
                  ? `PDF withheld because the latest successful import is older than 24 hours. Import: ${formatTime(snapshot?.latestImport?.importedAt)}.`
                  : 'PDF reporting is available for this sprint while the latest successful import is fresh.'}
            </p>
          </section>

          <footer className="dashboard-footer">
            <span>Jira Sprint Dashboard</span>
            <span>Prototype mode · No live Jira connection</span>
          </footer>
        </main>
      </div>
    </div>
  );
}

export default App;
