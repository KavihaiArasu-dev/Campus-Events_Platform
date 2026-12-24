export type UserRole = 'admin' | 'organizer' | 'attendee';

export type EventStatus = 'draft' | 'published' | 'completed' | 'cancelled';

export type BookingStatus = 'confirmed' | 'waitlisted' | 'cancelled';

export interface ApiErrorBody {
  error: {
    code: string;
    message: string;
    details: unknown;
    requestId: string;
  };
}
