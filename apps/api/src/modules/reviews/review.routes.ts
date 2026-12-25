import { Router } from 'express';
import {
  createReviewController,
  deleteReviewController,
  listMyReviewsController,
  listReviewsController,
  updateReviewController,
} from './review.controller.js';
import { createReviewSchema, updateReviewSchema } from './review.validation.js';
import { validateBody } from '../../middleware/validate.js';
import { authenticate } from '../../middleware/auth.js';

export const eventReviewRouter = Router({ mergeParams: true });
eventReviewRouter.get('/', listReviewsController);
eventReviewRouter.post('/', authenticate, validateBody(createReviewSchema), createReviewController);

export const reviewRouter = Router();
reviewRouter.get('/me', authenticate, listMyReviewsController);
reviewRouter.patch('/:id', authenticate, validateBody(updateReviewSchema), updateReviewController);
reviewRouter.delete('/:id', authenticate, deleteReviewController);
