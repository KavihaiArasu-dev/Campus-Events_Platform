import { Router } from 'express';
import {
  cancelBookingController,
  createBookingController,
  getMyBookingsController,
} from './booking.controller.js';
import { createBookingSchema } from './booking.validation.js';
import { validateBody } from '../../middleware/validate.js';
import { authenticate } from '../../middleware/auth.js';

export const bookingRouter = Router();

bookingRouter.post('/', authenticate, validateBody(createBookingSchema), createBookingController);
bookingRouter.get('/me', authenticate, getMyBookingsController);
bookingRouter.delete('/:id', authenticate, cancelBookingController);
