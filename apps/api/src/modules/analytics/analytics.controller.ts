import type { NextFunction, Request, Response } from 'express';
import { getEventAnalytics } from './analytics.service.js';

export async function getEventAnalyticsController(
  _req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const analytics = await getEventAnalytics();
    res.status(200).json({ analytics });
  } catch (err) {
    next(err);
  }
}
