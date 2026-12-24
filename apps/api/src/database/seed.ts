import bcrypt from 'bcryptjs';
import { loadEnv } from '../config/env.js';
import { connectDatabase, disconnectDatabase } from './connection.js';
import { UserModel } from '../modules/users/user.model.js';
import { EventModel } from '../modules/events/event.model.js';
import { BookingModel } from '../modules/bookings/booking.model.js';
import { ReviewModel } from '../modules/reviews/review.model.js';

const DEFAULT_PASSWORD = process.env.SEED_PASSWORD ?? 'Password123!';

export async function runSeed(): Promise<void> {
  const passwordHash = await bcrypt.hash(DEFAULT_PASSWORD, 10);

  await Promise.all([
    UserModel.init(),
    EventModel.init(),
    BookingModel.init(),
    ReviewModel.init(),
  ]);

  const admin = await UserModel.findOneAndUpdate(
    { email: 'admin@campus.edu' },
    { name: 'Campus Admin', email: 'admin@campus.edu', passwordHash, role: 'admin' },
    { upsert: true, returnDocument: 'after' }
  );

  const organizers = await Promise.all(
    [
      { name: 'Alice Organizer', email: 'organizer1@campus.edu' },
      { name: 'Bob Organizer', email: 'organizer2@campus.edu' },
    ].map((o) =>
      UserModel.findOneAndUpdate(
        { email: o.email },
        { ...o, passwordHash, role: 'organizer' },
        { upsert: true, returnDocument: 'after' }
      )
    )
  );

  const attendees = await Promise.all(
    Array.from({ length: 10 }, (_, i) => ({
      name: `Attendee ${i + 1}`,
      email: `attendee${i + 1}@campus.edu`,
    })).map((a) =>
      UserModel.findOneAndUpdate(
        { email: a.email },
        { ...a, passwordHash, role: 'attendee' },
        { upsert: true, returnDocument: 'after' }
      )
    )
  );

  const existingEvents = await EventModel.countDocuments();
  if (existingEvents > 0) {
    console.log(JSON.stringify({ level: 'info', msg: 'Seed skipped: events already exist', count: existingEvents }));
    return;
  }

  const now = Date.now();
  const day = 24 * 60 * 60 * 1000;

  const org1 = organizers[0]!._id;
  const org2 = organizers[1]!._id;

  const events = await EventModel.insertMany([
    {
      title: 'Intro to TypeScript Workshop',
      description: 'Hands-on session covering strict TypeScript patterns for backend APIs.',
      category: 'workshop',
      venue: 'Lab 101',
      startsAt: new Date(now + 5 * day),
      endsAt: new Date(now + 5 * day + 2 * 3600_000),
      capacity: 30,
      status: 'published',
      organizer: org1,
    },
    {
      title: 'Full Stack Hackathon',
      description: 'Build and demo a campus app in one weekend. Limited seats.',
      category: 'tech',
      venue: 'Main Auditorium',
      startsAt: new Date(now + 7 * day),
      endsAt: new Date(now + 8 * day),
      capacity: 2,
      confirmedCount: 2,
      waitlistSeq: 2,
      status: 'published',
      organizer: org1,
    },
    {
      title: 'Autumn Acoustic Night',
      description: 'Live student performances and open mic evening.',
      category: 'music',
      venue: 'Open Air Amphitheatre',
      startsAt: new Date(now - 5 * day),
      endsAt: new Date(now - 5 * day + 3 * 3600_000),
      capacity: 50,
      confirmedCount: 3,
      averageRating: 4.5,
      reviewCount: 2,
      status: 'completed',
      organizer: org2,
    },
    {
      title: 'Career Fair Prep',
      description: 'Resume reviews and mock interviews with alumni.',
      category: 'career',
      venue: 'Hall B',
      startsAt: new Date(now + 10 * day),
      endsAt: new Date(now + 10 * day + 3 * 3600_000),
      capacity: 40,
      status: 'published',
      organizer: org2,
    },
    {
      title: 'Photography Walk (Draft)',
      description: 'Golden hour campus architecture walk.',
      category: 'arts',
      venue: 'North Gate',
      startsAt: new Date(now + 14 * day),
      endsAt: new Date(now + 14 * day + 2 * 3600_000),
      capacity: 15,
      status: 'draft',
      organizer: org1,
    },
    {
      title: 'Database Internals Seminar',
      description: 'Indexes, transactions, and replica sets in MongoDB 7.',
      category: 'tech',
      venue: 'Room 204',
      startsAt: new Date(now + 12 * day),
      endsAt: new Date(now + 12 * day + 2 * 3600_000),
      capacity: 25,
      status: 'published',
      organizer: org2,
    },
    {
      title: 'Badminton Friendly Cup',
      description: 'Doubles tournament open to all students.',
      category: 'sports',
      venue: 'Sports Complex',
      startsAt: new Date(now + 20 * day),
      endsAt: new Date(now + 20 * day + 4 * 3600_000),
      capacity: 16,
      status: 'published',
      organizer: org1,
    },
    {
      title: 'Cancelled Robotics Demo',
      description: 'Rescheduling to next semester.',
      category: 'tech',
      venue: 'Robotics Lab',
      startsAt: new Date(now + 3 * day),
      endsAt: new Date(now + 3 * day + 2 * 3600_000),
      capacity: 20,
      status: 'cancelled',
      organizer: org2,
    },
    {
      title: 'Entrepreneurship Fireside Chat',
      description: 'Q&A with student founders.',
      category: 'career',
      venue: 'Innovation Hub',
      startsAt: new Date(now + 18 * day),
      endsAt: new Date(now + 18 * day + 2 * 3600_000),
      capacity: 35,
      status: 'published',
      organizer: org1,
    },
    {
      title: 'UI Accessibility Clinic',
      description: 'Practical WCAG checks and keyboard navigation.',
      category: 'workshop',
      venue: 'Design Studio',
      startsAt: new Date(now + 25 * day),
      endsAt: new Date(now + 25 * day + 2 * 3600_000),
      capacity: 20,
      status: 'draft',
      organizer: org2,
    },
  ]);

  const fullEvent = events[1]!;
  const completedEvent = events[2]!;

  // Full event: 2 confirmed + 2 waitlisted
  await BookingModel.insertMany([
    { event: fullEvent._id, attendee: attendees[0]!._id, status: 'confirmed' },
    { event: fullEvent._id, attendee: attendees[1]!._id, status: 'confirmed' },
    { event: fullEvent._id, attendee: attendees[2]!._id, status: 'waitlisted', waitlistSequence: 1 },
    { event: fullEvent._id, attendee: attendees[3]!._id, status: 'waitlisted', waitlistSequence: 2 },
    // Completed event bookings
    { event: completedEvent._id, attendee: attendees[0]!._id, status: 'confirmed' },
    { event: completedEvent._id, attendee: attendees[1]!._id, status: 'confirmed' },
    { event: completedEvent._id, attendee: attendees[2]!._id, status: 'confirmed' },
  ]);

  await ReviewModel.insertMany([
    { event: completedEvent._id, author: attendees[0]!._id, rating: 5, comment: 'Amazing atmosphere!' },
    { event: completedEvent._id, author: attendees[1]!._id, rating: 4, comment: 'Great music and sound.' },
  ]);

  console.log(
    JSON.stringify({
      level: 'info',
      msg: 'Database seeded',
      admin: admin.email,
      organizers: organizers.length,
      attendees: attendees.length,
      events: events.length,
    })
  );
}

if (require.main === module) {
  const env = loadEnv();
  connectDatabase(env.MONGODB_URI)
    .then(() => runSeed())
    .then(() => disconnectDatabase())
    .catch((err) => {
      console.error(JSON.stringify({ level: 'error', msg: 'Seed failed', error: String(err) }));
      process.exit(1);
    });
}
