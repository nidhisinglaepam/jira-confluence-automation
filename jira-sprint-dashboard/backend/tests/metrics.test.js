import assert from 'node:assert/strict';
import test from 'node:test';
import { summarizeIssues, isDoneStatus } from '../src/metrics/summary.js';
import { getSprintOptions, selectCompletedSprints, selectCurrentSprint } from '../src/metrics/sprints.js';
import { evaluateIssueRisks, summarizeRisks } from '../src/risks/evaluateRisks.js';

test('summary counts exact statuses and only exposes complete nonzero completion percentages', () => {
  const rows = [
    { status: ' done ', story_points: '3', assignee: 'Synthetic User' },
    { status: 'Done', story_points: null, assignee: '' },
    { status: 'In Progress', story_points: '0', assignee: null },
  ];
  const result = summarizeIssues(rows, ['Story Points', 'Assignee']);

  assert.equal(isDoneStatus(' DONE '), true);
  assert.deepEqual({ ...result.statusCounts }, {
    ' done ': 1,
    Done: 1,
    'In Progress': 1,
  });
  assert.equal(result.availableStoryPoints, 3);
  assert.equal(result.completedStoryPoints, 3);
  assert.equal(result.missingEstimateCount, 1);
  assert.equal(result.completionPercent, null);
  assert.equal(result.workload.find((group) => group.assignee === 'Unassigned').issueCount, 1);
  assert.equal(result.workload.find((group) => group.assignee === 'Unavailable').issueCount, 1);

  const complete = summarizeIssues([
    { status: 'done', story_points: 2 },
    { status: 'To Do', story_points: 6 },
  ], ['Story Points']);
  assert.equal(complete.completionPercent, 25);

  const zeroTotal = summarizeIssues([
    { status: 'Done', story_points: 0 },
  ], ['Story Points']);
  assert.equal(zeroTotal.completionPercent, null);
});

test('sprint selection handles no active, multiple active, and recent closed sprints', () => {
  const rows = [
    { sprint_name: 'Current A', sprint_state: 'Active', sprint_end: null },
    { sprint_name: 'Current B', sprint_state: 'Active', sprint_end: null },
    { sprint_name: 'Closed older', sprint_state: 'Closed', sprint_end: '2026-12-01' },
    { sprint_name: 'Closed newer', sprint_state: 'Closed', sprint_end: '2026-12-20' },
    { sprint_name: 'Closed undated', sprint_state: 'Closed', sprint_end: null },
  ];
  const sprints = getSprintOptions(rows);
  assert.equal(selectCurrentSprint(sprints).state, 'ambiguous');
  assert.deepEqual(
    selectCompletedSprints(sprints).map((sprint) => sprint.name),
    ['Closed newer', 'Closed older'],
  );
  assert.equal(selectCurrentSprint(getSprintOptions(rows.slice(2))).state, 'unavailable');
});

test('PostgreSQL date values retain their calendar day in sprint output', () => {
  const postgresDate = new Date(2026, 11, 30);
  const sprints = getSprintOptions([{
    sprint_name: 'Synthetic dated sprint',
    sprint_state: 'Closed',
    sprint_start: postgresDate,
    sprint_end: postgresDate,
  }]);

  assert.equal(sprints[0].startDate, '2026-12-30');
  assert.equal(sprints[0].endDate, '2026-12-30');
});

test('risk rules use the exact 72-hour threshold and UTC import date', () => {
  const importedAt = new Date('2026-12-29T04:00:00.000Z');
  const exactThreshold = evaluateIssueRisks({
    updated_at: '2026-12-26T04:00:00.000Z',
    due_date: '2026-12-29',
    blocked: false,
    assignee: 'Synthetic User',
  }, importedAt, ['Updated', 'Due Date', 'Blocked', 'Assignee']);
  assert.equal(exactThreshold.stale.state, 'risk');
  assert.equal(exactThreshold.overdue.state, 'clear');
  assert.equal(exactThreshold.blocked.state, 'clear');
  assert.equal(exactThreshold.unassigned.state, 'clear');

  const olderDueDate = evaluateIssueRisks({
    updated_at: '2026-12-26T04:00:01.000Z',
    due_date: '2026-12-28',
    blocked: true,
    assignee: '',
  }, importedAt, ['Updated', 'Due Date', 'Blocked', 'Assignee']);
  assert.equal(olderDueDate.stale.state, 'clear');
  assert.equal(olderDueDate.overdue.state, 'risk');
  assert.equal(olderDueDate.blocked.state, 'risk');
  assert.equal(olderDueDate.unassigned.state, 'risk');

  const absentOptionals = evaluateIssueRisks({
    updated_at: null,
    due_date: null,
    blocked: false,
    assignee: '',
  }, importedAt, []);
  assert.ok(Object.values(absentOptionals).every((risk) => risk.state === 'unavailable'));

  const postgresDate = new Date(2026, 11, 30);
  const dateBoundary = evaluateIssueRisks({
    updated_at: '2026-12-30T11:00:00.000Z',
    due_date: postgresDate,
    blocked: false,
    assignee: 'Synthetic User',
  }, new Date('2026-12-30T12:00:00.000Z'), ['Updated', 'Due Date', 'Blocked', 'Assignee']);
  assert.equal(dateBoundary.overdue.state, 'clear');
});

test('risk summary includes issue identity and import time for supported risks', () => {
  const importedAt = '2026-12-29T04:00:00.000Z';
  const result = summarizeRisks([{
    issue_key: 'TEST-ONLY-20',
    updated_at: '2026-12-25T04:00:00.000Z',
    due_date: '2026-12-28',
    blocked: true,
    assignee: '',
  }], importedAt, ['Updated', 'Due Date', 'Blocked', 'Assignee']);

  assert.equal(result.counts.blocked.risk, 1);
  assert.equal(result.issueRisks[0].reasons.length, 4);
  assert.ok(result.issueRisks[0].reasons.every(
    (risk) => risk.issueKey === 'TEST-ONLY-20' && risk.importedAt === importedAt,
  ));
});
