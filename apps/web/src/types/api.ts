export type UserRole = 'admin' | 'organizer' | 'attendee';

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
}

export interface EventItem {
  _id: string;
  title: string;
  description: string;
  category: string;
  venue: string;
  startsAt: string;
  endsAt: string;
  capacity: number;
  confirmedCount: number;
  waitlistSeq: number;
  averageRating: number;
  reviewCount: number;
  status: 'draft' | 'published' | 'completed' | 'cancelled';
  version: number;
}

export interface BookingItem {
  _id: string;
  event: EventItem | string;
  status: 'confirmed' | 'waitlisted' | 'cancelled';
  waitlistSequence: number | null;
  createdAt: string;
}

export interface ReviewItem {
  _id: string;
  event: string;
  author: { _id: string; name: string } | string;
  rating: number;
  comment: string;
  createdAt: string;
}
