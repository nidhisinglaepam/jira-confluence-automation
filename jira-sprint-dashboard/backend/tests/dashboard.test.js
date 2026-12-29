import assert from 'node:assert/strict';
import test from 'node:test';
import { getDashboard, getSprintList } from '../src/services/dashboard.js';

const importedAt = new Date('2026-12-29T04:00:00.000Z');
const rows = [
  {
    issue_key: 'TEST-ONLY-31',
    summary: 'Synthetic completed issue',
    project: 'TEST',
    sprint_name: 'Current',
    sprint_state: 'Active',
    issue_type: 'Story',
    status: 'Done',
    assignee: '',
    story_points: '3',
    due_date: '2026-12-28',
    updated_at: new Date('2026-12-25T04:00:00.000Z'),
    blocked: true,
    sprint_start: '2026-12-01',
    sprint_end: null,
    sprint_goal: 'Synthetic goal',
  },
  {
    issue_key: 'TEST-ONLY-32',
    summary: 'Synthetic open issue',
    project: 'TEST',
    sprint_name: 'Current',
    sprint_state: 'Active',
    issue_type: 'Task',
    status: 'To Do',
    assignee: 'Synthetic User',
    story_points: null,
    due_date: '2026-12-30',
    updated_at: new Date('2026-12-29T03:00:00.000Z'),
    blocked: false,
    sprint_start: '2026-12-01',
    sprint_end: null,
    sprint_goal: 'Synthetic goal',
  },
  {
    issue_key: 'TEST-ONLY-33',
    summary: 'Synthetic closed issue',
    project: 'TEST',
    sprint_name: 'Closed',
    sprint_state: 'Closed',
    issue_type: 'Bug',
    status: 'Done',
    assignee: 'Synthetic User',
    story_points: '2',
    due_date: null,
    updated_at: null,
    blocked: null,
    sprint_start: '2026-11-01',
    sprint_end: '2026-11-30',
    sprint_goal: null,
  },
];

function fakePool({ withImport = true, sourceRows = rows } = {}) {
  return {
    async query(sql) {
      if (sql.includes('latest_successful_import')) {
        return {
          rows: withImport
            ? [{
              imported_at: importedAt,
              source_filename: 'synthetic.csv',
              optional_columns: ['Assignee', 'Story Points', 'Due Date', 'Updated', 'Blocked'],
            }]
            : [],
        };
      }
      if (sql.includes('FROM issue_sprint_records')) {
        return { rows: sourceRows };
      }
      throw new Error('Unexpected query');
    },
  };
}

test('default dashboard summarizes the unique active sprint and exposes completed history', async () => {
  const result = await getDashboard(fakePool(), new URLSearchParams(), importedAt);
  assert.equal(result.dataState, 'ready');
  assert.equal(result.currentSprint.state, 'available');
  assert.equal(result.selectedSprint.name, 'Current');
  assert.equal(result.summary.issueCount, 2);
  assert.equal(result.summary.missingEstimateCount, 1);
  assert.equal(result.summary.completionPercent, null);
  assert.equal(result.issues.length, 2);
  assert.equal(result.issues[0].riskReasons[0].importedAt, importedAt);

  const sprints = await getSprintList(fakePool());
  assert.equal(sprints.completedSprints[0].name, 'Closed');
});

test('status, assignee, and selected summary categories intersect', async () => {
  const pool = fakePool();
  const byUnassigned = await getDashboard(
    pool,
    new URLSearchParams('assignee=__unassigned__&category=risk%3Ablocked'),
    importedAt,
  );
  assert.equal(byUnassigned.issueCount, 1);
  assert.equal(byUnassigned.issues[0].issueKey, 'TEST-ONLY-31');

  const emptyIntersection = await getDashboard(
    pool,
    new URLSearchParams('status=To+Do&category=status%3ADone'),
    importedAt,
  );
  assert.equal(emptyIntersection.issueCount, 0);
  assert.deepEqual(emptyIntersection.issues, []);
});

test('no successful import and invalid sprint/category are explicit', async () => {
  const empty = await getDashboard(fakePool({ withImport: false }), new URLSearchParams());
  assert.equal(empty.dataState, 'unavailable');
  assert.match(empty.reason, /no successful import/i);

  const unknownSprint = await getDashboard(
    fakePool(),
    new URLSearchParams('sprint=Missing'),
  );
  assert.ok(unknownSprint.error);

  const unknownCategory = await getDashboard(
    fakePool(),
    new URLSearchParams('category=risk%3Aunknown'),
  );
  assert.ok(unknownCategory.error);
});

test('issue detail preserves PostgreSQL date-only values', async () => {
  const postgresDate = new Date(2026, 11, 30);
  const sourceRows = [{
    issue_key: 'TEST-ONLY-DATE',
    summary: 'Synthetic date-boundary issue',
    project: 'TEST',
    sprint_name: 'Dated current',
    sprint_state: 'Active',
    issue_type: 'Task',
    status: 'To Do',
    assignee: 'Synthetic User',
    story_points: null,
    due_date: postgresDate,
    updated_at: null,
    blocked: null,
    sprint_start: postgresDate,
    sprint_end: null,
    sprint_goal: null,
  }];
  const result = await getDashboard(
    fakePool({ sourceRows }),
    new URLSearchParams(),
    importedAt,
  );

  assert.equal(result.issues[0].dueDate, '2026-12-30');
  assert.equal(result.selectedSprint.startDate, '2026-12-30');
});
