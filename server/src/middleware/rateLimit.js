import { rateLimit } from 'express-rate-limit';
import { env } from '../config/env.js';

// Slows down password guessing: at most 20 login/register attempts
// per IP every 15 minutes. Disabled in tests so suites can run freely.
export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  skip: () => env.nodeEnv === 'test',
  message: { success: false, message: 'Too many attempts, please try again in 15 minutes' },
});
