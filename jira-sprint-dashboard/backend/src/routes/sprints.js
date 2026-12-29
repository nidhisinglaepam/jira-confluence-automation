import { Router } from 'express';
import { getSprintList } from '../services/dashboard.js';

export function createSprintsRouter(pool) {
  const router = Router();

  router.get('/', async (_request, response) => {
    try {
      response.json(await getSprintList(pool));
    } catch {
      response.status(503).json({
        status: 'unavailable',
        message: 'Sprint data is unavailable because the database cannot be reached.',
      });
    }
  });

  return router;
}
