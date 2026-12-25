import mongoose from 'mongoose';
import { UserModel } from './user.model.js';
import { EventModel } from '../events/event.model.js';
import { BookingModel } from '../bookings/booking.model.js';
import { ReviewModel } from '../reviews/review.model.js';
import type { UpdateUserRoleInput } from './user.validation.js';
import { AppError } from '../../utils/errors.js';

export async function listUsers(params: { search?: string; role?: string; page?: number; limit?: number }) {
  const filter: Record<string, unknown> = {};
  if (params.role && ['admin', 'organizer', 'attendee'].includes(params.role)) {
    filter.role = params.role;
  }
  if (params.search && params.search.trim()) {
    const q = params.search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    filter.$or = [{ name: { $regex: q, $options: 'i' } }, { email: { $regex: q, $options: 'i' } }];
  }

  const page = Math.max(1, params.page ?? 1);
  const limit = Math.min(50, Math.max(1, params.limit ?? 20));
  const skip = (page - 1) * limit;

  const [items, total] = await Promise.all([
    UserModel.find(filter).select('-passwordHash').sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    UserModel.countDocuments(filter),
  ]);

  return { items, total, page, limit, totalPages: Math.ceil(total / limit) || 1 };
}

export async function listAllReviewsForAdmin(params: { rating?: number; page?: number; limit?: number }) {
  const filter: Record<string, unknown> = {};
  if (params.rating !== undefined && params.rating >= 1 && params.rating <= 5) {
    filter.rating = params.rating;
  }

  const page = Math.max(1, params.page ?? 1);
  const limit = Math.min(50, Math.max(1, params.limit ?? 20));
  const skip = (page - 1) * limit;

  const [items, total] = await Promise.all([
    ReviewModel.find(filter)
      .populate('author', 'name email role')
      .populate('event', 'title category status')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    ReviewModel.countDocuments(filter),
  ]);

  return { items, total, page, limit, totalPages: Math.ceil(total / limit) || 1 };
}

export async function getAdminOverview() {
  const [
    totalUsers,
    totalOrganizers,
    totalAttendees,
    totalEvents,
    publishedEvents,
    draftEvents,
    completedEvents,
    cancelledEvents,
    confirmedBookings,
    totalReviews,
    recentUsers,
    recentEvents,
    recentReviews,
  ] = await Promise.all([
    UserModel.countDocuments(),
    UserModel.countDocuments({ role: 'organizer' }),
    UserModel.countDocuments({ role: 'attendee' }),
    EventModel.countDocuments(),
    EventModel.countDocuments({ status: 'published' }),
    EventModel.countDocuments({ status: 'draft' }),
    EventModel.countDocuments({ status: 'completed' }),
    EventModel.countDocuments({ status: 'cancelled' }),
    BookingModel.countDocuments({ status: 'confirmed' }),
    ReviewModel.countDocuments(),
    UserModel.find().select('name email role createdAt').sort({ createdAt: -1 }).limit(5).lean(),
    EventModel.find().select('title category status capacity confirmedCount createdAt').sort({ createdAt: -1 }).limit(5).lean(),
    ReviewModel.find()
      .populate('author', 'name')
      .populate('event', 'title')
      .sort({ createdAt: -1 })
      .limit(5)
      .lean(),
  ]);

  return {
    stats: {
      totalUsers,
      totalOrganizers,
      totalAttendees,
      totalEvents,
      confirmedBookings,
      totalReviews,
    },
    eventBreakdown: {
      published: publishedEvents,
      draft: draftEvents,
      completed: completedEvents,
      cancelled: cancelledEvents,
    },
    recentUsers,
    recentEvents,
    recentReviews,
  };
}

export async function updateUserRole(userId: string, input: UpdateUserRoleInput, actorId?: string) {
  if (!mongoose.Types.ObjectId.isValid(userId)) {
    throw new AppError(400, 'INVALID_ID', 'Invalid user id.');
  }
  if (actorId && actorId === userId) {
    throw new AppError(409, 'SELF_ROLE_CHANGE', 'Administrators cannot change their own role.');
  }
  const user = await UserModel.findByIdAndUpdate(
    userId,
    { $set: { role: input.role } },
    { returnDocument: 'after' }
  );
  if (!user) {
    throw new AppError(404, 'USER_NOT_FOUND', 'User not found.');
  }
  return user.toJSON();
}
