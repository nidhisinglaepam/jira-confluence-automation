import { toDateOnly } from '../utils/dateOnly.js';

const HOUR_MS = 60 * 60 * 1000;
const STALE_AFTER_MS = 72 * HOUR_MS;

function asDate(value) {
  if (value instanceof Date) {
    return Number.isNaN(value.valueOf()) ? null : value;
  }
  if (typeof value !== 'string' || value === '') {
    return null;
  }
  const date = new Date(value);
  return Number.isNaN(date.valueOf()) ? null : date;
}

function makeState(state, reason) {
  return { state, reason };
}

export function evaluateIssueRisks(row, importedAt, optionalColumns) {
  const present = new Set(optionalColumns);
  const importTime = asDate(importedAt);
  const importDate = importTime?.toISOString().slice(0, 10);
  const results = Object.create(null);

  if (!present.has('Updated') || !importTime || !asDate(row.updated_at)) {
    results.stale = makeState('unavailable', 'A valid Updated timestamp is unavailable.');
  } else {
    const age = importTime.valueOf() - asDate(row.updated_at).valueOf();
    results.stale = age >= STALE_AFTER_MS
      ? makeState('risk', 'No update for at least 72 elapsed hours at import time.')
      : makeState('clear', 'Updated within 72 elapsed hours of import time.');
  }

  const dueDate = toDateOnly(row.due_date);
  if (!present.has('Due Date') || !importDate || !dueDate) {
    results.overdue = makeState('unavailable', 'A valid Due Date is unavailable.');
  } else {
    results.overdue = dueDate < importDate
      ? makeState('risk', `Due date ${dueDate} is before the UTC import date ${importDate}.`)
      : makeState('clear', `Due date is not before the UTC import date ${importDate}.`);
  }

  if (!present.has('Blocked') || typeof row.blocked !== 'boolean') {
    results.blocked = makeState('unavailable', 'A valid Blocked value is unavailable.');
  } else {
    results.blocked = row.blocked
      ? makeState('risk', 'Blocked is true in the imported CSV snapshot.')
      : makeState('clear', 'Blocked is false in the imported CSV snapshot.');
  }

  if (!present.has('Assignee') || row.assignee === null || row.assignee === undefined) {
    results.unassigned = makeState('unavailable', 'Assignee is unavailable in the imported CSV.');
  } else {
    results.unassigned = row.assignee.trim() === ''
      ? makeState('risk', 'Assignee is blank in the imported CSV snapshot.')
      : makeState('clear', 'Assignee is present in the imported CSV snapshot.');
  }

  return results;
}

export function summarizeRisks(rows, importedAt, optionalColumns) {
  const counts = Object.create(null);
  const issueRisks = rows.map((row) => {
    const risks = evaluateIssueRisks(row, importedAt, optionalColumns);
    const reasons = [];
    for (const [type, result] of Object.entries(risks)) {
      const count = counts[type] ?? { risk: 0, clear: 0, unavailable: 0 };
      count[result.state] += 1;
      counts[type] = count;
      if (result.state === 'risk') {
        reasons.push({
          type,
          issueKey: row.issue_key,
          reason: result.reason,
          importedAt,
        });
      }
    }
    return { issueKey: row.issue_key, risks, reasons };
  });

  return { counts, issueRisks };
}
