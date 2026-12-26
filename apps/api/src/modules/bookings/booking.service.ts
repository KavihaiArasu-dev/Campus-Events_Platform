import crypto from 'node:crypto';
import mongoose from 'mongoose';
import { BookingModel, type IBookingDocument } from './booking.model.js';
import { IdempotencyKeyModel } from './idempotency.model.js';
import { EventModel } from '../events/event.model.js';
import type { CreateBookingInput } from './booking.validation.js';
import type { AuthenticatedUser } from '../../middleware/auth.js';
import { AppError } from '../../utils/errors.js';

const IDEMPOTENCY_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
const CANCEL_CUTOFF_MS = 24 * 60 * 60 * 1000; // 24 hours before startsAt

function hashRequestBody(body: unknown): string {
  return crypto.createHash('sha256').update(JSON.stringify(body)).digest('hex');
}

function isDuplicateKeyError(err: unknown): boolean {
  return typeof err === 'object' && err !== null && 'code' in err && (err as { code: number }).code === 11000;
}

export interface CreateBookingResult {
  statusCode: number;
  body: {
    booking: IBookingDocument;
    waitlisted: boolean;
    message: string;
  };
}

export async function createBooking(
  input: CreateBookingInput,
  user: AuthenticatedUser,
  idempotencyKey?: string
): Promise<CreateBookingResult> {
  const userId = new mongoose.Types.ObjectId(user.id);
  const eventId = new mongoose.Types.ObjectId(input.eventId);
  const requestHash = hashRequestBody(input);

  if (idempotencyKey) {
    const existingKey = await IdempotencyKeyModel.findOne({ user: userId, key: idempotencyKey }).lean();
    if (existingKey) {
      if (existingKey.requestHash !== requestHash) {
        throw new AppError(
          422,
          'IDEMPOTENCY_KEY_REUSED',
          'Idempotency-Key was already used with a different request body.'
        );
      }
      if (existingKey.statusCode !== null && existingKey.responseBody !== null) {
        return {
          statusCode: existingKey.statusCode,
          body: existingKey.responseBody as unknown as CreateBookingResult['body'],
        };
      }
    }
  }

  const session = await mongoose.startSession();
  try {
    let result: CreateBookingResult | null = null;

    await session.withTransaction(async () => {
      // Reserve idempotency key inside the transaction to handle simultaneous replays safely.
      if (idempotencyKey) {
        const existingInTx = await IdempotencyKeyModel.findOne({ user: userId, key: idempotencyKey }).session(session);
        if (existingInTx) {
          if (existingInTx.requestHash !== requestHash) {
            throw new AppError(
              422,
              'IDEMPOTENCY_KEY_REUSED',
              'Idempotency-Key was already used with a different request body.'
            );
          }
          if (existingInTx.statusCode !== null && existingInTx.responseBody !== null) {
            result = {
              statusCode: existingInTx.statusCode,
              body: existingInTx.responseBody as unknown as CreateBookingResult['body'],
            };
            return;
          }
        }
      }

      // Check event exists and is published (atomic capacity check happens below).
      const eventExists = await EventModel.findById(eventId).session(session);
      if (!eventExists) {
        throw new AppError(404, 'EVENT_NOT_FOUND', 'Event not found.');
      }
      if (eventExists.status !== 'published') {
        throw new AppError(409, 'EVENT_NOT_BOOKABLE', 'Only published events can be booked.');
      }
      if (eventExists.endsAt.getTime() <= Date.now()) {
        throw new AppError(409, 'EVENT_ENDED', 'Cannot book an event that has already ended.');
      }

      // Atomic conditional update: only increment confirmedCount if confirmedCount < capacity.
      const claimed = await EventModel.findOneAndUpdate(
        {
          _id: eventId,
          status: 'published',
          $expr: { $lt: ['$confirmedCount', '$capacity'] },
        },
        { $inc: { confirmedCount: 1 } },
        { returnDocument: 'after', session }
      );

      let bookingDoc: IBookingDocument;
      let waitlisted = false;
      let message = 'Booking confirmed.';

      if (claimed) {
        const created = await BookingModel.create(
          [{ event: eventId, attendee: userId, status: 'confirmed', waitlistSequence: null }],
          { session }
        );
        bookingDoc = created[0]!;
      } else {
        // Event is full: atomically allocate the next per-event FIFO waitlist sequence number.
        const seqEvent = await EventModel.findOneAndUpdate(
          { _id: eventId, status: 'published' },
          { $inc: { waitlistSeq: 1 } },
          { returnDocument: 'after', session }
        );
        if (!seqEvent) {
          throw new AppError(409, 'EVENT_NOT_BOOKABLE', 'Event is no longer available for booking.');
        }

        const created = await BookingModel.create(
          [
            {
              event: eventId,
              attendee: userId,
              status: 'waitlisted',
              waitlistSequence: seqEvent.waitlistSeq,
            },
          ],
          { session }
        );
        bookingDoc = created[0]!;
        waitlisted = true;
        message = `Event is full. You have been added to the waitlist at position #${seqEvent.waitlistSeq}.`;
      }

      const responseBody = {
        booking: bookingDoc.toJSON() as unknown as IBookingDocument,
        waitlisted,
        message,
      };

      if (idempotencyKey) {
        await IdempotencyKeyModel.create(
          [
            {
              user: userId,
              key: idempotencyKey,
              requestHash,
              statusCode: waitlisted ? 202 : 201,
              responseBody,
              expiresAt: new Date(Date.now() + IDEMPOTENCY_TTL_MS),
            },
          ],
          { session }
        );
      }

      result = {
        statusCode: waitlisted ? 202 : 201,
        body: responseBody,
      };
    });

    if (!result) {
      throw new AppError(500, 'INTERNAL_SERVER_ERROR', 'Failed to create booking.');
    }
    return result;
  } catch (err) {
    if (isDuplicateKeyError(err)) {
      // Could be a simultaneous idempotency replay or duplicate active booking.
      if (idempotencyKey) {
        const stored = await IdempotencyKeyModel.findOne({ user: userId, key: idempotencyKey }).lean();
        if (stored) {
          if (stored.requestHash !== requestHash) {
            throw new AppError(
              422,
              'IDEMPOTENCY_KEY_REUSED',
              'Idempotency-Key was already used with a different request body.'
            );
          }
          if (stored.statusCode !== null && stored.responseBody !== null) {
            return {
              statusCode: stored.statusCode,
              body: stored.responseBody as unknown as CreateBookingResult['body'],
            };
          }
        }
      }
      throw new AppError(409, 'DUPLICATE_BOOKING', 'You already have an active booking for this event.');
    }
    throw err;
  } finally {
    await session.endSession();
  }
}

