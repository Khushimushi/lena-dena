import { rateLimit } from 'express-rate-limit';
import { env } from '../config/env.js';

const FIFTEEN_MINUTES = 15 * 60 * 1000;
const tooMany = (message) => ({ success: false, message });

// Slows down password guessing on login/register: at most 20 attempts
// per IP every 15 minutes. Disabled in tests so suites can run freely.
export const authLimiter = rateLimit({
  windowMs: FIFTEEN_MINUTES,
  limit: 20,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  skip: () => env.nodeEnv === 'test',
  message: tooMany('Too many attempts, please try again in 15 minutes'),
});

// Image uploads use database storage (Atlas free tier = 512 MB), so cap them:
// 30 upload requests (up to 5 images each) per user per hour.
export const uploadLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  keyGenerator: (req) => `user:${req.user._id}`,
  message: tooMany('Upload limit reached, please try again later'),
});

// Password change: 5 attempts per *account* every 15 minutes. Mount after
// `protect`. Keying by user id (not IP) means someone holding a stolen token
// can't brute-force the current password by rotating IP addresses.
// Not skipped in tests: per-user keys don't collide between test cases.
export const passwordChangeLimiter = rateLimit({
  windowMs: FIFTEEN_MINUTES,
  limit: 5,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  keyGenerator: (req) => `user:${req.user._id}`,
  message: tooMany('Too many password change attempts, please try again in 15 minutes'),
});
