import { Router } from 'express';
import {
  adminCreateUserController,
  getAdminOverviewController,
  listAdminBookingsController,
  listAdminEventsController,
  listAdminReviewsController,
  listUsersController,
  updateUserRoleController,
} from './user.controller.js';
import { adminCreateUserSchema, updateUserRoleSchema } from './user.validation.js';
import { validateBody } from '../../middleware/validate.js';
import { authenticate, requireRole } from '../../middleware/auth.js';

export const adminUserRouter = Router();

adminUserRouter.get('/', authenticate, requireRole('admin'), listUsersController);
adminUserRouter.post(
  '/',
  authenticate,
  requireRole('admin'),
  validateBody(adminCreateUserSchema),
  adminCreateUserController
);
adminUserRouter.patch(
  '/:id/role',
  authenticate,
  requireRole('admin'),
  validateBody(updateUserRoleSchema),
  updateUserRoleController
);

export const adminMetaRouter = Router();
adminMetaRouter.get('/overview', authenticate, requireRole('admin'), getAdminOverviewController);
adminMetaRouter.get('/bookings', authenticate, requireRole('admin'), listAdminBookingsController);
adminMetaRouter.get('/events', authenticate, requireRole('admin'), listAdminEventsController);
adminMetaRouter.get('/reviews', authenticate, requireRole('admin'), listAdminReviewsController);
