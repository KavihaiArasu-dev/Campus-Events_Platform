import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import { createApp } from '../../src/app';
import { UserModel } from '../../src/modules/users/user.model';
import { EventModel } from '../../src/modules/events/event.model';
import { BookingModel } from '../../src/modules/bookings/booking.model';

const TEST_ACCESS_SECRET = 'test-access-secret-at-least-32-chars';

function signToken(userId: string, email: string, role: 'admin' | 'organizer' | 'attendee') {
  return jwt.sign({ sub: userId, email, role }, TEST_ACCESS_SECRET, { expiresIn: '15m' });
}

describe('Events integration tests (Phase 4)', () => {
  let replSet: MongoMemoryReplSet;
  const app = createApp();

  beforeAll(async () => {
    process.env.NODE_ENV = 'test';
    process.env.JWT_ACCESS_SECRET = TEST_ACCESS_SECRET;
    replSet = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
    await mongoose.connect(replSet.getUri());
    await Promise.all([UserModel.init(), EventModel.init(), BookingModel.init()]);
  }, 120_000);

  beforeEach(async () => {
    await Promise.all([
      UserModel.deleteMany({}),
      EventModel.deleteMany({}),
      BookingModel.deleteMany({}),
    ]);
  });

  afterAll(async () => {
    await mongoose.disconnect();
    if (replSet) await replSet.stop();
  });

  async function seedOrganizer(email: string) {
    const user = await UserModel.create({
      name: 'Org',
      email,
      passwordHash: 'hash',
      role: 'organizer',
    });
    return { user, token: signToken(String(user._id), user.email, 'organizer') };
  }

  it('T5: forbids organizer A from editing organizer B event', async () => {
    const orgA = await seedOrganizer('orga@campus.edu');
    const orgB = await seedOrganizer('orgb@campus.edu');

    const created = await request(app)
      .post('/api/v1/events')
      .set('Authorization', `Bearer ${orgB.token}`)
      .send({
        title: 'Org B Event',
        description: 'Desc',
        category: 'tech',
        venue: 'Hall 1',
        startsAt: new Date(Date.now() + 86_400_000).toISOString(),
        endsAt: new Date(Date.now() + 90_000_000).toISOString(),
        capacity: 20,
      });
    expect(created.status).toBe(201);

    const forbidden = await request(app)
      .patch(`/api/v1/events/${created.body.event._id}`)
      .set('Authorization', `Bearer ${orgA.token}`)
      .send({ title: 'Hacked' });
    expect(forbidden.status).toBe(403);
  });

  it('T6: rejects stale version update with 412 and writes nothing', async () => {
    const org = await seedOrganizer('org@campus.edu');
    const created = await request(app)
      .post('/api/v1/events')
      .set('Authorization', `Bearer ${org.token}`)
      .send({
        title: 'Original Title',
        description: 'Desc',
        category: 'workshop',
        venue: 'Lab 1',
        startsAt: new Date(Date.now() + 86_400_000).toISOString(),
        endsAt: new Date(Date.now() + 90_000_000).toISOString(),
        capacity: 15,
      });
    const eventId = created.body.event._id;
    expect(created.body.event.version).toBe(1);

    const updated = await request(app)
      .patch(`/api/v1/events/${eventId}`)
      .set('Authorization', `Bearer ${org.token}`)
      .set('If-Match', '"1"')
      .send({ title: 'Updated Title' });
    expect(updated.status).toBe(200);
    expect(updated.body.event.version).toBe(2);

    const stale = await request(app)
      .patch(`/api/v1/events/${eventId}`)
      .set('Authorization', `Bearer ${org.token}`)
      .set('If-Match', '"1"')
      .send({ title: 'Stale Write' });
    expect(stale.status).toBe(412);

    const persisted = await EventModel.findById(eventId);
    expect(persisted?.title).toBe('Updated Title');
    expect(persisted?.version).toBe(2);
  });

  it('publishes draft events, rejects invalid transition with 409, and supports cursor pagination', async () => {
    const org = await seedOrganizer('org@campus.edu');
    const ids: string[] = [];

    for (let i = 1; i <= 3; i++) {
      const res = await request(app)
        .post('/api/v1/events')
        .set('Authorization', `Bearer ${org.token}`)
        .send({
          title: `Event ${i}`,
          description: 'Campus session',
          category: 'tech',
          venue: `Room ${i}`,
          startsAt: new Date(Date.now() + i * 86_400_000).toISOString(),
          endsAt: new Date(Date.now() + i * 86_400_000 + 3600_000).toISOString(),
          capacity: 10,
        });
      ids.push(res.body.event._id);
      const pub = await request(app)
        .post(`/api/v1/events/${res.body.event._id}/publish`)
        .set('Authorization', `Bearer ${org.token}`);
      expect(pub.status).toBe(200);
    }

    const dupPublish = await request(app)
      .post(`/api/v1/events/${ids[0]}/publish`)
      .set('Authorization', `Bearer ${org.token}`);
    expect(dupPublish.status).toBe(409);

    const page1 = await request(app).get('/api/v1/events?limit=2');
    expect(page1.status).toBe(200);
    expect(page1.body.items).toHaveLength(2);
    expect(page1.body.nextCursor).toBeTruthy();

    const page2 = await request(app).get(`/api/v1/events?limit=2&cursor=${page1.body.nextCursor}`);
    expect(page2.status).toBe(200);
    expect(page2.body.items).toHaveLength(1);
    expect(page2.body.nextCursor).toBeNull();
  });

  it('cancels event and all active bookings/waitlist entries in one transaction', async () => {
    const org = await seedOrganizer('org@campus.edu');
    const att1 = await UserModel.create({ name: 'A1', email: 'a1@campus.edu', passwordHash: 'h' });
    const att2 = await UserModel.create({ name: 'A2', email: 'a2@campus.edu', passwordHash: 'h' });

    const event = await EventModel.create({
      title: 'Cancel Me',
      description: 'Desc',
      category: 'music',
      venue: 'Stage',
      startsAt: new Date(Date.now() + 86_400_000),
      endsAt: new Date(Date.now() + 90_000_000),
      capacity: 1,
      confirmedCount: 1,
      status: 'published',
      organizer: org.user._id,
    });

    await BookingModel.insertMany([
      { event: event._id, attendee: att1._id, status: 'confirmed' },
      { event: event._id, attendee: att2._id, status: 'waitlisted', waitlistSequence: 1 },
    ]);

    const res = await request(app)
      .post(`/api/v1/events/${event._id}/cancel`)
      .set('Authorization', `Bearer ${org.token}`);
    expect(res.status).toBe(200);
    expect(res.body.event.status).toBe('cancelled');
    expect(res.body.event.confirmedCount).toBe(0);

    const activeLeft = await BookingModel.countDocuments({
      event: event._id,
      status: { $in: ['confirmed', 'waitlisted'] },
    });
    expect(activeLeft).toBe(0);
  });
});
