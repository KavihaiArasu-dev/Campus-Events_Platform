import { Schema, model, type Document, type Model, type Types } from 'mongoose';

export type BookingStatus = 'confirmed' | 'waitlisted' | 'cancelled';

export interface IBooking {
  event: Types.ObjectId;
  attendee: Types.ObjectId;
  status: BookingStatus;
  waitlistSequence: number | null;
  cancelledAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface IBookingDocument extends IBooking, Document {}

const bookingSchema = new Schema<IBookingDocument>(
  {
    event: {
      type: Schema.Types.ObjectId,
      ref: 'Event',
      required: true,
    },
    attendee: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    status: {
      type: String,
      enum: ['confirmed', 'waitlisted', 'cancelled'],
      required: true,
    },
    waitlistSequence: {
      type: Number,
      default: null,
      min: 1,
    },
    cancelledAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

// Enforces at most one active (confirmed or waitlisted) booking per attendee per event.
bookingSchema.index(
  { event: 1, attendee: 1 },
  {
    unique: true,
    partialFilterExpression: { status: { $in: ['confirmed', 'waitlisted'] } },
    name: 'uniq_active_booking_per_event_attendee',
  }
);
bookingSchema.index({ event: 1, status: 1 });
bookingSchema.index({ event: 1, waitlistSequence: 1 });

export const BookingModel: Model<IBookingDocument> = model<IBookingDocument>('Booking', bookingSchema);
