import {
  OPTIONAL_COLUMNS,
  REQUIRED_COLUMNS,
  CsvInputError,
} from './parseCsv.js';

function requiredValue(record, column, rowNumber, errors) {
  const value = String(record[column] ?? '').trim();
  if (!value) {
    errors.push({
      row: rowNumber,
      column,
      reason: 'Required value must not be blank.',
    });
  }
  return value;
}

function unavailableWarning(row, column, reason) {
  return { row, column, reason };
}

function parseIsoDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return null;
  }
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isNaN(date.valueOf()) ||
    date.toISOString().slice(0, 10) !== value
    ? null
    : value;
}

function parseIsoTimestamp(value) {
  if (!/^\d{4}-\d{2}-\d{2}T.+(?:Z|[+-]\d{2}:\d{2})$/i.test(value)) {
    return null;
  }
  const timestamp = new Date(value);
  return Number.isNaN(timestamp.valueOf()) ? null : timestamp.toISOString();
}

function optionalValue(record, columns, column, rowNumber, warnings) {
  if (!columns.has(column)) {
    return null;
  }
  const raw = String(record[column] ?? '').trim();
  if (raw === '') {
    if (column !== 'Assignee') {
      warnings.push(unavailableWarning(rowNumber, column, 'Blank value is unavailable.'));
    }
    return column === 'Assignee' ? '' : null;
  }
  return raw;
}

function optionalDate(record, columns, column, rowNumber, warnings) {
  const value = optionalValue(record, columns, column, rowNumber, warnings);
  if (value === null || value === '') {
    return null;
  }
  const parsed = parseIsoDate(value);
  if (parsed === null) {
    warnings.push(unavailableWarning(rowNumber, column, 'Expected ISO date YYYY-MM-DD.'));
  }
  return parsed;
}

function optionalTimestamp(record, columns, column, rowNumber, warnings) {
  const value = optionalValue(record, columns, column, rowNumber, warnings);
  if (value === null || value === '') {
    return null;
  }
  const parsed = parseIsoTimestamp(value);
  if (parsed === null) {
    warnings.push(unavailableWarning(rowNumber, column, 'Expected ISO 8601 timestamp with timezone.'));
  }
  return parsed;
}

function normalizeOptional(record, columns, column, rowNumber, warnings) {
  const value = optionalValue(record, columns, column, rowNumber, warnings);
  if (value === null || value === '') {
    return value;
  }

  if (column === 'Story Points') {
    const numeric = Number(value);
    if (!Number.isFinite(numeric) || numeric < 0) {
      warnings.push(unavailableWarning(rowNumber, column, 'Expected a non-negative number.'));
      return null;
    }
    return numeric;
  }

  if (column === 'Blocked') {
    const normalized = value.toLocaleLowerCase('en-US');
    if (normalized === 'true') {
      return true;
    }
    if (normalized === 'false') {
      return false;
    }
    warnings.push(unavailableWarning(rowNumber, column, 'Expected true or false.'));
    return null;
  }

  return value;
}

export function validateCsv(parsed) {
  const errors = [];
  const warnings = [];
  const presentColumns = new Set(parsed.presentColumns);
  const issuePairRows = new Map();
  const rows = [];

  for (const column of OPTIONAL_COLUMNS) {
    if (!presentColumns.has(column)) {
      warnings.push({
        row: null,
        column,
        reason: 'Optional column is absent; values are unavailable.',
      });
    }
  }

  for (let index = 0; index < parsed.rows.length; index += 1) {
    const record = parsed.rows[index];
    const rowNumber = index + 2;
    const values = Object.fromEntries(
      REQUIRED_COLUMNS.map((column) => [
        column,
        requiredValue(record, column, rowNumber, errors),
      ]),
    );
    const sprintState = values['Sprint State'].toLocaleLowerCase('en-US');
    if (sprintState !== 'active' && sprintState !== 'closed') {
      errors.push({
        row: rowNumber,
        column: 'Sprint State',
        reason: 'Value must be Active or Closed.',
      });
    }

    const issueKey = values['Issue Key'];
    const sprint = values.Sprint;
    if (issueKey && sprint) {
      const pair = JSON.stringify([issueKey, sprint]);
      const previousRow = issuePairRows.get(pair);
      if (previousRow) {
        errors.push({
          row: rowNumber,
          rows: [previousRow, rowNumber],
          column: 'Issue Key/Sprint',
          reason: `Duplicate Issue Key/Sprint pair for ${issueKey}.`,
        });
      } else {
        issuePairRows.set(pair, rowNumber);
      }
    }

    const storyPointsValue = normalizeOptional(
      record, presentColumns, 'Story Points', rowNumber, warnings,
    );
    const blockedValue = normalizeOptional(
      record, presentColumns, 'Blocked', rowNumber, warnings,
    );
    rows.push({
      issue_key: issueKey,
      summary: values.Summary,
      project: values.Project,
      sprint_name: sprint,
      sprint_state: sprintState === 'active' ? 'Active' : 'Closed',
      issue_type: values['Issue Type'],
      status: values.Status,
      assignee: optionalValue(record, presentColumns, 'Assignee', rowNumber, warnings),
      story_points: storyPointsValue === '' ? null : storyPointsValue,
      due_date: optionalDate(record, presentColumns, 'Due Date', rowNumber, warnings),
      updated_at: optionalTimestamp(record, presentColumns, 'Updated', rowNumber, warnings),
      blocked: blockedValue === '' ? null : blockedValue,
      sprint_start: optionalDate(record, presentColumns, 'Sprint Start', rowNumber, warnings),
      sprint_end: optionalDate(record, presentColumns, 'Sprint End', rowNumber, warnings),
      sprint_goal: optionalValue(record, presentColumns, 'Sprint Goal', rowNumber, warnings),
    });
  }

  if (errors.length > 0) {
    throw new CsvInputError('CSV validation failed.', errors);
  }

  return {
    rows,
    warnings,
    optionalColumns: parsed.optionalColumns,
  };
}
