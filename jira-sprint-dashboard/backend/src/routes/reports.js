import { Router } from 'express';
import { summarizeRisks } from '../risks/evaluateRisks.js';
import { summarizeIssues } from '../metrics/summary.js';
import { getSprintOptions } from '../metrics/sprints.js';
import { loadDataset } from '../services/dashboard.js';
import { generatePdfBuffer } from '../reports/generatePdf.js';

const DAY_MS = 24 * 60 * 60 * 1000;

export async function buildSprintReport(pool, sprintName, now = new Date()) {
  const dataset = await loadDataset(pool);
  if (!dataset.latestImport) {
    return {
      statusCode: 409,
      error: {
        status: 'unavailable',
        message: 'A successful import is required before generating a report.',
      },
    };
  }

  const sprint = getSprintOptions(dataset.rows).find((item) => item.name === sprintName);
  if (!sprint) {
    return {
      statusCode: 404,
      error: {
        status: 'failure',
        message: 'The requested sprint is not in the latest successful import.',
      },
    };
  }

  const importedAt = new Date(dataset.latestImport.imported_at);
  const age = now.valueOf() - importedAt.valueOf();
  if (!Number.isFinite(age) || age > DAY_MS) {
    return {
      statusCode: 409,
      error: {
        status: 'stale',
        importedAt: importedAt.toISOString(),
        message: 'Report generation is withheld because the latest successful import is older than 24 hours.',
      },
    };
  }

  const rows = dataset.rows.filter((row) => row.sprint_name === sprintName);
  const optionalColumns = dataset.latestImport.optional_columns ?? [];
  const riskSummary = summarizeRisks(rows, importedAt, optionalColumns);
  return {
    report: {
      sprint,
      latestImport: { importedAt, isFresh: true },
      summary: summarizeIssues(rows, optionalColumns),
      riskCounts: riskSummary.counts,
    },
  };
}

function safeReportFilename(value) {
  const name = value
    .replace(/[^a-zA-Z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
  return `${name || 'sprint'}-summary.pdf`;
}

export function createReportsRouter(pool, pdfGenerator = generatePdfBuffer) {
  const router = Router();

  router.get('/', async (request, response) => {
    const sprintName = request.query.sprint;
    if (typeof sprintName !== 'string' || sprintName.trim() === '') {
      response.status(400).json({
        status: 'failure',
        message: 'A sprint query parameter is required.',
      });
      return;
    }

    let result;
    try {
      result = await buildSprintReport(pool, sprintName, new Date());
    } catch {
      response.status(503).json({
        status: 'unavailable',
        message: 'Report data is unavailable because the database cannot be reached.',
      });
      return;
    }
    if (result.error) {
      response.status(result.statusCode).json(result.error);
      return;
    }

    try {
      const pdf = await pdfGenerator(result.report);
      response
        .status(200)
        .type('application/pdf')
        .attachment(safeReportFilename(sprintName))
        .send(pdf);
    } catch {
      response.status(500).json({
        status: 'failure',
        message: 'PDF generation failed. No report was created.',
      });
    }
  });

  return router;
}
