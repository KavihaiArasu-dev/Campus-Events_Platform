import { Router } from 'express';
import { getEventAnalyticsController } from './analytics.controller.js';
import { authenticate, requireRole } from '../../middleware/auth.js';

export const analyticsRouter = Router();

analyticsRouter.get('/events', authenticate, requireRole('admin'), getEventAnalyticsController);
