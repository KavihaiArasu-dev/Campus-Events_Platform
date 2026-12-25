import type { NextFunction, Request, Response } from 'express';
import {
  getAdminOverview,
  listAllReviewsForAdmin,
  listUsers,
  updateUserRole,
} from './user.service.js';
import type { UpdateUserRoleInput } from './user.validation.js';

export async function listUsersController(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await listUsers({
      ...(typeof req.query.search === 'string' ? { search: req.query.search } : {}),
      ...(typeof req.query.role === 'string' ? { role: req.query.role } : {}),
      ...(req.query.page ? { page: Number(req.query.page) } : {}),
      ...(req.query.limit ? { limit: Number(req.query.limit) } : {}),
    });
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}

export async function listAdminReviewsController(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const result = await listAllReviewsForAdmin({
      ...(req.query.rating ? { rating: Number(req.query.rating) } : {}),
      ...(req.query.page ? { page: Number(req.query.page) } : {}),
      ...(req.query.limit ? { limit: Number(req.query.limit) } : {}),
    });
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}

export async function getAdminOverviewController(_req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const overview = await getAdminOverview();
    res.status(200).json(overview);
  } catch (err) {
    next(err);
  }
}

export async function updateUserRoleController(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const user = await updateUserRole(String(req.params.id), req.body as UpdateUserRoleInput, req.user?.id);
    res.status(200).json({ user });
  } catch (err) {
    next(err);
  }
}
