import { Router } from 'express';

export function createHealthRouter(pool) {
  const router = Router();

  router.get('/health', async (_request, response) => {
    try {
      await pool.query('SELECT 1');
      response.status(200).json({ status: 'ok', database: 'ready' });
    } catch {
      response.status(503).json({
        status: 'unavailable',
        database: 'unavailable',
      });
    }
  });

  return router;
}
