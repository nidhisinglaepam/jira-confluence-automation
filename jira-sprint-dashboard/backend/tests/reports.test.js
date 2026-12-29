import assert from 'node:assert/strict';
import express from 'express';
import { once } from 'node:events';
import test from 'node:test';
import { buildPdfLines, generatePdfBuffer } from '../src/reports/generatePdf.js';
import { buildSprintReport, createReportsRouter } from '../src/routes/reports.js';

const now = new Date('2026-12-29T12:00:00.000Z');

function makePool(importedAt = now, rows = []) {
  return {
    async query(sql) {
      if (sql.includes('latest_successful_import')) {
        return {
          rows: [{
            imported_at: importedAt,
            source_filename: 'synthetic.csv',
            optional_columns: ['Story Points'],
          }],
        };
      }
      if (sql.includes('FROM issue_sprint_records')) {
        return { rows };
      }
      throw new Error('Unexpected query');
    },
  };
}

function reportFixture() {
  return {
    sprint: {
      name: 'Synthetic Sprint',
      startDate: '2026-12-01',
      endDate: '2026-12-15',
      goal: 'Synthetic sprint goal',
    },
    latestImport: { importedAt: now, isFresh: true },
    summary: {
      statusCounts: { Done: 2, 'In Progress': 1 },
      availableStoryPoints: 5,
      completedStoryPoints: 3,
      estimateCoveragePercent: 66.7,
      missingEstimateCount: 1,
      completionPercent: null,
    },
    riskCounts: {
      blocked: { risk: 1, clear: 0, unavailable: 0 },
      stale: { risk: 0, clear: 0, unavailable: 1 },
      overdue: { risk: 0, clear: 1, unavailable: 0 },
      unassigned: { risk: 0, clear: 0, unavailable: 1 },
    },
  };
}

async function startReportServer(pool, generator) {
  const app = express();
  app.use('/api/reports', createReportsRouter(pool, generator));
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  return {
    server,
    url: `http://127.0.0.1:${server.address().port}/api/reports`,
  };
}

function closeServer(server) {
  return new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });
}

test('report summary contains required aggregate labels and no issue-level detail', async () => {
  const report = reportFixture();
  const lines = buildPdfLines(report);
  const content = lines.join('\n');

  assert.match(content, /Synthetic Sprint/);
  assert.match(content, /Latest successful import/);
  assert.match(content, /Issue counts by status/);
  assert.match(content, /Estimate coverage/);
  assert.match(content, /Capacity comparison: Not supported/);
  assert.match(content, /Scope-change history: Not supported/);
  assert.doesNotMatch(content, /TEST-\d+/);

  const pdf = await generatePdfBuffer(report);
  assert.equal(pdf.subarray(0, 5).toString(), '%PDF-');
});

test('report freshness permits exactly 24 hours and refuses older imports', async () => {
  const exact = await buildSprintReport(
    makePool(new Date(now.valueOf() - 24 * 60 * 60 * 1000), [{
      sprint_name: 'Synthetic Sprint',
      sprint_state: 'Closed',
      sprint_start: null,
      sprint_end: '2026-12-15',
      sprint_goal: null,
    }]),
    'Synthetic Sprint',
    now,
  );
  assert.equal(exact.report.latestImport.isFresh, true);

  const stale = await buildSprintReport(
    makePool(new Date(now.valueOf() - 24 * 60 * 60 * 1000 - 1), [{
      sprint_name: 'Synthetic Sprint',
      sprint_state: 'Closed',
      sprint_start: null,
      sprint_end: '2026-12-15',
      sprint_goal: null,
    }]),
    'Synthetic Sprint',
    now,
  );
  assert.equal(stale.statusCode, 409);
  assert.equal(stale.error.importedAt, new Date(now.valueOf() - 24 * 60 * 60 * 1000 - 1).toISOString());
});

test('report endpoint returns a PDF and surfaces generation failure', async () => {
  const pool = makePool(now, [{
    sprint_name: 'Synthetic Sprint',
    sprint_state: 'Closed',
    sprint_start: null,
    sprint_end: '2026-12-15',
    sprint_goal: null,
  }]);

  const good = await startReportServer(pool, async () => Buffer.from('%PDF-test'));
  try {
    const response = await fetch(`${good.url}?sprint=Synthetic%20Sprint`);
    assert.equal(response.status, 200);
    assert.match(response.headers.get('content-type'), /application\/pdf/);
    assert.match(response.headers.get('content-disposition'), /synthetic-sprint-summary\.pdf/i);
  } finally {
    await closeServer(good.server);
  }

  const bad = await startReportServer(pool, async () => {
    throw new Error('simulated PDF error');
  });
  try {
    const response = await fetch(`${bad.url}?sprint=Synthetic%20Sprint`);
    assert.equal(response.status, 500);
    assert.equal((await response.json()).status, 'failure');
  } finally {
    await closeServer(bad.server);
  }
});
