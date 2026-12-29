import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { once } from 'node:events';
import test from 'node:test';
import { createApp } from '../src/app.js';

const fixtureUrl = new URL('./fixtures/valid-current-and-closed.csv', import.meta.url);

function createFakePool({ failRecordInsert = false } = {}) {
  const clients = [];
  const pool = {
    clients,
    async query(sql) {
      if (sql.includes('latest_successful_import')) {
        return { rows: [] };
      }
      if (sql.includes('latest_import_attempt')) {
        return { rows: [] };
      }
      return { rows: [] };
    },
    async connect() {
      const queries = [];
      const client = {
        queries,
        async query(sql) {
          queries.push(sql);
          if (failRecordInsert && sql.includes('INSERT INTO issue_sprint_records')) {
            throw new Error('simulated database constraint failure');
          }
          if (sql.includes('RETURNING imported_at')) {
            return { rows: [{ imported_at: '2026-12-29T00:00:00.000Z' }] };
          }
          return { rows: [] };
        },
        release() {},
      };
      clients.push(client);
      return client;
    },
  };
  return pool;
}

async function startServer(pool) {
  const server = createApp({ pool }).listen(0, '127.0.0.1');
  await once(server, 'listening');
  return {
    server,
    url: `http://127.0.0.1:${server.address().port}/api/imports`,
  };
}

async function postCsv(url, body, filename = 'fixture.csv') {
  return fetch(url, {
    method: 'POST',
    headers: {
      'content-type': 'text/csv',
      'x-source-filename': filename,
    },
    body,
  });
}

function closeServer(server) {
  return new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });
}

test('manual import returns metadata for a valid CSV without retaining its bytes', async () => {
  const pool = createFakePool();
  const { server, url } = await startServer(pool);
  const csv = await readFile(fixtureUrl);

  try {
    const response = await postCsv(url, csv, '../../local/fixture.csv');
    const body = await response.json();
    assert.equal(response.status, 201);
    assert.equal(body.status, 'success');
    assert.equal(body.rowCount, 2);
    assert.equal(body.sourceFilename, 'fixture.csv');
    assert.deepEqual(body.optionalColumns, [
      'Assignee', 'Story Points', 'Due Date', 'Updated', 'Blocked',
      'Sprint Start', 'Sprint End', 'Sprint Goal',
    ]);
    assert.ok(pool.clients[0].queries.some((sql) => sql.includes('DELETE FROM issue_sprint_records')));
    assert.ok(pool.clients[0].queries.some((sql) => sql.includes('COMMIT')));
  } finally {
    await closeServer(server);
  }
});

test('invalid import returns structured validation errors without echoing CSV', async () => {
  const pool = createFakePool();
  const { server, url } = await startServer(pool);
  const csv = Buffer.from(
    'Issue Key,Summary,Project,Sprint,Sprint State,Issue Type,Status\n' +
      'TEST-ONLY-ERROR,,TEST,Iteration 14,Active,Task,To Do\n',
  );

  try {
    const response = await postCsv(url, csv);
    const body = await response.text();
    assert.equal(response.status, 400);
    assert.ok(body.includes('"column":"Summary"'));
    assert.equal(body.includes('TEST-ONLY-ERROR'), false);
    assert.equal(pool.clients.length, 1);
    assert.ok(pool.clients[0].queries.some((sql) => sql.includes('latest_import_attempt')));
    assert.equal(pool.clients[0].queries.some((sql) => sql.includes('INSERT INTO issue_sprint_records')), false);
  } finally {
    await closeServer(server);
  }
});

test('database failure rolls back dataset replacement and records a failed attempt', async () => {
  const pool = createFakePool({ failRecordInsert: true });
  const { server, url } = await startServer(pool);
  const csv = await readFile(fixtureUrl);

  try {
    const response = await postCsv(url, csv);
    const body = await response.json();
    assert.equal(response.status, 500);
    assert.match(body.message, /previous successful dataset remains unchanged/i);
    assert.ok(pool.clients[0].queries.some((sql) => sql.includes('ROLLBACK')));
    assert.ok(pool.clients[1].queries.some((sql) => sql.includes('latest_import_attempt')));
  } finally {
    await closeServer(server);
  }
});
