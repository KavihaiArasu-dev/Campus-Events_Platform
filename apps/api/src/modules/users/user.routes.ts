import { Router } from 'express';
import { updateUserRoleController } from './user.controller.js';
import { updateUserRoleSchema } from './user.validation.js';
import { validateBody } from '../../middleware/validate.js';
import { authenticate, requireRole } from '../../middleware/auth.js';

export const adminUserRouter = Router();

adminUserRouter.patch(
  '/:id/role',
  authenticate,
  requireRole('admin'),
  validateBody(updateUserRoleSchema),
  updateUserRoleController
);
