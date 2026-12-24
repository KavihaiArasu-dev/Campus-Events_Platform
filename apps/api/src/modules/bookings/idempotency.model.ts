import { Schema, model, type Document, type Model, type Types } from 'mongoose';

export interface IIdempotencyKey {
  user: Types.ObjectId;
  key: string;
  requestHash: string;
  statusCode: number | null;
  responseBody: Record<string, unknown> | null;
  expiresAt: Date;
  createdAt: Date;
  updatedAt: Date;
}

export interface IIdempotencyKeyDocument extends IIdempotencyKey, Document {}

const idempotencyKeySchema = new Schema<IIdempotencyKeyDocument>(
  {
    user: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    key: {
      type: String,
      required: true,
      trim: true,
      maxlength: 255,
    },
    requestHash: {
      type: String,
      required: true,
    },
    statusCode: {
      type: Number,
      default: null,
    },
    responseBody: {
      type: Schema.Types.Mixed,
      default: null,
    },
    expiresAt: {
      type: Date,
      required: true,
    },
  },
  {
    timestamps: true,
  }
);

idempotencyKeySchema.index({ user: 1, key: 1 }, { unique: true, name: 'uniq_user_idempotency_key' });
idempotencyKeySchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const IdempotencyKeyModel: Model<IIdempotencyKeyDocument> = model<IIdempotencyKeyDocument>(
  'IdempotencyKey',
  idempotencyKeySchema
);
