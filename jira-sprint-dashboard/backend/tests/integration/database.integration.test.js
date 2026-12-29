import assert from 'node:assert/strict';
import pg from 'pg';
import test from 'node:test';
import { replaceSuccessfulDataset } from '../../src/persistence/imports.js';

const { Pool } = pg;
const connectionString = process.env.TEST_DATABASE_URL;

test(
  'PostgreSQL migration creates the normalized schema and pair constraint',
  { skip: !connectionString && 'Set TEST_DATABASE_URL to run PostgreSQL integration tests.' },
  async () => {
    const pool = new Pool({ connectionString });

    try {
      const { rows } = await pool.query(`
        SELECT to_regclass('public.latest_successful_import') AS import_table,
               to_regclass('public.issue_sprint_records') AS records_table,
               to_regclass('public.latest_import_attempt') AS attempt_table
      `);
      assert.deepEqual(rows[0], {
        import_table: 'latest_successful_import',
        records_table: 'issue_sprint_records',
        attempt_table: 'latest_import_attempt',
      });

      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        await client.query('DELETE FROM latest_successful_import WHERE singleton_id = 1');
        await client.query(
          `DELETE FROM issue_sprint_records
           WHERE issue_key IN ('TEST-ONLY-1', 'TEST-ONLY-2') AND sprint_name = 'Sprint Test'`,
        );
        await client.query(
          `INSERT INTO latest_successful_import
            (singleton_id, imported_at, source_filename, optional_columns)
           VALUES (1, now(), $1, $2)`,
          ['synthetic-test.csv', ['Story Points', 'Blocked']],
        );
        const { rows: [importMetadata] } = await client.query(
          'SELECT optional_columns FROM latest_successful_import WHERE singleton_id = 1',
        );
        assert.deepEqual(importMetadata.optional_columns, ['Story Points', 'Blocked']);
        await client.query(
          `INSERT INTO issue_sprint_records
            (issue_key, summary, project, sprint_name, sprint_state, issue_type, status)
           VALUES ($1, $2, $3, $4, $5, $6, $7)`,
          ['TEST-ONLY-1', 'Synthetic fixture', 'TEST', 'Sprint Test', 'Active', 'Task', 'To Do'],
        );
        await client.query(
          `INSERT INTO issue_sprint_records
            (issue_key, summary, project, sprint_name, sprint_state, issue_type, status,
             story_points, blocked)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
          ['TEST-ONLY-2', 'Zero-value fixture', 'TEST', 'Sprint Test', 'Active', 'Task', 'To Do', 0, false],
        );

        const { rows: optionalValues } = await client.query(
          `SELECT issue_key, assignee, story_points, blocked
           FROM issue_sprint_records
           WHERE issue_key IN ('TEST-ONLY-1', 'TEST-ONLY-2')
             AND sprint_name = 'Sprint Test'
           ORDER BY issue_key`,
        );
        assert.deepEqual(optionalValues, [
          { issue_key: 'TEST-ONLY-1', assignee: null, story_points: null, blocked: null },
          { issue_key: 'TEST-ONLY-2', assignee: null, story_points: '0', blocked: false },
        ]);

        await assert.rejects(
          client.query(
            `INSERT INTO issue_sprint_records
              (issue_key, summary, project, sprint_name, sprint_state, issue_type, status)
             VALUES ($1, $2, $3, $4, $5, $6, $7)`,
            ['TEST-ONLY-1', 'Duplicate fixture', 'TEST', 'Sprint Test', 'Active', 'Task', 'To Do'],
          ),
          (error) => error.code === '23505',
        );
        await client.query('ROLLBACK');
      } finally {
        client.release();
      }
    } finally {
      await pool.end();
    }
  },
);

test(
  'dataset replacement is atomic and rolls back a failed replacement',
  { skip: !connectionString && 'Set TEST_DATABASE_URL to run PostgreSQL integration tests.' },
  async () => {
    const pool = new Pool({ connectionString });
    const client = await pool.connect();
    const first = {
      issue_key: 'TEST-ONLY-ATOMIC-1',
      summary: 'Synthetic original row',
      project: 'TEST',
      sprint_name: 'Synthetic sprint',
      sprint_state: 'Active',
      issue_type: 'Task',
      status: 'To Do',
    };

    try {
      await client.query('BEGIN');
      await replaceSuccessfulDataset(client, {
        rows: [first],
        optionalColumns: [],
        sourceFilename: 'synthetic-original.csv',
        importedAt: new Date('2026-12-29T00:00:00.000Z'),
      });
      await client.query('SAVEPOINT replacement_attempt');

      await assert.rejects(
        replaceSuccessfulDataset(client, {
          rows: [first, first],
          optionalColumns: [],
          sourceFilename: 'synthetic-duplicate.csv',
          importedAt: new Date('2026-12-29T01:00:00.000Z'),
        }),
        (error) => error.code === '23505',
      );
      await client.query('ROLLBACK TO SAVEPOINT replacement_attempt');

      const { rows } = await client.query(
        `SELECT issue_key, source_filename
         FROM issue_sprint_records
         CROSS JOIN latest_successful_import
         WHERE issue_key = $1 AND singleton_id = 1`,
        [first.issue_key],
      );
      assert.deepEqual(rows, [{
        issue_key: first.issue_key,
        source_filename: 'synthetic-original.csv',
      }]);
      await client.query('ROLLBACK');
    } finally {
      client.release();
      await pool.end();
    }
  },
);
