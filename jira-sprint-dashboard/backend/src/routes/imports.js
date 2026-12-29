import { Router } from 'express';
import {
  CsvInputError,
  MAX_CSV_BYTES,
  parseCsv,
} from '../import/parseCsv.js';
import { validateCsv } from '../import/validateCsv.js';
import {
  persistFailedAttempt,
  persistSuccessfulImport,
} from '../persistence/imports.js';

class UploadTooLargeError extends Error {
  constructor() {
    super('CSV exceeds the 10 MB upload limit.');
    this.name = 'UploadTooLargeError';
  }
}

function safeFilename(value) {
  const basename = String(value ?? 'upload.csv')
    .replaceAll('\\', '/')
    .split('/')
    .filter(Boolean)
    .at(-1);
  const cleaned = [...(basename || 'upload.csv')]
    .filter((character) => {
      const codePoint = character.codePointAt(0);
      return codePoint >= 0x20 && codePoint !== 0x7f;
    })
    .join('')
    .slice(0, 255);
  return cleaned || 'upload.csv';
}

function readBoundedBody(request) {
  return new Promise((resolve, reject) => {
    let size = 0;
    let settled = false;
    const chunks = [];

    request.on('data', (chunk) => {
      if (settled) {
        return;
      }
      size += chunk.length;
      if (size > MAX_CSV_BYTES) {
        settled = true;
        chunks.length = 0;
        reject(new UploadTooLargeError());
        request.resume();
        return;
      }
      chunks.push(chunk);
    });
    request.on('end', () => {
      if (!settled) {
        settled = true;
        resolve(Buffer.concat(chunks));
      }
    });
    request.on('error', (error) => {
      if (!settled) {
        settled = true;
        reject(error);
      }
    });
    request.on('aborted', () => {
      if (!settled) {
        settled = true;
        reject(new Error('Upload request was interrupted.'));
      }
    });
  });
}

async function saveFailure(pool, sourceFilename, attemptedAt, errors, warnings = []) {
  try {
    await persistFailedAttempt(pool, {
      attemptedAt,
      outcome: 'failure',
      validationDetails: { errors, warnings },
      sourceFilename,
    });
    return true;
  } catch {
    return false;
  }
}

export function createImportsRouter(pool) {
  const router = Router();

  router.get('/status', async (_request, response) => {
    try {
      const [successful, attempt] = await Promise.all([
        pool.query(
          `SELECT imported_at, source_filename, optional_columns
           FROM latest_successful_import WHERE singleton_id = 1`,
        ),
        pool.query(
          `SELECT attempted_at, operator_name, outcome, validation_details, source_filename
           FROM latest_import_attempt WHERE singleton_id = 1`,
        ),
      ]);
      response.json({
        latestSuccessfulImport: successful.rows[0] ?? null,
        latestAttempt: attempt.rows[0] ?? null,
      });
    } catch {
      response.status(503).json({
        status: 'unavailable',
        message: 'Import status is unavailable because the database cannot be reached.',
      });
    }
  });

  router.post('/', async (request, response) => {
    const sourceFilename = safeFilename(request.get('x-source-filename'));
    const attemptedAt = new Date();
    const contentType = request.get('content-type')?.split(';')[0].trim().toLowerCase();

    if (contentType !== 'text/csv' && contentType !== 'application/csv') {
      const errors = [{
        row: null,
        column: null,
        reason: 'Upload must use a text/csv or application/csv content type.',
      }];
      const saved = await saveFailure(pool, sourceFilename, attemptedAt, errors);
      response.status(saved ? 415 : 503).json({
        status: 'failure',
        message: saved ? 'Upload must be a CSV file.' : 'Import failed and attempt metadata could not be saved.',
        errors,
      });
      return;
    }

    let buffer;
    try {
      buffer = await readBoundedBody(request);
    } catch (error) {
      const oversized = error instanceof UploadTooLargeError;
      const errors = [{
        row: null,
        column: null,
        reason: oversized
          ? 'File is larger than 10 MB.'
          : 'Upload request could not be read.',
      }];
      const saved = await saveFailure(pool, sourceFilename, attemptedAt, errors);
      response.status(saved ? (oversized ? 413 : 400) : 503).json({
        status: 'failure',
        message: saved
          ? (oversized ? 'CSV exceeds the 10 MB upload limit.' : 'Upload request could not be read.')
          : 'Import failed and attempt metadata could not be saved.',
        errors,
      });
      return;
    }

    let validated;
    try {
      validated = validateCsv(parseCsv(buffer));
    } catch (error) {
      if (!(error instanceof CsvInputError)) {
        throw error;
      }
      const saved = await saveFailure(
        pool,
        sourceFilename,
        attemptedAt,
        error.errors,
      );
      response.status(saved ? error.statusCode : 503).json({
        status: 'failure',
        message: saved ? error.message : 'Import failed and attempt metadata could not be saved.',
        errors: saved ? error.errors : [],
      });
      return;
    }

    try {
      const importedAt = await persistSuccessfulImport(pool, {
        ...validated,
        sourceFilename,
      });
      response.status(201).json({
        status: 'success',
        importedAt,
        sourceFilename,
        rowCount: validated.rows.length,
        optionalColumns: validated.optionalColumns,
        warnings: validated.warnings,
      });
    } catch {
      const errors = [{
        row: null,
        column: null,
        reason: 'Database write failed; the previous successful dataset was preserved.',
      }];
      const saved = await saveFailure(pool, sourceFilename, attemptedAt, errors);
      response.status(saved ? 500 : 503).json({
        status: 'failure',
        message: saved
          ? 'Import could not be saved. The previous successful dataset remains unchanged.'
          : 'Import failed and attempt metadata could not be saved.',
        errors,
      });
    }
  });

  return router;
}
