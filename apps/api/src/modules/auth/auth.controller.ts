import type { NextFunction, Request, Response } from 'express';
import {
  getCurrentUser,
  loginUser,
  logoutUser,
  registerUser,
  rotateRefreshToken,
} from './auth.service.js';
import type { LoginInput, RegisterInput } from './auth.validation.js';
import { AppError } from '../../utils/errors.js';

export const REFRESH_COOKIE_NAME = 'refreshToken';

function getRefreshCookieOptions(expires?: Date) {
  const isProd = process.env.NODE_ENV === 'production';
  const secure = process.env.COOKIE_SECURE === 'true' || isProd;
  const sameSiteRaw = process.env.COOKIE_SAME_SITE ?? 'lax';
  const sameSite = (['lax', 'strict', 'none'].includes(sameSiteRaw) ? sameSiteRaw : 'lax') as
    | 'lax'
    | 'strict'
    | 'none';

  return {
    httpOnly: true,
    secure,
    sameSite,
    path: '/api/v1/auth',
    ...(expires ? { expires } : {}),
  };
}

export async function registerController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const user = await registerUser(req.body as RegisterInput);
    res.status(201).json({ user });
  } catch (err) {
    next(err);
  }
}

export async function loginController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const result = await loginUser(req.body as LoginInput);
    res.cookie(
      REFRESH_COOKIE_NAME,
      result.refreshToken,
      getRefreshCookieOptions(result.refreshExpiresAt)
    );
    res.status(200).json({
      user: result.user,
      accessToken: result.accessToken,
    });
  } catch (err) {
    next(err);
  }
}

export async function refreshController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const rawToken = req.cookies?.[REFRESH_COOKIE_NAME] as string | undefined;
    if (!rawToken) {
      throw new AppError(401, 'MISSING_REFRESH_TOKEN', 'Refresh token cookie is required.');
    }

    const result = await rotateRefreshToken(rawToken);
    res.cookie(
      REFRESH_COOKIE_NAME,
      result.refreshToken,
      getRefreshCookieOptions(result.refreshExpiresAt)
    );
    res.status(200).json({
      user: result.user,
      accessToken: result.accessToken,
    });
  } catch (err) {
    next(err);
  }
}

export async function logoutController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const rawToken = req.cookies?.[REFRESH_COOKIE_NAME] as string | undefined;
    await logoutUser(rawToken);
    res.clearCookie(REFRESH_COOKIE_NAME, getRefreshCookieOptions());
    res.status(200).json({ message: 'Logged out successfully.' });
  } catch (err) {
    next(err);
  }
}

export async function meController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    if (!req.user) {
      throw new AppError(401, 'UNAUTHORIZED', 'Authentication required.');
    }
    const user = await getCurrentUser(req.user.id);
    res.status(200).json({ user });
  } catch (err) {
    next(err);
  }
}
