import express from 'express';
import { isDatabaseReady } from './database/connection.js';

export function createApp() {
  const app = express();

  app.use(express.json({ limit: '1mb' }));

  app.get('/healthz', (_req, res) => {
    res.status(200).json({ status: 'ok' });
  });

  app.get('/readyz', (_req, res) => {
    if (isDatabaseReady()) {
      res.status(200).json({ status: 'ready', database: 'connected' });
      return;
    }
    res.status(503).json({ status: 'not_ready', database: 'disconnected' });
  });

  return app;
}

export const app = createApp();
