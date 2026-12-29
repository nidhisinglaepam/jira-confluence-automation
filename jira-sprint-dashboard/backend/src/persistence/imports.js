const RECORD_COLUMNS = [
  'issue_key',
  'summary',
  'project',
  'sprint_name',
  'sprint_state',
  'issue_type',
  'status',
  'assignee',
  'story_points',
  'due_date',
  'updated_at',
  'blocked',
  'sprint_start',
  'sprint_end',
  'sprint_goal',
];

export async function replaceSuccessfulDataset(client, {
  rows,
  optionalColumns,
  sourceFilename,
  importedAt,
}) {
  await client.query('DELETE FROM issue_sprint_records');

  const chunkSize = 400;
  for (let offset = 0; offset < rows.length; offset += chunkSize) {
    const chunk = rows.slice(offset, offset + chunkSize);
    const values = [];
    const tuples = chunk.map((row, rowIndex) => {
      const placeholders = RECORD_COLUMNS.map((column, columnIndex) => {
        values.push(row[column] ?? null);
        return `$${rowIndex * RECORD_COLUMNS.length + columnIndex + 1}`;
      });
      return `(${placeholders.join(', ')})`;
    });
    await client.query(
      `INSERT INTO issue_sprint_records (${RECORD_COLUMNS.join(', ')})
       VALUES ${tuples.join(', ')}`,
      values,
    );
  }

  const { rows: [importRecord] } = await client.query(
    `INSERT INTO latest_successful_import
      (singleton_id, imported_at, source_filename, optional_columns)
     VALUES (1, $1, $2, $3)
     ON CONFLICT (singleton_id) DO UPDATE SET
       imported_at = EXCLUDED.imported_at,
       source_filename = EXCLUDED.source_filename,
       optional_columns = EXCLUDED.optional_columns
     RETURNING imported_at`,
    [importedAt, sourceFilename, optionalColumns],
  );
  return importRecord.imported_at;
}

export async function saveImportAttempt(client, {
  attemptedAt,
  outcome,
  validationDetails,
  sourceFilename,
}) {
  await client.query(
    `INSERT INTO latest_import_attempt
      (singleton_id, attempted_at, operator_name, outcome, validation_details, source_filename)
     VALUES (1, $1, 'Local operator', $2, $3, $4)
     ON CONFLICT (singleton_id) DO UPDATE SET
       attempted_at = EXCLUDED.attempted_at,
       operator_name = EXCLUDED.operator_name,
       outcome = EXCLUDED.outcome,
       validation_details = EXCLUDED.validation_details,
       source_filename = EXCLUDED.source_filename`,
    [attemptedAt, outcome, JSON.stringify(validationDetails), sourceFilename],
  );
}

export async function persistFailedAttempt(pool, attempt) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await saveImportAttempt(client, attempt);
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

export async function persistSuccessfulImport(pool, {
  rows,
  optionalColumns,
  sourceFilename,
  warnings,
}) {
  const client = await pool.connect();
  const attemptedAt = new Date();
  try {
    await client.query('BEGIN');
    const importedAt = await replaceSuccessfulDataset(client, {
      rows,
      optionalColumns,
      sourceFilename,
      importedAt: attemptedAt,
    });
    await saveImportAttempt(client, {
      attemptedAt,
      outcome: 'success',
      validationDetails: { errors: [], warnings },
      sourceFilename,
    });
    await client.query('COMMIT');
    return importedAt;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}
