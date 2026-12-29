import { useEffect, useState } from 'react';

const healthLabels = {
  checking: 'Checking local API',
  ready: 'Local API connected',
  unavailable: 'Local API unavailable',
};

const metrics = [
  {
    label: 'Current sprint',
    value: 'Unavailable',
    detail: 'Waiting for one active sprint',
    mark: '01',
  },
  {
    label: 'Recent sprints',
    value: 'Unavailable',
    detail: 'No completed sprint data yet',
    mark: '02',
  },
  {
    label: 'Issues tracked',
    value: 'Unavailable',
    detail: 'Import a CSV snapshot to begin',
    mark: '03',
  },
  {
    label: 'Data freshness',
    value: 'Unavailable',
    detail: 'No successful import recorded',
    mark: '04',
  },
];

const riskLabels = [
  ['Blocked', 'Needs the Blocked column'],
  ['Stale', 'Needs issue update timestamps'],
  ['Overdue', 'Needs due dates'],
  ['Unassigned', 'Needs the Assignee column'],
];

function App() {
  const [apiState, setApiState] = useState('checking');

  useEffect(() => {
    let active = true;

    async function checkApi() {
      try {
        const response = await fetch('/api/health', {
          headers: { Accept: 'application/json' },
        });
        const result = await response.json();

        if (
          !response.ok ||
          result.status !== 'ok' ||
          result.database !== 'ready'
        ) {
          throw new Error('The local API or database is not ready.');
        }

        if (active) {
          setApiState('ready');
        }
      } catch {
        if (active) {
          setApiState('unavailable');
        }
      }
    }

    checkApi();
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="app-shell">
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>

      <aside className="sidebar">
        <a className="brand" href="#overview" aria-label="Sprintboard overview">
          <span className="brand-mark" aria-hidden="true">S</span>
          <span className="brand-name">
            SPRINT<span>BOARD</span>
          </span>
        </a>

        <div className="workspace">
          <span className="workspace-label">WORKSPACE</span>
          <span className="workspace-name">Payment Team</span>
          <span className="workspace-caption">Local prototype</span>
        </div>

        <nav className="primary-nav" aria-label="Dashboard sections">
          <span className="nav-heading">WORKSPACE</span>
          <a className="nav-link nav-link--active" href="#overview">
            <span className="nav-glyph" aria-hidden="true">O</span>
            Overview
          </a>
          <a className="nav-link" href="#sprints">
            <span className="nav-glyph" aria-hidden="true">S</span>
            Sprint summary
          </a>
          <a className="nav-link" href="#issues">
            <span className="nav-glyph" aria-hidden="true">I</span>
            Issue explorer
          </a>
          <a className="nav-link" href="#risks">
            <span className="nav-glyph" aria-hidden="true">R</span>
            Risk snapshot
          </a>
          <a className="nav-link" href="#reports">
            <span className="nav-glyph" aria-hidden="true">P</span>
            Reports
          </a>
        </nav>

        <div className="sidebar-note">
          <span className="sidebar-note-dot" aria-hidden="true" />
          <div>
            <strong>Local and read-only</strong>
            <span>Sanitized CSV data only</span>
          </div>
        </div>
      </aside>

      <div className="main-column">
        <header className="topbar">
          <p className="breadcrumb">
            PAYMENT TEAM <span aria-hidden="true">/</span> DELIVERY
          </p>
          <div
            className={`api-status api-status--${apiState}`}
            role="status"
            aria-live="polite"
          >
            <span className="api-status-dot" aria-hidden="true" />
            {healthLabels[apiState]}
          </div>
        </header>

        <main id="main-content" className="dashboard">
          <section className="page-heading" id="overview">
            <div>
              <p className="eyebrow">SPRINT DELIVERY</p>
              <h1>Sprint overview</h1>
              <p className="page-subtitle">
                A clear view of delivery health from your latest Jira snapshot.
              </p>
            </div>
            <div className="source-chip">
              <span className="source-chip-icon" aria-hidden="true">CSV</span>
              <span>
                <strong>Manual import</strong>
                <small>Local data source</small>
              </span>
            </div>
          </section>

          <section className="welcome-panel" aria-labelledby="welcome-title">
            <div className="welcome-icon" aria-hidden="true">
              <span />
              <span />
              <span />
            </div>
            <div className="welcome-copy">
              <p className="eyebrow">READY WHEN YOU ARE</p>
              <h2 id="welcome-title">Your dashboard is ready for its first import</h2>
              <p>
                Sprint metrics will appear here after a sanitized CSV is
                imported. Until then, unavailable data stays clearly marked.
              </p>
            </div>
            <span className="welcome-tag">NO DATA IMPORTED</span>
          </section>

          <section className="metric-grid" aria-label="Sprint metrics">
            {metrics.map((metric) => (
              <article className="metric-card" key={metric.label}>
                <div className="metric-card-top">
                  <span>{metric.label}</span>
                  <span className="metric-mark" aria-hidden="true">
                    {metric.mark}
                  </span>
                </div>
                <p className="metric-value">{metric.value}</p>
                <p className="metric-detail">{metric.detail}</p>
              </article>
            ))}
          </section>

          <div className="content-grid">
            <section className="panel sprint-panel" id="sprints">
              <div className="panel-heading">
                <div>
                  <p className="eyebrow">CURRENT SPRINT</p>
                  <h2>Sprint summary</h2>
                </div>
                <span className="state-pill">Unavailable</span>
              </div>
              <div className="empty-state">
                <span className="empty-state-mark" aria-hidden="true">S</span>
                <h3>No active sprint to show</h3>
                <p>
                  Import a CSV with exactly one active sprint to see status,
                  estimate coverage, and completion details.
                </p>
              </div>
              <div className="panel-footer">
                <span>Summary values</span>
                <span>Unavailable until import</span>
              </div>
            </section>

            <section className="panel history-panel">
              <div className="panel-heading">
                <div>
                  <p className="eyebrow">RECENT HISTORY</p>
                  <h2>Completed sprints</h2>
                </div>
                <span className="history-count">0 / 3</span>
              </div>
              <div className="history-empty">
                <div className="history-lines" aria-hidden="true">
                  <span />
                  <span />
                  <span />
                </div>
                <p>Recent sprint history will appear after a CSV import.</p>
              </div>
              <div className="panel-footer">
                <span>Source</span>
                <span>Latest successful import</span>
              </div>
            </section>
          </div>

          <div className="content-grid content-grid--lower">
            <section className="panel issue-panel" id="issues">
              <div className="panel-heading">
                <div>
                  <p className="eyebrow">WORK ITEMS</p>
                  <h2>Issue explorer</h2>
                </div>
                <span className="state-pill">Waiting for data</span>
              </div>
              <p className="panel-description">
                Filter and inspect issues once the latest normalized snapshot
                is available.
              </p>
              <div className="issue-placeholder" aria-hidden="true">
                <span>ISSUE</span>
                <span>STATUS</span>
                <span>ASSIGNEE</span>
              </div>
              <div className="panel-footer">
                <span>Issue-level details</span>
                <span>Not available</span>
              </div>
            </section>

            <section className="panel risk-panel" id="risks">
              <div className="panel-heading">
                <div>
                  <p className="eyebrow">SNAPSHOT SIGNALS</p>
                  <h2>Risk indicators</h2>
                </div>
                <span className="state-pill">Unavailable</span>
              </div>
              <ul className="risk-list">
                {riskLabels.map(([label, detail], index) => (
                  <li className="risk-row" key={label}>
                    <span className={`risk-icon risk-icon--${index}`} aria-hidden="true">
                      {index + 1}
                    </span>
                    <span className="risk-copy">
                      <strong>{label}</strong>
                      <small>{detail}</small>
                    </span>
                    <span className="risk-value">--</span>
                  </li>
                ))}
              </ul>
              <div className="panel-footer">
                <span>Snapshot-based</span>
                <span>Not live Jira data</span>
              </div>
            </section>
          </div>

          <section className="import-panel" id="reports">
            <div className="import-symbol" aria-hidden="true">+</div>
            <div>
              <p className="eyebrow">NEXT STEP</p>
              <h2>Bring in a sanitized sprint snapshot</h2>
              <p>
                CSV import and on-demand reporting are being built for this
                local prototype.
              </p>
            </div>
            <button type="button" disabled>
              Import workflow coming next
            </button>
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