import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import {
  loginController,
  logoutController,
  meController,
  refreshController,
  registerController,
} from './auth.controller.js';
import { loginSchema, registerSchema } from './auth.validation.js';
import { validateBody } from '../../middleware/validate.js';
import { authenticate } from '../../middleware/auth.js';

const authLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: process.env.NODE_ENV === 'test' ? 1000 : 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: {
      code: 'TOO_MANY_REQUESTS',
      message: 'Too many authentication attempts. Please try again later.',
      details: null,
      requestId: 'rate-limit',
    },
  },
});

export const authRouter = Router();

authRouter.post('/register', validateBody(registerSchema), registerController);
authRouter.post('/login', authLimiter, validateBody(loginSchema), loginController);
authRouter.post('/refresh', authLimiter, refreshController);
authRouter.post('/logout', logoutController);
authRouter.get('/me', authenticate, meController);
