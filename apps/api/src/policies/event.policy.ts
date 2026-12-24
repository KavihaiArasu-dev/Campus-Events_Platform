import type { AuthenticatedUser } from '../middleware/auth.js';
import type { IEventDocument } from '../modules/events/event.model.js';
import { AppError } from '../utils/errors.js';

export function assertCanManageEvent(user: AuthenticatedUser, event: IEventDocument): void {
  if (user.role === 'admin') {
    return;
  }
  if (user.role === 'organizer' && String(event.organizer) === user.id) {
    return;
  }
  throw new AppError(403, 'FORBIDDEN', 'You do not have permission to manage this event.');
}

export function canSeeUnpublishedEvents(user?: AuthenticatedUser): boolean {
  return user?.role === 'admin' || user?.role === 'organizer';
}
