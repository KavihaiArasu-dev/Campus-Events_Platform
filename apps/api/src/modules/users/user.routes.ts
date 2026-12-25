import { Router } from 'express';
import {
  getAdminOverviewController,
  listAdminReviewsController,
  listUsersController,
  updateUserRoleController,
} from './user.controller.js';
import { updateUserRoleSchema } from './user.validation.js';
import { validateBody } from '../../middleware/validate.js';
import { authenticate, requireRole } from '../../middleware/auth.js';

export const adminUserRouter = Router();

adminUserRouter.get('/', authenticate, requireRole('admin'), listUsersController);
adminUserRouter.patch(
  '/:id/role',
  authenticate,
  requireRole('admin'),
  validateBody(updateUserRoleSchema),
  updateUserRoleController
);

export const adminMetaRouter = Router();
adminMetaRouter.get('/overview', authenticate, requireRole('admin'), getAdminOverviewController);
adminMetaRouter.get('/reviews', authenticate, requireRole('admin'), listAdminReviewsController);
