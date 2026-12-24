import type { NextFunction, Request, Response } from 'express';
import { cancelBooking, createBooking, getMyBookings } from './booking.service.js';
import type { CreateBookingInput } from './booking.validation.js';
import { AppError } from '../../utils/errors.js';

export async function createBookingController(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) throw new AppError(401, 'UNAUTHORIZED', 'Authentication required.');
    const idempotencyKey = req.header('idempotency-key')?.trim() || undefined;
    const result = await createBooking(req.body as CreateBookingInput, req.user, idempotencyKey);
    res.status(result.statusCode).json(result.body);
  } catch (err) {
    next(err);
  }
}

export async function getMyBookingsController(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) throw new AppError(401, 'UNAUTHORIZED', 'Authentication required.');
    const bookings = await getMyBookings(req.user);
    res.status(200).json({ bookings });
  } catch (err) {
    next(err);
  }
}

export async function cancelBookingController(req: Request, res: Response, next: NextFunction): Promise<void> {
  try {
    if (!req.user) throw new AppError(401, 'UNAUTHORIZED', 'Authentication required.');
    const result = await cancelBooking(String(req.params.id), req.user);
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}
