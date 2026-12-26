import { Router } from 'express';
import {
  cancelEventController,
  createEventController,
  deleteEventController,
  getEventAttendeesController,
  getEventController,
  listEventsController,
  listMyEventsController,
  publishEventController,
  updateEventController,
} from './event.controller.js';
import { createEventSchema, updateEventSchema } from './event.validation.js';
import { validateBody } from '../../middleware/validate.js';
import { authenticate, optionalAuthenticate, requireRole } from '../../middleware/auth.js';

export const eventRouter = Router();

eventRouter.get('/', optionalAuthenticate, listEventsController);
eventRouter.get('/mine', authenticate, requireRole('organizer', 'admin'), listMyEventsController);
eventRouter.get('/:id', optionalAuthenticate, getEventController);
eventRouter.post('/', authenticate, requireRole('organizer', 'admin'), validateBody(createEventSchema), createEventController);
eventRouter.patch('/:id', authenticate, requireRole('organizer', 'admin'), validateBody(updateEventSchema), updateEventController);
eventRouter.post('/:id/publish', authenticate, requireRole('organizer', 'admin'), publishEventController);
eventRouter.post('/:id/cancel', authenticate, requireRole('organizer', 'admin'), cancelEventController);
eventRouter.delete('/:id', authenticate, requireRole('organizer', 'admin'), deleteEventController);
eventRouter.get('/:id/attendees', authenticate, requireRole('organizer', 'admin'), getEventAttendeesController);
