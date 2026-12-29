import { createApp } from './app.js';
import { pool } from './persistence/db.js';

const port = Number(process.env.PORT ?? 3000);

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error('PORT must be an integer between 1 and 65535.');
}

const server = createApp({ pool }).listen(port, '127.0.0.1', () => {
  console.log(`Backend listening on http://127.0.0.1:${port}`);
});

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    server.close((error) => {
      if (error) {
        console.error('Failed to close the HTTP server cleanly.');
        process.exitCode = 1;
      }

      pool.end().catch(() => {
        console.error('Failed to close the PostgreSQL connection pool.');
        process.exitCode = 1;
      });
    });
  });
}