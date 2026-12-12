import bcrypt from 'bcryptjs';
import { User } from '../models/User.js';
import { ApiError } from '../utils/ApiError.js';
import { signToken } from '../utils/token.js';

// A real bcrypt hash (same cost as User passwords), made once at startup.
// Login compares against it when the email doesn't exist, so both failure cases
// take the same time and response timing can't reveal which emails are registered.
const DUMMY_HASH = bcrypt.hashSync('timing-safe-dummy-password', 10);

// Login and register both reply with the same shape: { user, token }.
function sendAuth(res, statusCode, user) {
  res.status(statusCode).json({
    success: true,
    data: { user, token: signToken(user) },
  });
}

// POST /api/auth/register
export async function register(req, res) {
  const { name, email, password } = req.body; // already validated by zod

  const exists = await User.exists({ email });
  if (exists) throw ApiError.conflict('An account with this email already exists');

  const user = await User.create({ name, email, password }); // pre-save hook hashes password
  sendAuth(res, 201, user);
}

// POST /api/auth/login
export async function login(req, res) {
  const { email, password } = req.body;

  // password has select:false on the schema, so ask for it explicitly here.
  const user = await User.findOne({ email }).select('+password');

  // Same message (and same timing) for "no such user" and "wrong password", so
  // attackers can't use this endpoint to discover which emails are registered.
  const passwordOk = user
    ? await user.comparePassword(password)
    : await bcrypt.compare(password, DUMMY_HASH);
  if (!user || !passwordOk) {
    throw ApiError.unauthorized('Incorrect email or password');
  }

  sendAuth(res, 200, user);
}

// GET /api/auth/me  (protected)
export async function getMe(req, res) {
  res.json({ success: true, data: { user: req.user } });
}

// Fields a user may edit on their own profile. Enforced here as well as in
// updateProfileSchema, so a future schema change can't silently allow
// `role` or `email` through (defence in depth).
const EDITABLE_PROFILE_FIELDS = ['name', 'phone', 'city', 'bio', 'avatarUrl'];

// PATCH /api/auth/me  (protected)
export async function updateMe(req, res) {
  for (const field of EDITABLE_PROFILE_FIELDS) {
    if (req.body[field] !== undefined) req.user[field] = req.body[field];
  }
  await req.user.save();
  res.json({ success: true, data: { user: req.user } });
}

// PATCH /api/auth/me/password  (protected)
export async function changePassword(req, res) {
  const { currentPassword, newPassword } = req.body;

  const user = await User.findById(req.user._id).select('+password');
  if (!(await user.comparePassword(currentPassword))) {
    throw ApiError.badRequest('Current password is incorrect', {
      currentPassword: 'Current password is incorrect',
    });
  }

  user.password = newPassword; // re-hashed by the pre-save hook
  user.tokenVersion += 1; // revokes every token issued before now
  await user.save();
  sendAuth(res, 200, user); // fresh token carrying the new version
}
