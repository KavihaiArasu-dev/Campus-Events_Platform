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

function signToken(userId: string, email: string, role: 'admin' | 'organizer' | 'attendee' = 'attendee') {
  return jwt.sign({ sub: userId, email, role }, TEST_ACCESS_SECRET, { expiresIn: '15m' });
}

describe('Reviews, Admin Role & Analytics integration tests (Phase 6)', () => {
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

  it('T7: rejects review by non-attendee, on unfinished event, and duplicate review', async () => {
    const org = await UserModel.create({ name: 'Org', email: 'org@campus.edu', passwordHash: 'h', role: 'organizer' });
    const attendee = await UserModel.create({ name: 'Att', email: 'att@campus.edu', passwordHash: 'h' });
    const outsider = await UserModel.create({ name: 'Out', email: 'out@campus.edu', passwordHash: 'h' });

    const publishedEvent = await EventModel.create({
      title: 'Unfinished',
      description: 'Desc',
      category: 'tech',
      venue: 'Room 1',
      startsAt: new Date(Date.now() + 86_400_000),
      endsAt: new Date(Date.now() + 90_000_000),
      capacity: 10,
      status: 'published',
      organizer: org._id,
    });
    const completedEvent = await EventModel.create({
      title: 'Finished',
      description: 'Desc',
      category: 'music',
      venue: 'Stage',
      startsAt: new Date(Date.now() - 90_000_000),
      endsAt: new Date(Date.now() - 86_400_000),
      capacity: 10,
      confirmedCount: 1,
      status: 'completed',
      organizer: org._id,
    });
    await BookingModel.create({ event: completedEvent._id, attendee: attendee._id, status: 'confirmed' });

    const attToken = signToken(String(attendee._id), attendee.email);
    const outToken = signToken(String(outsider._id), outsider.email);

    const unfinished = await request(app)
      .post(`/api/v1/events/${publishedEvent._id}/reviews`)
      .set('Authorization', `Bearer ${attToken}`)
      .send({ rating: 5, comment: 'Too early' });
    expect(unfinished.status).toBe(409);

    const nonAttendee = await request(app)
      .post(`/api/v1/events/${completedEvent._id}/reviews`)
      .set('Authorization', `Bearer ${outToken}`)
      .send({ rating: 4, comment: 'Did not go' });
    expect(nonAttendee.status).toBe(403);

    const first = await request(app)
      .post(`/api/v1/events/${completedEvent._id}/reviews`)
      .set('Authorization', `Bearer ${attToken}`)
      .send({ rating: 5, comment: 'Loved it' });
    expect(first.status).toBe(201);

    const dup = await request(app)
      .post(`/api/v1/events/${completedEvent._id}/reviews`)
      .set('Authorization', `Bearer ${attToken}`)
      .send({ rating: 3, comment: 'Again' });
    expect(dup.status).toBe(409);
  });

  it('T8: keeps averageRating and reviewCount exact under parallel create, edit, delete', async () => {
    const org = await UserModel.create({ name: 'Org', email: 'org@campus.edu', passwordHash: 'h', role: 'organizer' });
    const admin = await UserModel.create({ name: 'Admin', email: 'admin@campus.edu', passwordHash: 'h', role: 'admin' });
    const users = await UserModel.insertMany(
      Array.from({ length: 6 }, (_, i) => ({
        name: `U${i + 1}`,
        email: `u${i + 1}@campus.edu`,
        passwordHash: 'h',
      }))
    );

    const event = await EventModel.create({
      title: 'Rating Stress Event',
      description: 'Desc',
      category: 'workshop',
      venue: 'Lab',
      startsAt: new Date(Date.now() - 90_000_000),
      endsAt: new Date(Date.now() - 86_400_000),
      capacity: 10,
      confirmedCount: 6,
      status: 'completed',
      organizer: org._id,
    });

    await BookingModel.insertMany(
      users.map((u) => ({ event: event._id, attendee: u._id, status: 'confirmed' }))
    );

    const ratings = [5, 4, 3, 2, 1, 5];
    const created = await Promise.all(
      users.map((u, i) =>
        request(app)
          .post(`/api/v1/events/${event._id}/reviews`)
          .set('Authorization', `Bearer ${signToken(String(u._id), u.email)}`)
          .send({ rating: ratings[i], comment: `Review ${i + 1}` })
      )
    );
    expect(created.every((r) => r.status === 201)).toBe(true);

    // Parallel edit of first review (5 -> 2) and admin delete of second review (4).
    const r1Id = created[0]!.body.review._id;
    const r2Id = created[1]!.body.review._id;
    const [editRes, delRes] = await Promise.all([
      request(app)
        .patch(`/api/v1/reviews/${r1Id}`)
        .set('Authorization', `Bearer ${signToken(String(users[0]!._id), users[0]!.email)}`)
        .send({ rating: 2 }),
      request(app)
        .delete(`/api/v1/reviews/${r2Id}`)
        .set('Authorization', `Bearer ${signToken(String(admin._id), admin.email, 'admin')}`),
    ]);
    expect(editRes.status).toBe(200);
    expect(delRes.status).toBe(204);

    const allReviews = await ReviewModel.find({ event: event._id }).lean();
    const expectedCount = allReviews.length;
    const expectedAvg =
      Math.round((allReviews.reduce((s, r) => s + r.rating, 0) / expectedCount) * 100) / 100;

    const updatedEvent = await EventModel.findById(event._id);
    expect(updatedEvent?.reviewCount).toBe(expectedCount);
    expect(updatedEvent?.averageRating).toBe(expectedAvg);
  });

  it('allows admin to change user roles and fetch event analytics', async () => {
    const admin = await UserModel.create({ name: 'Admin', email: 'admin@campus.edu', passwordHash: 'h', role: 'admin' });
    const user = await UserModel.create({ name: 'Student', email: 's@campus.edu', passwordHash: 'h' });
    const adminToken = signToken(String(admin._id), admin.email, 'admin');
    const userToken = signToken(String(user._id), user.email, 'attendee');

    await EventModel.create({
      title: 'Tech Talk',
      description: 'Desc',
      category: 'tech',
      venue: 'Hall',
      startsAt: new Date('2026-12-20T10:00:00Z'),
      endsAt: new Date('2026-12-20T12:00:00Z'),
      capacity: 10,
      confirmedCount: 5,
      averageRating: 4.5,
      reviewCount: 2,
      status: 'completed',
      organizer: admin._id,
    });

    const denied = await request(app)
      .get('/api/v1/analytics/events')
      .set('Authorization', `Bearer ${userToken}`);
    expect(denied.status).toBe(403);

    const analytics = await request(app)
      .get('/api/v1/analytics/events')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(analytics.status).toBe(200);
    expect(analytics.body.analytics[0]).toMatchObject({
      category: 'tech',
      month: '2026-12',
      eventCount: 1,
      confirmedBookings: 5,
      fillRatePercent: 50,
      averageRating: 4.5,
    });

    const roleUpdate = await request(app)
      .patch(`/api/v1/admin/users/${user._id}/role`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ role: 'organizer' });
    expect(roleUpdate.status).toBe(200);
    expect(roleUpdate.body.user.role).toBe('organizer');
  });
});
