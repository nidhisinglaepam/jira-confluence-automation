import express from 'express';
import { createHealthRouter } from './routes/health.js';

export function createApp({ pool }) {
  const app = express();
  app.disable('x-powered-by');
  app.use('/api', createHealthRouter(pool));
  return app;
}
