import assert from 'node:assert/strict';
import { once } from 'node:events';
import test from 'node:test';
import { createApp } from '../src/app.js';

async function startServer(pool) {
  const server = createApp({ pool }).listen(0, '127.0.0.1');
  await once(server, 'listening');
  return {
    server,
    url: `http://127.0.0.1:${server.address().port}/api/health`,
  };
}

function closeServer(server) {
  return new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });
}

test('health endpoint reports database readiness', async () => {
  const { server, url } = await startServer({
    query: async (sql) => {
      assert.equal(sql, 'SELECT 1');
    },
  });

  try {
    const response = await fetch(url);
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), {
      status: 'ok',
      database: 'ready',
    });
  } finally {
    await closeServer(server);
  }
});

test('health endpoint reports database failure without leaking details', async () => {
  const { server, url } = await startServer({
    query: async () => {
      throw new Error('private connection detail');
    },
  });

  try {
    const response = await fetch(url);
    const body = await response.text();
    assert.equal(response.status, 503);
    assert.deepEqual(JSON.parse(body), {
      status: 'unavailable',
      database: 'unavailable',
    });
    assert.equal(body.includes('private connection detail'), false);
  } finally {
    await closeServer(server);
  }
});
