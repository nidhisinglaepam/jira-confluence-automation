import { TextDecoder } from 'node:util';
import { parse } from 'csv-parse/sync';

export const MAX_CSV_BYTES = 10 * 1024 * 1024;
export const MAX_DATA_ROWS = 10_000;

export const CANONICAL_COLUMNS = [
  'Issue Key',
  'Summary',
  'Project',
  'Sprint',
  'Sprint State',
  'Issue Type',
  'Status',
  'Assignee',
  'Story Points',
  'Due Date',
  'Updated',
  'Blocked',
  'Sprint Start',
  'Sprint End',
  'Sprint Goal',
];

export const REQUIRED_COLUMNS = [
  'Issue Key',
  'Summary',
  'Project',
  'Sprint',
  'Sprint State',
  'Issue Type',
  'Status',
];

export const OPTIONAL_COLUMNS = CANONICAL_COLUMNS.filter(
  (column) => !REQUIRED_COLUMNS.includes(column),
);

export class CsvInputError extends Error {
  constructor(message, errors, statusCode = 400) {
    super(message);
    this.name = 'CsvInputError';
    this.errors = errors;
    this.statusCode = statusCode;
  }
}

function inputError(message, errors, statusCode) {
  return new CsvInputError(message, errors, statusCode);
}

export function parseCsv(input) {
  const buffer = Buffer.isBuffer(input) ? input : Buffer.from(input);
  if (buffer.byteLength > MAX_CSV_BYTES) {
    throw inputError(
      'CSV exceeds the 10 MB upload limit.',
      [{ column: null, reason: 'File is larger than 10 MB.' }],
      413,
    );
  }

  let text;
  try {
    text = new TextDecoder('utf-8', { fatal: true }).decode(buffer);
  } catch {
    throw inputError(
      'CSV must use valid UTF-8 encoding.',
      [{ column: null, reason: 'Unsupported or malformed text encoding.' }],
    );
  }

  let records;
  try {
    records = parse(text, {
      bom: true,
      skip_empty_lines: true,
      relax_column_count: false,
      max_record_size: MAX_CSV_BYTES,
    });
  } catch (error) {
    throw inputError(
      'CSV could not be parsed.',
      [{
        row: Number.isInteger(error.lines) ? error.lines : null,
        column: null,
        reason: 'Malformed CSV quoting or row structure.',
      }],
    );
  }

  if (records.length === 0 || records[0].length === 0) {
    throw inputError(
      'CSV is empty or has no header row.',
      [{ row: 1, column: null, reason: 'A canonical header row is required.' }],
    );
  }

  const headerCells = records[0].map((value) => String(value).trim());
  const duplicateHeaders = [];
  const seenHeaders = new Set();
  for (const header of headerCells) {
    const normalized = header.toLocaleLowerCase('en-US');
    if (seenHeaders.has(normalized)) {
      duplicateHeaders.push(header || '(blank)');
    }
    seenHeaders.add(normalized);
  }

  if (duplicateHeaders.length > 0) {
    throw inputError(
      'CSV contains duplicate headers.',
      duplicateHeaders.map((column) => ({
        row: 1,
        column,
        reason: 'Header is duplicated after trimming and case normalization.',
      })),
    );
  }

  const canonicalByNormalizedName = new Map(
    CANONICAL_COLUMNS.map((column) => [
      column.toLocaleLowerCase('en-US'),
      column,
    ]),
  );
  const canonicalHeaders = headerCells.map((header) =>
    canonicalByNormalizedName.get(header.toLocaleLowerCase('en-US')),
  );
  const unknownHeaders = headerCells.filter(
    (header) => !canonicalByNormalizedName.has(header.toLocaleLowerCase('en-US')),
  );
  if (unknownHeaders.length > 0) {
    throw inputError(
      'CSV contains unsupported headers.',
      unknownHeaders.map((column) => ({
        row: 1,
        column,
        reason: 'Only canonical column names are supported.',
      })),
    );
  }

  const presentColumns = new Set(canonicalHeaders);
  const missingRequired = REQUIRED_COLUMNS.filter(
    (column) => !presentColumns.has(column),
  );
  if (missingRequired.length > 0) {
    throw inputError(
      'CSV is missing required columns.',
      missingRequired.map((column) => ({
        row: 1,
        column,
        reason: 'Required header is missing.',
      })),
    );
  }

  const dataRecords = records.slice(1);
  if (dataRecords.length === 0) {
    throw inputError(
      'CSV has no data rows.',
      [{ row: 2, column: null, reason: 'At least one data row is required.' }],
    );
  }
  if (dataRecords.length > MAX_DATA_ROWS) {
    throw inputError(
      'CSV exceeds the 10,000 data-row limit.',
      [{ row: MAX_DATA_ROWS + 2, column: null, reason: 'More than 10,000 data rows.' }],
      413,
    );
  }

  const rows = dataRecords.map((record) =>
    Object.fromEntries(
      canonicalHeaders.map((column, index) => [column, record[index]]),
    ),
  );

  return {
    rows,
    presentColumns: CANONICAL_COLUMNS.filter((column) =>
      presentColumns.has(column),
    ),
    optionalColumns: OPTIONAL_COLUMNS.filter((column) =>
      presentColumns.has(column),
    ),
  };
}
