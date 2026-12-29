import express from 'express';
import { createDashboardRouter } from './routes/dashboard.js';
import { createHealthRouter } from './routes/health.js';
import { createImportsRouter } from './routes/imports.js';
import { createIssuesRouter } from './routes/issues.js';
import { createReportsRouter } from './routes/reports.js';
import { createSprintsRouter } from './routes/sprints.js';

export function createApp({ pool }) {
  const app = express();
  app.disable('x-powered-by');
  app.use('/api', createHealthRouter(pool));
  app.use('/api/imports', createImportsRouter(pool));
  app.use('/api/sprints', createSprintsRouter(pool));
  app.use('/api/dashboard', createDashboardRouter(pool));
  app.use('/api/issues', createIssuesRouter(pool));
  app.use('/api/reports', createReportsRouter(pool));
  return app;
}
