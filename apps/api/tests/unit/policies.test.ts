import { describe, expect, it } from 'vitest';
import { assertCanManageEvent, canSeeUnpublishedEvents } from '../../src/policies/event.policy';
import { loginSchema, registerSchema } from '../../src/modules/auth/auth.validation';
import { createEventSchema } from '../../src/modules/events/event.validation';
import { createReviewSchema } from '../../src/modules/reviews/review.validation';
import type { IEventDocument } from '../../src/modules/events/event.model';
import mongoose from 'mongoose';

describe('Policies & Validation unit tests (Phase 8)', () => {
  const ownerId = new mongoose.Types.ObjectId();
  const otherId = new mongoose.Types.ObjectId();
  const mockEvent = { organizer: ownerId } as unknown as IEventDocument;

  it('allows admin and owning organizer to manage event, rejects others', () => {
    expect(() =>
      assertCanManageEvent({ id: String(otherId), email: 'a@c.edu', role: 'admin' }, mockEvent)
    ).not.toThrow();

    expect(() =>
      assertCanManageEvent({ id: String(ownerId), email: 'o@c.edu', role: 'organizer' }, mockEvent)
    ).not.toThrow();

    expect(() =>
      assertCanManageEvent({ id: String(otherId), email: 'o2@c.edu', role: 'organizer' }, mockEvent)
    ).toThrow();

    expect(() =>
      assertCanManageEvent({ id: String(ownerId), email: 'att@c.edu', role: 'attendee' }, mockEvent)
    ).toThrow();
  });

  it('checks who can see unpublished events', () => {
    expect(canSeeUnpublishedEvents({ id: '1', email: 'a@c.edu', role: 'admin' })).toBe(true);
    expect(canSeeUnpublishedEvents({ id: '1', email: 'o@c.edu', role: 'organizer' })).toBe(true);
    expect(canSeeUnpublishedEvents({ id: '1', email: 'u@c.edu', role: 'attendee' })).toBe(false);
    expect(canSeeUnpublishedEvents(undefined)).toBe(false);
  });

  it('strips unexpected role on register and rejects NoSQL operator on login', () => {
    const reg = registerSchema.safeParse({
      name: 'Alice',
      email: 'alice@campus.edu',
      password: 'Password123!',
      role: 'admin',
    });
    expect(reg.success).toBe(true);
    if (reg.success) {
      expect(reg.data).not.toHaveProperty('role');
    }

    const nosql = loginSchema.safeParse({
      email: 'alice@campus.edu',
      password: { $ne: null },
    });
    expect(nosql.success).toBe(false);
  });

  it('validates event dates and review rating bounds', () => {
    const badEvent = createEventSchema.safeParse({
      title: 'Bad',
      description: 'Desc',
      category: 'tech',
      venue: 'Hall',
      startsAt: '2026-12-25T12:00:00Z',
      endsAt: '2026-12-25T10:00:00Z',
      capacity: 10,
    });
    expect(badEvent.success).toBe(false);

    expect(createReviewSchema.safeParse({ rating: 5, comment: 'ok' }).success).toBe(true);
    expect(createReviewSchema.safeParse({ rating: 6, comment: 'too high' }).success).toBe(false);
    expect(createReviewSchema.safeParse({ rating: 3.5, comment: 'float' }).success).toBe(false);
  });

  it('enforces strong password rules on registerSchema', () => {
    const base = { name: 'Alice', email: 'alice@campus.edu' };
    expect(registerSchema.safeParse({ ...base, password: 'password1!' }).success).toBe(false); // no uppercase
    expect(registerSchema.safeParse({ ...base, password: 'Password!' }).success).toBe(false);  // no digit
    expect(registerSchema.safeParse({ ...base, password: 'Password1' }).success).toBe(false);  // no special char
    expect(registerSchema.safeParse({ ...base, password: 'Pa1!' }).success).toBe(false);       // too short
    expect(registerSchema.safeParse({ ...base, password: 'Password1!' }).success).toBe(true);  // valid
  });
});
