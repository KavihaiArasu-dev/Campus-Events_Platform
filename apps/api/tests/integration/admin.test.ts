import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import { createApp } from '../../src/app';
import { UserModel } from '../../src/modules/users/user.model';
import { EventModel } from '../../src/modules/events/event.model';
import { BookingModel } from '../../src/modules/bookings/booking.model';
import { ReviewModel } from '../../src/modules/reviews/review.model';

const TEST_ACCESS_SECRET = 'test-access-secret-at-least-32-chars';

function signToken(userId: string, email: string, role: 'admin' | 'organizer' | 'attendee') {
  return jwt.sign({ sub: userId, email, role }, TEST_ACCESS_SECRET, { expiresIn: '15m' });
}

describe('Admin, Organizer mine & Student reviews integration tests', () => {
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
      ReviewModel.init(),
    ]);
  }, 120_000);

  beforeEach(async () => {
    await Promise.all([
      UserModel.deleteMany({}),
      EventModel.deleteMany({}),
      BookingModel.deleteMany({}),
      ReviewModel.deleteMany({}),
    ]);
  });

  afterAll(async () => {
    await mongoose.disconnect();
    if (replSet) await replSet.stop();
  });

  it('allows admin to create users, rejects duplicates and non-admin callers', async () => {
    const admin = await UserModel.create({ name: 'Admin', email: 'admin@campus.edu', passwordHash: 'h', role: 'admin' });
    const attendee = await UserModel.create({ name: 'Att', email: 'att@campus.edu', passwordHash: 'h', role: 'attendee' });
    const adminToken = signToken(String(admin._id), admin.email, 'admin');
    const attToken = signToken(String(attendee._id), attendee.email, 'attendee');

    const forbidden = await request(app)
      .post('/api/v1/admin/users')
      .set('Authorization', `Bearer ${attToken}`)
      .send({ name: 'X', email: 'x@campus.edu', password: 'Password123!', role: 'organizer' });
    expect(forbidden.status).toBe(403);

    const created = await request(app)
      .post('/api/v1/admin/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'New Org', email: 'org@campus.edu', password: 'Password123!', role: 'organizer' });
    expect(created.status).toBe(201);
    expect(created.body.user.role).toBe('organizer');
    expect(created.body.user).not.toHaveProperty('passwordHash');

    const dup = await request(app)
      .post('/api/v1/admin/users')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Dup', email: 'org@campus.edu', password: 'Password123!', role: 'attendee' });
    expect(dup.status).toBe(409);

    const selfChange = await request(app)
      .patch(`/api/v1/admin/users/${admin._id}/role`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ role: 'attendee' });
    expect(selfChange.status).toBe(409);
  });

  it('serves admin overview, users, events, bookings, reviews, /events/mine, and /reviews/me', async () => {
    const admin = await UserModel.create({ name: 'Admin', email: 'admin@campus.edu', passwordHash: 'h', role: 'admin' });
    const org = await UserModel.create({ name: 'Org', email: 'org@campus.edu', passwordHash: 'h', role: 'organizer' });
    const att = await UserModel.create({ name: 'Att', email: 'att@campus.edu', passwordHash: 'h', role: 'attendee' });

    const event = await EventModel.create({
      title: 'Admin Test Event',
      description: 'Desc',
      category: 'tech',
      venue: 'Hall A',
      startsAt: new Date(Date.now() + 86_400_000),
      endsAt: new Date(Date.now() + 90_000_000),
      capacity: 10,
      confirmedCount: 1,
      status: 'completed',
      organizer: org._id,
    });
    await BookingModel.create({ event: event._id, attendee: att._id, status: 'confirmed' });
    await ReviewModel.create({ event: event._id, author: att._id, rating: 5, comment: 'Great!' });

    const adminToken = signToken(String(admin._id), admin.email, 'admin');
    const orgToken = signToken(String(org._id), org.email, 'organizer');
    const attToken = signToken(String(att._id), att.email, 'attendee');

    const overview = await request(app).get('/api/v1/admin/overview').set('Authorization', `Bearer ${adminToken}`);
    expect(overview.status).toBe(200);
    expect(overview.body.stats.totalUsers).toBe(3);

    const users = await request(app)
      .get('/api/v1/admin/users?role=organizer&search=org')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(users.status).toBe(200);
    expect(users.body.items).toHaveLength(1);

    const events = await request(app).get('/api/v1/admin/events').set('Authorization', `Bearer ${adminToken}`);
    expect(events.status).toBe(200);
    expect(events.body.items).toHaveLength(1);

    const bookings = await request(app)
      .get('/api/v1/admin/bookings?status=confirmed')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(bookings.status).toBe(200);
    expect(bookings.body.items).toHaveLength(1);

    const reviews = await request(app)
      .get('/api/v1/admin/reviews?rating=5')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(reviews.status).toBe(200);
    expect(reviews.body.items).toHaveLength(1);

    const mine = await request(app).get('/api/v1/events/mine').set('Authorization', `Bearer ${orgToken}`);
    expect(mine.status).toBe(200);
    expect(mine.body.items).toHaveLength(1);

    const myReviews = await request(app).get('/api/v1/reviews/me').set('Authorization', `Bearer ${attToken}`);
    expect(myReviews.status).toBe(200);
    expect(myReviews.body.reviews).toHaveLength(1);
  });
});
