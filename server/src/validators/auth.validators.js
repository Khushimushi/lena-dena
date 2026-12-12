import { z } from 'zod';

// Request-body rules for the auth endpoints. Kept in one place so the same
// limits apply everywhere and are easy to read in a review.

const email = z.string().trim().toLowerCase().pipe(z.email('Email is not valid'));

const password = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(72, 'Password must be at most 72 characters') // bcrypt only uses the first 72 bytes
  .regex(/[A-Za-z]/, 'Password must contain a letter')
  .regex(/\d/, 'Password must contain a number');

const optionalText = (max) => z.string().trim().max(max).optional();

export const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(60),
  email,
  password,
});

export const loginSchema = z.object({
  email,
  password: z.string().min(1, 'Password is required'),
});

// Only these fields can be edited from the profile page.
// role/email/password are deliberately excluded (no privilege escalation).
export const updateProfileSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(60).optional(),
  phone: z
    .string()
    .trim()
    .regex(/^[+\d\s-]{0,20}$/, 'Phone can only contain digits, spaces, + and -')
    .optional(),
  city: optionalText(60),
  bio: optionalText(500),
  avatarUrl: z.union([z.literal(''), z.url('Avatar must be a valid URL')]).optional(),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required'),
  newPassword: password,
});
