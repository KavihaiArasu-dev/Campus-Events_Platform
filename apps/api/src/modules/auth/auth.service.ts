import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { UserModel, type IUserDocument } from '../users/user.model.js';
import { RefreshTokenModel } from './auth.model.js';
import type { AuthSessionResult, SafeUser } from './auth.types.js';
import type { LoginInput, RegisterInput } from './auth.validation.js';
import { AppError } from '../../utils/errors.js';
import { getAccessSecret } from '../../middleware/auth.js';

const BCRYPT_ROUNDS = 10;
const REFRESH_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

function hashToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

function generateRawRefreshToken(): string {
  return crypto.randomBytes(48).toString('base64url');
}

function toSafeUser(user: IUserDocument): SafeUser {
  return {
    id: String(user._id),
    name: user.name,
    email: user.email,
    role: user.role,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

function signAccessToken(user: IUserDocument): string {
  const expiresIn = (process.env.JWT_ACCESS_EXPIRES_IN ?? '15m') as NonNullable<
    jwt.SignOptions['expiresIn']
  >;
  return jwt.sign(
    {
      sub: String(user._id),
      email: user.email,
      role: user.role,
    },
    getAccessSecret(),
    { expiresIn }
  );
}

export async function registerUser(input: RegisterInput): Promise<SafeUser> {
  const email = input.email.trim().toLowerCase();
  const existing = await UserModel.findOne({ email }).lean();
  if (existing) {
    throw new AppError(409, 'EMAIL_TAKEN', 'An account with this email already exists.');
  }

  const passwordHash = await bcrypt.hash(input.password, BCRYPT_ROUNDS);
  // Always assign 'attendee' server-side; never trust role from client input.
  const user = await UserModel.create({
    name: input.name.trim(),
    email,
    passwordHash,
    role: 'attendee',
  });

  return toSafeUser(user);
}

export async function loginUser(input: LoginInput): Promise<AuthSessionResult> {
  const email = input.email.trim().toLowerCase();
  const user = await UserModel.findOne({ email }).select('+passwordHash');

  if (!user || !(await bcrypt.compare(input.password, user.passwordHash))) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid email or password.');
  }

  const familyId = crypto.randomUUID();
  const refreshToken = generateRawRefreshToken();
  const tokenHash = hashToken(refreshToken);
  const refreshExpiresAt = new Date(Date.now() + REFRESH_TTL_MS);

  await RefreshTokenModel.create({
    user: user._id,
    familyId,
    tokenHash,
    expiresAt: refreshExpiresAt,
  });

  const accessToken = signAccessToken(user);
  return {
    user: toSafeUser(user),
    accessToken,
    refreshToken,
    refreshExpiresAt,
  };
}

export async function rotateRefreshToken(rawToken: string): Promise<AuthSessionResult> {
  const tokenHash = hashToken(rawToken);
  const existing = await RefreshTokenModel.findOne({ tokenHash });

  if (!existing) {
    throw new AppError(401, 'INVALID_REFRESH_TOKEN', 'Invalid refresh token.');
  }

  // Reuse detection: a previously revoked token was replayed — revoke the entire family.
  if (existing.revokedAt !== null) {
    await RefreshTokenModel.updateMany(
      { familyId: existing.familyId, revokedAt: null },
      { $set: { revokedAt: new Date() } }
    );
    throw new AppError(401, 'REFRESH_TOKEN_REUSED', 'Refresh token has been revoked.');
  }

  if (existing.expiresAt <= new Date()) {
    existing.revokedAt = new Date();
    await existing.save();
    throw new AppError(401, 'REFRESH_TOKEN_EXPIRED', 'Refresh token has expired.');
  }

  const user = await UserModel.findById(existing.user);
  if (!user) {
    throw new AppError(401, 'INVALID_REFRESH_TOKEN', 'User account no longer exists.');
  }

  const newRefreshToken = generateRawRefreshToken();
  const newTokenHash = hashToken(newRefreshToken);
  const refreshExpiresAt = new Date(Date.now() + REFRESH_TTL_MS);

  existing.revokedAt = new Date();
  existing.replacedByHash = newTokenHash;
  await existing.save();

  await RefreshTokenModel.create({
    user: user._id,
    familyId: existing.familyId,
    tokenHash: newTokenHash,
    expiresAt: refreshExpiresAt,
  });

  const accessToken = signAccessToken(user);
  return {
    user: toSafeUser(user),
    accessToken,
    refreshToken: newRefreshToken,
    refreshExpiresAt,
  };
}

export async function logoutUser(rawToken: string | undefined): Promise<void> {
  if (!rawToken) {
    return;
  }
  const tokenHash = hashToken(rawToken);
  await RefreshTokenModel.findOneAndUpdate(
    { tokenHash, revokedAt: null },
    { $set: { revokedAt: new Date() } }
  );
}

export async function getCurrentUser(userId: string): Promise<SafeUser> {
  const user = await UserModel.findById(userId);
  if (!user) {
    throw new AppError(404, 'USER_NOT_FOUND', 'User not found.');
  }
  return toSafeUser(user);
}
