import { Router } from 'express';
import { register, login, getMe, updateMe, changePassword } from '../controllers/auth.controller.js';
import { protect } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { authLimiter, passwordChangeLimiter } from '../middleware/rateLimit.js';
import {
  registerSchema,
  loginSchema,
  updateProfileSchema,
  changePasswordSchema,
} from '../validators/auth.validators.js';

const router = Router();

// Middleware runs left to right: rate limit -> validate body -> controller.
router.post('/register', authLimiter, validate({ body: registerSchema }), register);
router.post('/login', authLimiter, validate({ body: loginSchema }), login);

router.get('/me', protect, getMe);
router.patch('/me', protect, validate({ body: updateProfileSchema }), updateMe);
router.patch(
  '/me/password',
  protect,
  passwordChangeLimiter,
  validate({ body: changePasswordSchema }),
  changePassword
);

export default router;
