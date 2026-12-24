import { Schema, model, type Document, type Model, type Types } from 'mongoose';

export type EventStatus = 'draft' | 'published' | 'completed' | 'cancelled';

export interface IEvent {
  title: string;
  description: string;
  category: string;
  venue: string;
  startsAt: Date;
  endsAt: Date;
  capacity: number;
  confirmedCount: number;
  waitlistSeq: number;
  averageRating: number;
  reviewCount: number;
  status: EventStatus;
  organizer: Types.ObjectId;
  version: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface IEventDocument extends IEvent, Document {}

const eventSchema = new Schema<IEventDocument>(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      minlength: 3,
      maxlength: 160,
    },
    description: {
      type: String,
      required: true,
      trim: true,
      maxlength: 5000,
    },
    category: {
      type: String,
      required: true,
      trim: true,
      maxlength: 64,
    },
    venue: {
      type: String,
      required: true,
      trim: true,
      maxlength: 200,
    },
    startsAt: {
      type: Date,
      required: true,
    },
    endsAt: {
      type: Date,
      required: true,
    },
    capacity: {
      type: Number,
      required: true,
      min: 1,
      validate: {
        validator: Number.isInteger,
        message: 'capacity must be an integer',
      },
    },
    confirmedCount: {
      type: Number,
      required: true,
      default: 0,
      min: 0,
    },
    waitlistSeq: {
      type: Number,
      required: true,
      default: 0,
      min: 0,
    },
    averageRating: {
      type: Number,
      required: true,
      default: 0,
      min: 0,
      max: 5,
    },
    reviewCount: {
      type: Number,
      required: true,
      default: 0,
      min: 0,
    },
    status: {
      type: String,
      enum: ['draft', 'published', 'completed', 'cancelled'],
      default: 'draft',
      required: true,
    },
    organizer: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    version: {
      type: Number,
      required: true,
      default: 1,
      min: 1,
    },
  },
  {
    timestamps: true,
  }
);

eventSchema.pre('validate', function () {
  if (this.startsAt && this.endsAt && this.endsAt <= this.startsAt) {
    this.invalidate('endsAt', 'endsAt must be after startsAt');
  }
});

eventSchema.index({ organizer: 1 });
eventSchema.index({ status: 1, startsAt: 1 });
eventSchema.index({ category: 1, startsAt: 1 });
eventSchema.index({ title: 'text', description: 'text' });

export const EventModel: Model<IEventDocument> = model<IEventDocument>('Event', eventSchema);
