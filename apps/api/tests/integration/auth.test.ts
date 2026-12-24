import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import { createApp } from '../../src/app';
import { UserModel } from '../../src/modules/users/user.model';
import { RefreshTokenModel } from '../../src/modules/auth/auth.model';
import { authenticate, requireRole } from '../../src/middleware/auth';
import { errorHandler } from '../../src/middleware/errorHandler';

const TEST_ACCESS_SECRET = 'test-access-secret-at-least-32-chars';
const TEST_REFRESH_SECRET = 'test-refresh-secret-at-least-32-chars';

function extractRefreshCookie(setCookieHeader: string | string[] | undefined): string {
  const list = Array.isArray(setCookieHeader) ? setCookieHeader : setCookieHeader ? [setCookieHeader] : [];
  const cookie = list.find((c) => c.startsWith('refreshToken='));
  if (!cookie) {
    throw new Error('refreshToken cookie not found');
  }
  return cookie.split(';')[0]!;
}

describe('Auth & Authorization integration tests', () => {
  let replSet: MongoMemoryReplSet;
  const app = createApp();

  // Mount a small protected admin-only route for RBAC verification.
  app.get('/api/v1/test-admin-only', authenticate, requireRole('admin'), (_req, res) => {
    res.status(200).json({ ok: true });
  });
  app.use(errorHandler);

  beforeAll(async () => {
    process.env.NODE_ENV = 'test';
    process.env.JWT_ACCESS_SECRET = TEST_ACCESS_SECRET;
    process.env.JWT_REFRESH_SECRET = TEST_REFRESH_SECRET;
    replSet = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
    await mongoose.connect(replSet.getUri());
    await Promise.all([UserModel.init(), RefreshTokenModel.init()]);
  }, 120_000);

  beforeEach(async () => {
    await Promise.all([UserModel.deleteMany({}), RefreshTokenModel.deleteMany({})]);
  });

  afterAll(async () => {
    await mongoose.disconnect();
    if (replSet) {
      await replSet.stop();
    }
  });

  it('registers a user as attendee, hashes password, and ignores client role', async () => {
    const res = await request(app).post('/api/v1/auth/register').send({
      name: 'Alice Student',
      email: 'ALICE@campus.edu',
      password: 'Password123!',
      role: 'admin',
    });

    expect(res.status).toBe(201);
    expect(res.body.user.email).toBe('alice@campus.edu');
    expect(res.body.user.role).toBe('attendee');
    expect(res.body.user).not.toHaveProperty('passwordHash');

    const stored = await UserModel.findOne({ email: 'alice@campus.edu' }).select('+passwordHash');
    expect(stored).not.toBeNull();
    expect(stored!.passwordHash).not.toBe('Password123!');
    expect(stored!.passwordHash.startsWith('$2')).toBe(true);
  });

  it('rejects duplicate email and invalid registration input', async () => {
    await request(app).post('/api/v1/auth/register').send({
      name: 'Alice',
      email: 'alice@campus.edu',
      password: 'Password123!',
    });

    const dup = await request(app).post('/api/v1/auth/register').send({
      name: 'Alice 2',
      email: 'alice@campus.edu',
      password: 'Password123!',
    });
    expect(dup.status).toBe(409);
    expect(dup.body.error.code).toBe('EMAIL_TAKEN');

    const invalid = await request(app).post('/api/v1/auth/register').send({
      name: 'A',
      email: 'not-an-email',
      password: 'short',
    });
    expect(invalid.status).toBe(400);
    expect(invalid.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('logs in, sets httpOnly cookie, never returns refreshToken in JSON, and rejects bad creds / NoSQL injection', async () => {
    await request(app).post('/api/v1/auth/register').send({
      name: 'Bob',
      email: 'bob@campus.edu',
      password: 'Password123!',
    });

    const nosql = await request(app).post('/api/v1/auth/login').send({
      email: 'bob@campus.edu',
      password: { $ne: null },
    });
    expect(nosql.status).toBe(400);

    const wrong = await request(app).post('/api/v1/auth/login').send({
      email: 'bob@campus.edu',
      password: 'WrongPassword!',
    });
    expect(wrong.status).toBe(401);

    const ok = await request(app).post('/api/v1/auth/login').send({
      email: 'bob@campus.edu',
      password: 'Password123!',
    });
    expect(ok.status).toBe(200);
    expect(ok.body.accessToken).toBeTruthy();
    expect(ok.body).not.toHaveProperty('refreshToken');

    const cookieHeader = String(ok.headers['set-cookie']);
    expect(cookieHeader).toContain('refreshToken=');
    expect(cookieHeader).toContain('HttpOnly');
  });

  it('protects /auth/me against missing, invalid, and expired access tokens', async () => {
    const missing = await request(app).get('/api/v1/auth/me');
    expect(missing.status).toBe(401);

    const invalid = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', 'Bearer not-a-valid-jwt');
    expect(invalid.status).toBe(401);

    const expired = jwt.sign(
      { sub: new mongoose.Types.ObjectId().toString(), email: 'x@campus.edu', role: 'attendee' },
      TEST_ACCESS_SECRET,
      { expiresIn: '-10s' }
    );
    const expiredRes = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${expired}`);
    expect(expiredRes.status).toBe(401);
    expect(expiredRes.body.error.code).toBe('TOKEN_EXPIRED');
  });

  it('rotates refresh token on use and revokes entire family on reuse', async () => {
    await request(app).post('/api/v1/auth/register').send({
      name: 'Carol',
      email: 'carol@campus.edu',
      password: 'Password123!',
    });

    const loginRes = await request(app).post('/api/v1/auth/login').send({
      email: 'carol@campus.edu',
      password: 'Password123!',
    });
    const cookie1 = extractRefreshCookie(loginRes.headers['set-cookie']);

    const refreshRes = await request(app).post('/api/v1/auth/refresh').set('Cookie', [cookie1]);
    expect(refreshRes.status).toBe(200);
    expect(refreshRes.body.accessToken).toBeTruthy();
    const cookie2 = extractRefreshCookie(refreshRes.headers['set-cookie']);
    expect(cookie2).not.toBe(cookie1);

    // Replaying old cookie1 must fail AND revoke cookie2's family.
    const replayRes = await request(app).post('/api/v1/auth/refresh').set('Cookie', [cookie1]);
    expect(replayRes.status).toBe(401);
    expect(replayRes.body.error.code).toBe('REFRESH_TOKEN_REUSED');

    const afterRevoke = await request(app).post('/api/v1/auth/refresh').set('Cookie', [cookie2]);
    expect(afterRevoke.status).toBe(401);
  });

  it('revokes refresh token on logout and enforces RBAC on protected routes', async () => {
    await request(app).post('/api/v1/auth/register').send({
      name: 'Dave',
      email: 'dave@campus.edu',
      password: 'Password123!',
    });

    const loginRes = await request(app).post('/api/v1/auth/login').send({
      email: 'dave@campus.edu',
      password: 'Password123!',
    });
    const accessToken = loginRes.body.accessToken as string;
    const cookie = extractRefreshCookie(loginRes.headers['set-cookie']);

    const meRes = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${accessToken}`);
    expect(meRes.status).toBe(200);
    expect(meRes.body.user.email).toBe('dave@campus.edu');

    const forbidden = await request(app)
      .get('/api/v1/test-admin-only')
      .set('Authorization', `Bearer ${accessToken}`);
    expect(forbidden.status).toBe(403);

    const logoutRes = await request(app).post('/api/v1/auth/logout').set('Cookie', [cookie]);
    expect(logoutRes.status).toBe(200);

    const afterLogout = await request(app).post('/api/v1/auth/refresh').set('Cookie', [cookie]);
    expect(afterLogout.status).toBe(401);
  });
});
