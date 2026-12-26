import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import type { UserRole } from '../modules/users/user.model.js';
import { AppError } from '../utils/errors.js';

export interface AuthenticatedUser {
  id: string;
  email: string;
  role: UserRole;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthenticatedUser;
    }
  }
}

export function getAccessSecret(): string {
  const secret = process.env.JWT_ACCESS_SECRET;
  if (!secret || secret.length < 16) {
    throw new Error('JWT_ACCESS_SECRET is not configured');
  }
  return secret;
}

export function authenticate(req: Request, _res: Response, next: NextFunction): void {
  const header = req.header('authorization');
  if (!header || !header.startsWith('Bearer ')) {
    next(new AppError(401, 'UNAUTHORIZED', 'Authentication token is required.'));
    return;
  }

  const token = header.slice('Bearer '.length).trim();
  if (!token) {
    next(new AppError(401, 'UNAUTHORIZED', 'Authentication token is required.'));
    return;
  }

  try {
    const payload = jwt.verify(token, getAccessSecret()) as {
      sub?: string;
      email?: string;
      role?: UserRole;
    };

    if (!payload.sub || !payload.email || !payload.role) {
      next(new AppError(401, 'INVALID_TOKEN', 'Invalid authentication token.'));
      return;
    }

    req.user = {
      id: payload.sub,
      email: payload.email,
      role: payload.role,
    };
    next();
  } catch (err) {
    if (err instanceof jwt.TokenExpiredError) {
      next(new AppError(401, 'TOKEN_EXPIRED', 'Authentication token has expired.'));
      return;
    }
    next(new AppError(401, 'INVALID_TOKEN', 'Invalid authentication token.'));
  }
}

export function optionalAuthenticate(req: Request, _res: Response, next: NextFunction): void {
  const header = req.header('authorization');
  if (!header || !header.startsWith('Bearer ')) {
    next();
    return;
  }
  const token = header.slice('Bearer '.length).trim();
  if (!token) {
    next();
    return;
  }
  try {
    const payload = jwt.verify(token, getAccessSecret()) as {
      sub?: string;
      email?: string;
      role?: UserRole;
    };
    if (payload.sub && payload.email && payload.role) {
      req.user = {
        id: payload.sub,
        email: payload.email,
        role: payload.role,
      };
    }
  } catch {
    // Ignore invalid/expired tokens for optional auth routes; treat as anonymous.
  }
  next();
}

export function requireRole(...allowedRoles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(new AppError(401, 'UNAUTHORIZED', 'Authentication required.'));
      return;
    }
    if (!allowedRoles.includes(req.user.role)) {
      next(new AppError(403, 'FORBIDDEN', 'You do not have permission to perform this action.'));
      return;
    }
    next();
  };
}
