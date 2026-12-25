import mongoose, { type ClientSession } from 'mongoose';
import { ReviewModel, type IReviewDocument } from './review.model.js';
import { EventModel } from '../events/event.model.js';
import { BookingModel } from '../bookings/booking.model.js';
import type {
  CreateReviewInput,
  ListReviewsQuery,
  UpdateReviewInput,
} from './review.validation.js';
import type { AuthenticatedUser } from '../../middleware/auth.js';
import { AppError } from '../../utils/errors.js';

function encodeCursor(id: string): string {
  return Buffer.from(id, 'utf8').toString('base64url');
}

function decodeCursor(cursor: string): string | null {
  try {
    const decoded = Buffer.from(cursor, 'base64url').toString('utf8');
    return mongoose.Types.ObjectId.isValid(decoded) ? decoded : null;
  } catch {
    return null;
  }
}

async function recomputeEventRating(eventId: mongoose.Types.ObjectId, session: ClientSession) {
  const stats = await ReviewModel.aggregate<{ avgRating: number; count: number }>([
    { $match: { event: eventId } },
    {
      $group: {
        _id: '$event',
        avgRating: { $avg: '$rating' },
        count: { $sum: 1 },
      },
    },
  ]).session(session);

  const count = stats[0]?.count ?? 0;
  const averageRating = count > 0 ? Math.round(stats[0]!.avgRating * 100) / 100 : 0;

  await EventModel.updateOne(
    { _id: eventId },
    { $set: { averageRating, reviewCount: count } },
    { session }
  );
}

export async function listMyReviews(user: AuthenticatedUser) {
  return ReviewModel.find({ author: user.id })
    .populate('event', 'title category venue startsAt status')
    .sort({ createdAt: -1 })
    .lean();
}

export async function listReviews(eventId: string, query: ListReviewsQuery) {
  if (!mongoose.Types.ObjectId.isValid(eventId)) {
    throw new AppError(400, 'INVALID_ID', 'Invalid event id.');
  }
  const filter: Record<string, unknown> = { event: new mongoose.Types.ObjectId(eventId) };

  if (query.cursor) {
    const lastId = decodeCursor(query.cursor);
    if (!lastId) {
      throw new AppError(400, 'INVALID_CURSOR', 'Invalid pagination cursor.');
    }
    filter._id = { $lt: new mongoose.Types.ObjectId(lastId) };
  }

  const items = await ReviewModel.find(filter)
    .populate('author', 'name')
    .sort({ _id: -1 })
    .limit(query.limit + 1)
    .lean();

  const hasMore = items.length > query.limit;
  const page = hasMore ? items.slice(0, query.limit) : items;
  const nextCursor = hasMore ? encodeCursor(String(page[page.length - 1]!._id)) : null;

  return { items: page, nextCursor };
}

export async function createReview(
  eventIdRaw: string,
  input: CreateReviewInput,
  user: AuthenticatedUser
): Promise<IReviewDocument> {
  if (!mongoose.Types.ObjectId.isValid(eventIdRaw)) {
    throw new AppError(400, 'INVALID_ID', 'Invalid event id.');
  }
  const eventId = new mongoose.Types.ObjectId(eventIdRaw);
  const authorId = new mongoose.Types.ObjectId(user.id);

  const session = await mongoose.startSession();
  try {
    let created: IReviewDocument | null = null;
    await session.withTransaction(async () => {
      const event = await EventModel.findById(eventId).session(session);
      if (!event) {
        throw new AppError(404, 'EVENT_NOT_FOUND', 'Event not found.');
      }
      if (event.status !== 'completed') {
        throw new AppError(409, 'EVENT_NOT_COMPLETED', 'Reviews can only be submitted for completed events.');
      }

      const booking = await BookingModel.findOne({
        event: eventId,
        attendee: authorId,
        status: 'confirmed',
      }).session(session);
      if (!booking) {
        throw new AppError(
          403,
          'NOT_ATTENDEE',
          'Only attendees with a confirmed booking can review this event.'
        );
      }

      const docs = await ReviewModel.create(
        [{ event: eventId, author: authorId, rating: input.rating, comment: input.comment }],
        { session }
      );
      created = docs[0]!;
      await recomputeEventRating(eventId, session);
    });

    if (!created) {
      throw new AppError(500, 'INTERNAL_SERVER_ERROR', 'Failed to create review.');
    }
    return created;
  } catch (err) {
    if (typeof err === 'object' && err !== null && 'code' in err && (err as { code: number }).code === 11000) {
      throw new AppError(409, 'DUPLICATE_REVIEW', 'You have already reviewed this event.');
    }
    throw err;
  } finally {
    await session.endSession();
  }
}

export async function updateReview(
  reviewId: string,
  input: UpdateReviewInput,
  user: AuthenticatedUser
): Promise<IReviewDocument> {
  if (!mongoose.Types.ObjectId.isValid(reviewId)) {
    throw new AppError(400, 'INVALID_ID', 'Invalid review id.');
  }

  const session = await mongoose.startSession();
  try {
    let updated: IReviewDocument | null = null;
    await session.withTransaction(async () => {
      const review = await ReviewModel.findById(reviewId).session(session);
      if (!review) {
        throw new AppError(404, 'REVIEW_NOT_FOUND', 'Review not found.');
      }
      if (String(review.author) !== user.id) {
        throw new AppError(403, 'FORBIDDEN', 'Only the review author can edit this review.');
      }

      if (input.rating !== undefined) review.rating = input.rating;
      if (input.comment !== undefined) review.comment = input.comment;
      await review.save({ session });
      await recomputeEventRating(review.event, session);
      updated = review;
    });

    if (!updated) {
      throw new AppError(500, 'INTERNAL_SERVER_ERROR', 'Failed to update review.');
    }
    return updated;
  } finally {
    await session.endSession();
  }
}

export async function deleteReview(reviewId: string, user: AuthenticatedUser): Promise<void> {
  if (!mongoose.Types.ObjectId.isValid(reviewId)) {
    throw new AppError(400, 'INVALID_ID', 'Invalid review id.');
  }

  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      const review = await ReviewModel.findById(reviewId).session(session);
      if (!review) {
        throw new AppError(404, 'REVIEW_NOT_FOUND', 'Review not found.');
      }
      if (String(review.author) !== user.id && user.role !== 'admin') {
        throw new AppError(403, 'FORBIDDEN', 'You do not have permission to delete this review.');
      }

      const eventId = review.event;
      await ReviewModel.deleteOne({ _id: review._id }, { session });
      await recomputeEventRating(eventId, session);
    });
  } finally {
    await session.endSession();
  }
}
