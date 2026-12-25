import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import { createApp } from '../../src/app';
import { UserModel } from '../../src/modules/users/user.model';
import { EventModel } from '../../src/modules/events/event.model';
import { BookingModel } from '../../src/modules/bookings/booking.model';
import { IdempotencyKeyModel } from '../../src/modules/bookings/idempotency.model';

const TEST_ACCESS_SECRET = 'test-access-secret-at-least-32-chars';

function signToken(userId: string, email: string, role: 'admin' | 'organizer' | 'attendee' = 'attendee') {
  return jwt.sign({ sub: userId, email, role }, TEST_ACCESS_SECRET, { expiresIn: '15m' });
}

describe('Bookings & Waitlist integration tests (Phase 5)', () => {
  let replSet: MongoMemoryReplSet;
  const app = createApp();

  beforeAll(async () => {
    process.env.NODE_ENV = 'test';
    process.env.JWT_ACCESS_SECRET = TEST_ACCESS_SECRET;
    replSet = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
    await mongoose.connect(replSet.getUri());
    await Promise.all([
      UserModel.init(),
      EventModel.init(),
      BookingModel.init(),
      IdempotencyKeyModel.init(),
    ]);
  }, 120_000);

  beforeEach(async () => {
    await Promise.all([
      UserModel.deleteMany({}),
      EventModel.deleteMany({}),
      BookingModel.deleteMany({}),
      IdempotencyKeyModel.deleteMany({}),
    ]);
  });

  afterAll(async () => {
    await mongoose.disconnect();
    if (replSet) await replSet.stop();
  });

  async function createPublishedEvent(capacity: number, startsInMs = 3 * 86_400_000) {
    const org = await UserModel.create({
      name: 'Org',
      email: `org-${Date.now()}-${Math.random()}@campus.edu`,
      passwordHash: 'hash',
      role: 'organizer',
    });
    return EventModel.create({
      title: 'High Demand Event',
      description: 'Concurrency test event',
      category: 'tech',
      venue: 'Auditorium',
      startsAt: new Date(Date.now() + startsInMs),
      endsAt: new Date(Date.now() + startsInMs + 3_600_000),
      capacity,
      status: 'published',
      organizer: org._id,
    });
  }

  it('T1: 50 concurrent bookings for capacity 10 yield 10 confirmed and 40 waitlisted in order', async () => {
    const event = await createPublishedEvent(10);
    const users = await UserModel.insertMany(
      Array.from({ length: 50 }, (_, i) => ({
        name: `User ${i + 1}`,
        email: `u${i + 1}@campus.edu`,
        passwordHash: 'hash',
        role: 'attendee',
      }))
    );

    const responses = await Promise.all(
      users.map((u) =>
        request(app)
          .post('/api/v1/bookings')
          .set('Authorization', `Bearer ${signToken(String(u._id), u.email)}`)
          .send({ eventId: String(event._id) })
      )
    );

    const confirmed = responses.filter((r) => r.status === 201 && r.body.booking.status === 'confirmed');
    const waitlisted = responses.filter((r) => r.status === 202 && r.body.booking.status === 'waitlisted');

    expect(confirmed).toHaveLength(10);
    expect(waitlisted).toHaveLength(40);

    const sequences = waitlisted
      .map((r) => r.body.booking.waitlistSequence as number)
      .sort((a, b) => a - b);
    expect(sequences).toEqual(Array.from({ length: 40 }, (_, i) => i + 1));

    const dbEvent = await EventModel.findById(event._id);
    expect(dbEvent?.confirmedCount).toBe(10);
    expect(dbEvent?.waitlistSeq).toBe(40);
  }, 60_000);

  it('T2: cancelling a confirmed booking promotes the FIFO waitlist head without exceeding capacity', async () => {
    const event = await createPublishedEvent(1);
    const [u1, u2, u3] = await UserModel.insertMany([
      { name: 'U1', email: 'u1@campus.edu', passwordHash: 'h' },
      { name: 'U2', email: 'u2@campus.edu', passwordHash: 'h' },
      { name: 'U3', email: 'u3@campus.edu', passwordHash: 'h' },
    ]);

    const t1 = signToken(String(u1!._id), u1!.email);
    const t2 = signToken(String(u2!._id), u2!.email);
    const t3 = signToken(String(u3!._id), u3!.email);

    const b1 = await request(app)
      .post('/api/v1/bookings')
      .set('Authorization', `Bearer ${t1}`)
      .send({ eventId: String(event._id) });
    const b2 = await request(app)
      .post('/api/v1/bookings')
      .set('Authorization', `Bearer ${t2}`)
      .send({ eventId: String(event._id) });
    const b3 = await request(app)
      .post('/api/v1/bookings')
      .set('Authorization', `Bearer ${t3}`)
      .send({ eventId: String(event._id) });

    expect(b1.body.booking.status).toBe('confirmed');
    expect(b2.body.booking.waitlistSequence).toBe(1);
    expect(b3.body.booking.waitlistSequence).toBe(2);

    const cancelRes = await request(app)
      .delete(`/api/v1/bookings/${b1.body.booking._id}`)
      .set('Authorization', `Bearer ${t1}`);
    expect(cancelRes.status).toBe(200);
    expect(cancelRes.body.promotedBookingId).toBe(b2.body.booking._id);

    const promoted = await BookingModel.findById(b2.body.booking._id);
    const stillWaiting = await BookingModel.findById(b3.body.booking._id);
    const dbEvent = await EventModel.findById(event._id);

    expect(promoted?.status).toBe('confirmed');
    expect(stillWaiting?.status).toBe('waitlisted');
    expect(dbEvent?.confirmedCount).toBe(1);
  });

  it('T4: Idempotency-Key replays same response and rejects different body with 422', async () => {
    const event1 = await createPublishedEvent(5);
    const event2 = await createPublishedEvent(5);
    const user = await UserModel.create({ name: 'Idem', email: 'idem@campus.edu', passwordHash: 'h' });
    const token = signToken(String(user._id), user.email);

    const first = await request(app)
      .post('/api/v1/bookings')
      .set('Authorization', `Bearer ${token}`)
      .set('Idempotency-Key', 'key-abc-123')
      .send({ eventId: String(event1._id) });
    expect(first.status).toBe(201);

    const replay = await request(app)
      .post('/api/v1/bookings')
      .set('Authorization', `Bearer ${token}`)
      .set('Idempotency-Key', 'key-abc-123')
      .send({ eventId: String(event1._id) });
    expect(replay.status).toBe(201);
    expect(replay.body.booking._id).toBe(first.body.booking._id);

    const bookingCount = await BookingModel.countDocuments({ event: event1._id, attendee: user._id });
    expect(bookingCount).toBe(1);

    const differentBody = await request(app)
      .post('/api/v1/bookings')
      .set('Authorization', `Bearer ${token}`)
      .set('Idempotency-Key', 'key-abc-123')
      .send({ eventId: String(event2._id) });
    expect(differentBody.status).toBe(422);
    expect(differentBody.body.error.code).toBe('IDEMPOTENCY_KEY_REUSED');
  });

  it('allows cancellation less than 24h before start and rejects after event starts', async () => {
    const soonEvent = await createPublishedEvent(5, 2 * 3_600_000); // 2 hours away
    const user = await UserModel.create({ name: 'Soon', email: 'soon@campus.edu', passwordHash: 'h' });
    const token = signToken(String(user._id), user.email);

    const booked = await request(app)
      .post('/api/v1/bookings')
      .set('Authorization', `Bearer ${token}`)
      .send({ eventId: String(soonEvent._id) });
    expect(booked.status).toBe(201);

    const cancelSoon = await request(app)
      .delete(`/api/v1/bookings/${booked.body.booking._id}`)
      .set('Authorization', `Bearer ${token}`);
    expect(cancelSoon.status).toBe(200);

    const releasedEvent = await EventModel.findById(soonEvent._id);
    expect(releasedEvent?.confirmedCount).toBe(0);

    // Event that already started must reject cancellation with 409.
    const startedEvent = await createPublishedEvent(5, -3_600_000);
    const lateBooking = await BookingModel.create({
      event: startedEvent._id,
      attendee: user._id,
      status: 'confirmed',
    });
    const cancelAfterStart = await request(app)
      .delete(`/api/v1/bookings/${lateBooking._id}`)
      .set('Authorization', `Bearer ${token}`);
    expect(cancelAfterStart.status).toBe(409);
    expect(cancelAfterStart.body.error.code).toBe('EVENT_ALREADY_STARTED');
  });
});
