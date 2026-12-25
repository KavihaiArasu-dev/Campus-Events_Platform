import type { NextFunction, Request, Response } from 'express';
import { createReview, deleteReview, listMyReviews, listReviews, updateReview } from './review.service.js';
import {
  listReviewsQuerySchema,
  type CreateReviewInput,
  type UpdateReviewInput,
} from './review.validation.js';
import { AppError } from '../../utils/errors.js';

export async function listMyReviewsController(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) throw new AppError(401, 'UNAUTHORIZED', 'Authentication required.');
    const reviews = await listMyReviews(req.user);
    res.status(200).json({ reviews });
  } catch (err) {
    next(err);
  }
}

export async function listReviewsController(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    const parsed = listReviewsQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      throw new AppError(400, 'VALIDATION_ERROR', 'Invalid query parameters.', parsed.error.issues);
    }
    const result = await listReviews(String(req.params.id), parsed.data);
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}

export async function createReviewController(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) throw new AppError(401, 'UNAUTHORIZED', 'Authentication required.');
    const review = await createReview(String(req.params.id), req.body as CreateReviewInput, req.user);
    res.status(201).json({ review });
  } catch (err) {
    next(err);
  }
}

export async function updateReviewController(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) throw new AppError(401, 'UNAUTHORIZED', 'Authentication required.');
    const review = await updateReview(String(req.params.id), req.body as UpdateReviewInput, req.user);
    res.status(200).json({ review });
  } catch (err) {
    next(err);
  }
}

export async function deleteReviewController(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) throw new AppError(401, 'UNAUTHORIZED', 'Authentication required.');
    await deleteReview(String(req.params.id), req.user);
    res.status(204).send();
  } catch (err) {
    next(err);
  }
}
