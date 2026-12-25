import express from 'express';
import cookieParser from 'cookie-parser';
import cors from 'cors';
import helmet from 'helmet';
import swaggerUi from 'swagger-ui-express';
import { openApiSpec } from './docs/openapi.js';
import { isDatabaseReady } from './database/connection.js';
import { requestIdMiddleware } from './middleware/requestId.js';
import { requestLogger } from './middleware/requestLogger.js';
import { errorHandler } from './middleware/errorHandler.js';
import { authRouter } from './modules/auth/auth.routes.js';
import { eventRouter } from './modules/events/event.routes.js';
import { bookingRouter } from './modules/bookings/booking.routes.js';
import { eventReviewRouter, reviewRouter } from './modules/reviews/review.routes.js';
import { adminMetaRouter, adminUserRouter } from './modules/users/user.routes.js';
import { analyticsRouter } from './modules/analytics/analytics.routes.js';

function getAllowedOrigins(): string[] {
  const raw = process.env.CORS_ORIGIN ?? 'http://localhost:5173';
  return raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

export function createApp() {
  const app = express();

  app.use(helmet());
  app.use(
    cors({
      origin: getAllowedOrigins(),
      credentials: true,
    })
  );
  app.use(requestIdMiddleware);
  app.use(requestLogger);
  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser());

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

  app.use('/docs', swaggerUi.serve, swaggerUi.setup(openApiSpec));

  app.use('/api/v1/auth', authRouter);
  app.use('/api/v1/events/:id/reviews', eventReviewRouter);
  app.use('/api/v1/events', eventRouter);
  app.use('/api/v1/bookings', bookingRouter);
  app.use('/api/v1/reviews', reviewRouter);
  app.use('/api/v1/admin/users', adminUserRouter);
  app.use('/api/v1/admin', adminMetaRouter);
  app.use('/api/v1/analytics', analyticsRouter);

  app.use(errorHandler);

  return app;
}

export const app = createApp();