export async function getMyBookings(user: AuthenticatedUser) {
  return BookingModel.find({ attendee: user.id })
    .populate('event', 'title category venue startsAt endsAt status capacity confirmedCount')
    .sort({ createdAt: -1 })
    .lean();
}

export async function cancelBooking(bookingId: string, user: AuthenticatedUser) {
  if (!mongoose.Types.ObjectId.isValid(bookingId)) {
    throw new AppError(400, 'INVALID_ID', 'Invalid booking id.');
  }

  const session = await mongoose.startSession();
  try {
    let promotedBooking: IBookingDocument | null = null;
    let cancelledBooking: IBookingDocument | null = null;

    await session.withTransaction(async () => {
      const booking = await BookingModel.findById(bookingId).session(session);
      if (!booking) {
        throw new AppError(404, 'BOOKING_NOT_FOUND', 'Booking not found.');
      }
      if (String(booking.attendee) !== user.id && user.role !== 'admin') {
        throw new AppError(403, 'FORBIDDEN', 'You do not have permission to cancel this booking.');
      }
      if (booking.status === 'cancelled') {
        throw new AppError(409, 'ALREADY_CANCELLED', 'Booking is already cancelled.');
      }

      const event = await EventModel.findById(booking.event).session(session);
      if (!event) {
        throw new AppError(404, 'EVENT_NOT_FOUND', 'Event not found.');
      }
      if (event.status === 'cancelled' || event.status === 'completed') {
        throw new AppError(409, 'EVENT_NOT_ACTIVE', `Cannot cancel a booking for a ${event.status} event.`);
      }
      const now = new Date();
      const cancellationDeadline = new Date(event.startsAt.getTime() - CANCEL_CUTOFF_MS);
      if (now > cancellationDeadline) {
        throw new AppError(
          409,
          'CANCELLATION_WINDOW_CLOSED',
          'Bookings can only be cancelled at least 24 hours before the event starts.'
        );
      }

      const wasConfirmed = booking.status === 'confirmed';
      booking.status = 'cancelled';
      booking.cancelledAt = new Date();
      booking.waitlistSequence = null;
      await booking.save({ session });
      cancelledBooking = booking;

      if (wasConfirmed) {
        // Promote the FIFO waitlist head in the same transaction; confirmedCount stays unchanged.
        const head = await BookingModel.findOneAndUpdate(
          { event: event._id, status: 'waitlisted' },
          { $set: { status: 'confirmed', waitlistSequence: null } },
          { sort: { waitlistSequence: 1 }, returnDocument: 'after', session }
        );

        if (head) {
          promotedBooking = head;
        } else {
          await EventModel.updateOne(
            { _id: event._id, confirmedCount: { $gt: 0 } },
            { $inc: { confirmedCount: -1 } },
            { session }
          );
        }
      }
    });

    return {
      booking: cancelledBooking,
      promotedBookingId: promotedBooking ? String((promotedBooking as IBookingDocument)._id) : null,
    };
  } finally {
    await session.endSession();
  }
}
