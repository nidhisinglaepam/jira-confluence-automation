import { Router } from 'express';
import { getDashboard } from '../services/dashboard.js';
import { parseDashboardParameters } from '../services/queryParameters.js';

export function createIssuesRouter(pool) {
  const router = Router();

  router.get('/', async (request, response) => {
    const parsed = parseDashboardParameters(request.query);
    if (parsed.error) {
      response.status(400).json({ status: 'failure', message: parsed.error });
      return;
    }
    try {
      const result = await getDashboard(pool, parsed.parameters);
      if (result.error) {
        response.status(400).json({
          status: 'failure',
          message: result.error,
        });
        return;
      }
      response.json({
        issueCount: result.issueCount,
        issues: result.issues,
      });
    } catch {
      response.status(503).json({
        status: 'unavailable',
        message: 'Issue data is unavailable because the database cannot be reached.',
      });
    }
  });

  return router;
}
