import { getSprintOptions, selectCompletedSprints, selectCurrentSprint } from '../metrics/sprints.js';
import { summarizeIssues } from '../metrics/summary.js';
import { summarizeRisks } from '../risks/evaluateRisks.js';
import { toDateOnly } from '../utils/dateOnly.js';

const ISSUE_COLUMNS = `
  issue_key, summary, project, sprint_name, sprint_state, issue_type, status,
  assignee, story_points, due_date, updated_at, blocked, sprint_start, sprint_end, sprint_goal
`;

export async function loadDataset(pool) {
  const [importResult, recordsResult] = await Promise.all([
    pool.query(
      `SELECT imported_at, source_filename, optional_columns
       FROM latest_successful_import WHERE singleton_id = 1`,
    ),
    pool.query(`SELECT ${ISSUE_COLUMNS} FROM issue_sprint_records ORDER BY issue_key`),
  ]);
  return {
    latestImport: importResult.rows[0] ?? null,
    rows: recordsResult.rows,
  };
}

function matchesDirectFilters(row, parameters) {
  if (parameters.get('assignee')) {
    const requested = parameters.get('assignee');
    if (requested === '__unassigned__') {
      if (row.assignee !== '') {
        return false;
      }
    } else if (row.assignee !== requested) {
      return false;
    }
  }
  if (parameters.get('status') && row.status !== parameters.get('status')) {
    return false;
  }
  if (parameters.get('issueType') && row.issue_type !== parameters.get('issueType')) {
    return false;
  }
  return true;
}

function availableFilterValues(rows, optionalColumns) {
  return {
    assignees: optionalColumns.includes('Assignee')
      ? [...new Set(rows.map((row) => row.assignee))]
        .filter((value) => value !== null && value !== undefined)
        .map((value) => value === '' ? 'Unassigned' : value)
        .sort()
      : null,
    statuses: [...new Set(rows.map((row) => row.status))].sort(),
    issueTypes: [...new Set(rows.map((row) => row.issue_type))].sort(),
  };
}

function toIssueDto(row, issueRisk) {
  return {
    issueKey: row.issue_key,
    summary: row.summary,
    project: row.project,
    sprint: row.sprint_name,
    issueType: row.issue_type,
    status: row.status,
    assignee: row.assignee === '' ? 'Unassigned' : row.assignee,
    storyPoints: row.story_points === null ? null : Number(row.story_points),
    dueDate: toDateOnly(row.due_date),
    updated: row.updated_at,
    blocked: row.blocked,
    riskReasons: issueRisk?.reasons ?? [],
    riskStates: issueRisk?.risks ?? {},
  };
}

function freshness(importedAt, now) {
  const importedTime = new Date(importedAt).valueOf();
  const age = now.valueOf() - importedTime;
  return {
    importedAt,
    isFresh: Number.isFinite(age) && age <= 24 * 60 * 60 * 1000,
  };
}

function emptyDashboard(reason) {
  return {
    dataState: 'unavailable',
    reason,
    currentSprint: { state: 'unavailable', name: null, activeCount: 0 },
    selectedSprint: null,
    summary: null,
    riskCounts: null,
    issues: [],
    issueCount: 0,
    filters: { assignees: null, statuses: [], issueTypes: [] },
    latestImport: null,
  };
}

export async function getSprintList(pool) {
  const dataset = await loadDataset(pool);
  if (!dataset.latestImport) {
    return {
      dataState: 'unavailable',
      currentSprint: { state: 'unavailable', name: null, activeCount: 0 },
      sprints: [],
      completedSprints: [],
      latestImport: null,
    };
  }

  const sprints = getSprintOptions(dataset.rows);
  return {
    dataState: 'ready',
    currentSprint: selectCurrentSprint(sprints),
    sprints,
    completedSprints: selectCompletedSprints(sprints),
    latestImport: freshness(dataset.latestImport.imported_at, new Date()),
  };
}

export async function getDashboard(pool, parameters, now = new Date()) {
  const dataset = await loadDataset(pool);
  if (!dataset.latestImport) {
    return emptyDashboard('No successful import is available.');
  }

  const optionalColumns = dataset.latestImport.optional_columns ?? [];
  const sprints = getSprintOptions(dataset.rows);
  const currentSprint = selectCurrentSprint(sprints);
  const requestedSprint = parameters.get('sprint');
  let selectedSprint;
  if (requestedSprint) {
    selectedSprint = sprints.find((sprint) => sprint.name === requestedSprint);
    if (!selectedSprint) {
      return { error: 'The requested sprint is not in the latest successful import.' };
    }
  } else if (currentSprint.state === 'available') {
    selectedSprint = sprints.find((sprint) => sprint.name === currentSprint.name);
  }

  const sprintRows = selectedSprint
    ? dataset.rows.filter((row) => row.sprint_name === selectedSprint.name)
    : [];
  const directFiltered = sprintRows.filter((row) => matchesDirectFilters(row, parameters));
  const riskSummary = summarizeRisks(
    directFiltered,
    dataset.latestImport.imported_at,
    optionalColumns,
  );
  const riskByIssue = new Map(
    riskSummary.issueRisks.map((item) => [item.issueKey, item]),
  );

  let filteredRows = directFiltered;
  const category = parameters.get('category');
  if (category?.startsWith('status:')) {
    const selectedStatus = category.slice('status:'.length);
    filteredRows = filteredRows.filter((row) => row.status === selectedStatus);
  } else if (category?.startsWith('risk:')) {
    const selectedRisk = category.slice('risk:'.length);
    if (!['blocked', 'stale', 'overdue', 'unassigned'].includes(selectedRisk)) {
      return { error: 'Unsupported risk category.' };
    }
    filteredRows = filteredRows.filter(
      (row) => riskByIssue.get(row.issue_key)?.risks[selectedRisk].state === 'risk',
    );
  } else if (category) {
    return { error: 'Unsupported summary category.' };
  }

  const filteredRisks = summarizeRisks(
    filteredRows,
    dataset.latestImport.imported_at,
    optionalColumns,
  );
  const filteredRisksByIssue = new Map(
    filteredRisks.issueRisks.map((item) => [item.issueKey, item]),
  );
  const selectedImport = freshness(dataset.latestImport.imported_at, now);
  const issueDtos = filteredRows.map((row) =>
    toIssueDto(
      row,
      filteredRisksByIssue.get(row.issue_key),
    ),
  );

  return {
    dataState: 'ready',
    currentSprint,
    selectedSprint: selectedSprint
      ? {
        name: selectedSprint.name,
        state: selectedSprint.state,
        startDate: selectedSprint.startDate,
        endDate: selectedSprint.endDate,
        goal: selectedSprint.goal,
      }
      : null,
    summary: selectedSprint ? summarizeIssues(filteredRows, optionalColumns) : null,
    riskCounts: selectedSprint ? filteredRisks.counts : null,
    issues: issueDtos,
    issueCount: issueDtos.length,
    filters: availableFilterValues(sprintRows, optionalColumns),
    latestImport: selectedImport,
    unsupportedMetrics: {
      capacityComparison: 'not_supported',
      scopeChangeHistory: 'not_supported',
    },
  };
}
