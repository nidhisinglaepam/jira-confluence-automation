import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { MAX_CSV_BYTES, MAX_DATA_ROWS, parseCsv } from '../src/import/parseCsv.js';
import { validateCsv } from '../src/import/validateCsv.js';

const fixtures = new URL('./fixtures/', import.meta.url);
const fixture = async (name) =>
  readFile(new URL(name, fixtures));

test('parses canonical headers independent of whitespace and case', async () => {
  const input = Buffer.from(
    ' issue key ,SUMMARY,Project,Sprint,Sprint State,Issue Type,Status\n' +
      'TEST-010,"A, quoted summary",TEST,Iteration 14,aCtIvE,Story,To Do\n',
  );
  const valid = validateCsv(parseCsv(input));
  assert.equal(valid.rows[0].summary, 'A, quoted summary');
  assert.equal(valid.rows[0].sprint_state, 'Active');
  assert.deepEqual(valid.optionalColumns, []);
});

test('rejects missing headers, invalid required values, and duplicate pairs', async () => {
  const missingHeader = await fixture('missing-required-header.csv');
  assert.throws(
    () => parseCsv(missingHeader),
    (error) => error.errors[0].column === 'Project',
  );

  const invalidRow = await fixture('invalid-required-row.csv');
  assert.throws(
    () => validateCsv(parseCsv(invalidRow)),
    (error) =>
      error.errors.some((item) => item.column === 'Summary' && item.row === 2) &&
      error.errors.some((item) => item.column === 'Sprint State'),
  );

  const duplicatePair = await fixture('duplicate-issue-sprint.csv');
  assert.throws(
    () => validateCsv(parseCsv(duplicatePair)),
    (error) => error.errors.some((item) => item.rows?.join(',') === '2,3'),
  );
});

test('preserves explicit unassigned and distinguishes missing optional fields', async () => {
  const valid = validateCsv(
    parseCsv(await fixture('valid-current-and-closed.csv')),
  );
  assert.equal(valid.rows[1].assignee, '');
  assert.equal(valid.rows[1].story_points, 0);
  assert.equal(valid.rows[1].blocked, true);

  const missing = validateCsv(
    parseCsv(await fixture('missing-optional-fields.csv')),
  );
  assert.equal(missing.rows[0].assignee, null);
  assert.equal(missing.rows[0].story_points, null);
  assert.ok(missing.warnings.some((warning) => warning.column === 'Assignee'));
});

test('invalid optional values warn and become unavailable', () => {
  const input = Buffer.from(
    'Issue Key,Summary,Project,Sprint,Sprint State,Issue Type,Status,Story Points,Due Date,Updated,Blocked\n' +
      'TEST-011,Synthetic,TEST,Iteration 14,Active,Task,To Do,-1,2026-02-30,not-a-time,unknown\n',
  );
  const result = validateCsv(parseCsv(input));
  assert.equal(result.rows[0].story_points, null);
  assert.equal(result.rows[0].due_date, null);
  assert.equal(result.rows[0].updated_at, null);
  assert.equal(result.rows[0].blocked, null);
  assert.equal(result.warnings.filter((warning) => warning.row === 2).length, 4);
});

test('rejects oversized, too many rows, duplicate headers, bad quoting, and invalid UTF-8', () => {
  assert.throws(
    () => parseCsv(Buffer.alloc(MAX_CSV_BYTES + 1)),
    (error) => error.statusCode === 413,
  );

  const row = 'TEST-012,Synthetic,TEST,Iteration 14,Active,Task,To Do\n';
  const tooManyRows = Buffer.from(
    'Issue Key,Summary,Project,Sprint,Sprint State,Issue Type,Status\n' +
      row.repeat(MAX_DATA_ROWS + 1),
  );
  assert.throws(
    () => parseCsv(tooManyRows),
    (error) => error.statusCode === 413,
  );
  assert.throws(
    () => parseCsv(Buffer.from(
      'Issue Key, issue key,Project,Sprint,Sprint State,Issue Type,Status\n',
    )),
    /duplicate headers/i,
  );
  assert.throws(
    () => parseCsv(Buffer.from(
      'Issue Key,Summary,Project,Sprint,Sprint State,Issue Type,Status\n' +
        'TEST-013,"unclosed,TEST,Iteration 14,Active,Task,To Do\n',
    )),
    /could not be parsed/i,
  );
  assert.throws(
    () => parseCsv(Buffer.from([0xc3, 0x28])),
    /valid UTF-8/i,
  );
});
