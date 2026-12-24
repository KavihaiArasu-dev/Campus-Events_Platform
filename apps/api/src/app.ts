import express from 'express';

export function createApp() {
  const app = express();

  app.use(express.json({ limit: '1mb' }));

  app.get('/healthz', (_req, res) => {
    res.status(200).json({ status: 'ok' });
  });

  return app;
}

export const app = createApp();
