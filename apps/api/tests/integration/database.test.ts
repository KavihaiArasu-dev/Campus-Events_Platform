import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import mongoose from 'mongoose';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import { UserModel } from '../../src/modules/users/user.model';
import { EventModel } from '../../src/modules/events/event.model';
import { BookingModel } from '../../src/modules/bookings/booking.model';
import { ReviewModel } from '../../src/modules/reviews/review.model';
import { RefreshTokenModel } from '../../src/modules/auth/auth.model';
import { IdempotencyKeyModel } from '../../src/modules/bookings/idempotency.model';

describe('Database models & replica-set invariants', () => {
  let replSet: MongoMemoryReplSet;

  beforeAll(async () => {
    replSet = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
    await mongoose.connect(replSet.getUri());
    await Promise.all([
      UserModel.init(),
      EventModel.init(),
      BookingModel.init(),
      ReviewModel.init(),
      RefreshTokenModel.init(),
      IdempotencyKeyModel.init(),
    ]);
  }, 300_000);

  beforeEach(async () => {
    await Promise.all([
      UserModel.deleteMany({}),
      EventModel.deleteMany({}),
      BookingModel.deleteMany({}),
      ReviewModel.deleteMany({}),
      RefreshTokenModel.deleteMany({}),
      IdempotencyKeyModel.deleteMany({}),
    ]);
  });

  afterAll(async () => {
    await mongoose.disconnect();
    if (replSet) {
      await replSet.stop();
    }
  });

  it('enforces unique user email and hides passwordHash in JSON', async () => {
    const user = await UserModel.create({
      name: 'Alice',
      email: 'alice@campus.edu',
      passwordHash: 'hashed-value',
    });

    expect(user.role).toBe('attendee');
    expect(user.toJSON()).not.toHaveProperty('passwordHash');

    await expect(
      UserModel.create({
        name: 'Alice Clone',
        email: 'ALICE@campus.edu',
        passwordHash: 'other-hash',
      })
    ).rejects.toThrow();
  });

  it('enforces at most one active booking per attendee per event', async () => {
    const user = await UserModel.create({
      name: 'Bob',
      email: 'bob@campus.edu',
      passwordHash: 'hash',
    });
    const event = await EventModel.create({
      title: 'Test Event',
      description: 'Desc',
      category: 'tech',
      venue: 'Room 1',
      startsAt: new Date(Date.now() + 86_400_000),
      endsAt: new Date(Date.now() + 90_000_000),
      capacity: 1,
      status: 'published',
      organizer: user._id,
    });

    const first = await BookingModel.create({
      event: event._id,
      attendee: user._id,
      status: 'confirmed',
    });

    await expect(
      BookingModel.create({
        event: event._id,
        attendee: user._id,
        status: 'waitlisted',
        waitlistSequence: 1,
      })
    ).rejects.toThrow();

    // Once cancelled, a new active booking is allowed by the partial unique index.
    first.status = 'cancelled';
    first.cancelledAt = new Date();
    await first.save();

    const second = await BookingModel.create({
      event: event._id,
      attendee: user._id,
      status: 'confirmed',
    });
    expect(second.status).toBe('confirmed');
  });

  it('supports atomic capacity update inside a MongoDB transaction', async () => {
    const user = await UserModel.create({
      name: 'Carol',
      email: 'carol@campus.edu',
      passwordHash: 'hash',
    });
    const event = await EventModel.create({
      title: 'Atomic Event',
      description: 'Desc',
      category: 'workshop',
      venue: 'Lab 2',
      startsAt: new Date(Date.now() + 86_400_000),
      endsAt: new Date(Date.now() + 90_000_000),
      capacity: 1,
      status: 'published',
      organizer: user._id,
    });

    const session = await mongoose.startSession();
    try {
      await session.withTransaction(async () => {
        const updated = await EventModel.findOneAndUpdate(
          { _id: event._id, $expr: { $lt: ['$confirmedCount', '$capacity'] } },
          { $inc: { confirmedCount: 1 } },
          { returnDocument: 'after', session }
        );
        expect(updated).not.toBeNull();
        expect(updated!.confirmedCount).toBe(1);

        await BookingModel.create([{ event: event._id, attendee: user._id, status: 'confirmed' }], {
          session,
        });
      });
    } finally {
      await session.endSession();
    }

    // Second conditional decrement/increment must fail to match because confirmedCount === capacity
    const denied = await EventModel.findOneAndUpdate(
      { _id: event._id, $expr: { $lt: ['$confirmedCount', '$capacity'] } },
      { $inc: { confirmedCount: 1 } },
      { returnDocument: 'after' }
    );
    expect(denied).toBeNull();
  });

  it('enforces unique review per event and author', async () => {
    const user = await UserModel.create({
      name: 'Dave',
      email: 'dave@campus.edu',
      passwordHash: 'hash',
    });
    const event = await EventModel.create({
      title: 'Review Event',
      description: 'Desc',
      category: 'music',
      venue: 'Hall A',
      startsAt: new Date(Date.now() - 90_000_000),
      endsAt: new Date(Date.now() - 86_400_000),
      capacity: 10,
      status: 'completed',
      organizer: user._id,
    });

    await ReviewModel.create({
      event: event._id,
      author: user._id,
      rating: 5,
      comment: 'Great!',
    });

    await expect(
      ReviewModel.create({
        event: event._id,
        author: user._id,
        rating: 4,
        comment: 'Duplicate',
      })
    ).rejects.toThrow();
  });

  it('enforces unique idempotency key per user and refreshToken hash', async () => {
    const user = await UserModel.create({
      name: 'Eve',
      email: 'eve@campus.edu',
      passwordHash: 'hash',
    });

    await IdempotencyKeyModel.create({
      user: user._id,
      key: 'idem-1',
      requestHash: 'abc',
      expiresAt: new Date(Date.now() + 86_400_000),
    });

    await expect(
      IdempotencyKeyModel.create({
        user: user._id,
        key: 'idem-1',
        requestHash: 'def',
        expiresAt: new Date(Date.now() + 86_400_000),
      })
    ).rejects.toThrow();

    await RefreshTokenModel.create({
      user: user._id,
      familyId: 'fam-1',
      tokenHash: 'hash-1',
      expiresAt: new Date(Date.now() + 86_400_000),
    });

    await expect(
      RefreshTokenModel.create({
        user: user._id,
        familyId: 'fam-1',
        tokenHash: 'hash-1',
        expiresAt: new Date(Date.now() + 86_400_000),
      })
    ).rejects.toThrow();
  });
});
