import { describe, expect, it } from 'vitest';
import jwt from 'jsonwebtoken';
import { User } from '../src/models/User.js';
import { api, authHeader, createUser } from './helpers.js';

describe('POST /api/auth/register', () => {
  it('creates a user, hashes the password and returns a token', async () => {
    const res = await api()
      .post('/api/auth/register')
      .send({ name: 'Asha Rao', email: 'Asha@Example.com', password: 'secret123' });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.token).toEqual(expect.any(String));
    expect(res.body.data.user).toMatchObject({ name: 'Asha Rao', email: 'asha@example.com', role: 'user' });
    expect(res.body.data.user.password).toBeUndefined();

    // Database check: stored password is a bcrypt hash, not the plain text.
    const stored = await User.findOne({ email: 'asha@example.com' }).select('+password');
    expect(stored.password).not.toBe('secret123');
    expect(stored.password).toMatch(/^\$2[aby]\$/);
  });

  it('rejects invalid input with per-field messages', async () => {
    const res = await api()
      .post('/api/auth/register')
      .send({ name: 'A', email: 'not-an-email', password: 'short' });

    expect(res.status).toBe(400);
    expect(res.body.message).toBe('Validation failed');
    expect(Object.keys(res.body.details)).toEqual(expect.arrayContaining(['name', 'email', 'password']));
  });

  it('rejects a duplicate email with 409', async () => {
    await createUser({ email: 'dup@example.com' });
    const res = await api()
      .post('/api/auth/register')
      .send({ name: 'Someone', email: 'DUP@example.com', password: 'password123' });

    expect(res.status).toBe(409);
  });

  it('ignores attempts to self-assign the admin role', async () => {
    const res = await api()
      .post('/api/auth/register')
      .send({ name: 'Sneaky', email: 'sneaky@example.com', password: 'password123', role: 'admin' });

    expect(res.status).toBe(201);
    expect(res.body.data.user.role).toBe('user');
  });
});

describe('POST /api/auth/login', () => {
  it('logs in with correct credentials', async () => {
    const { user, password } = await createUser();
    const res = await api().post('/api/auth/login').send({ email: user.email, password });

    expect(res.status).toBe(200);
    expect(res.body.data.user._id).toBe(user._id);
    const payload = jwt.verify(res.body.data.token, 'test-secret');
    expect(payload.sub).toBe(user._id);
  });

  it('returns the same 401 message for a wrong password and an unknown email', async () => {
    const { user } = await createUser();
    const wrongPassword = await api().post('/api/auth/login').send({ email: user.email, password: 'wrongpass1' });
    const unknownEmail = await api().post('/api/auth/login').send({ email: 'nobody@example.com', password: 'x' });

    expect(wrongPassword.status).toBe(401);
    expect(unknownEmail.status).toBe(401);
    expect(wrongPassword.body.message).toBe(unknownEmail.body.message);
  });
});

describe('Protected profile routes', () => {
  it('GET /me requires a token', async () => {
    const res = await api().get('/api/auth/me');
    expect(res.status).toBe(401);
  });

  it('GET /me rejects a tampered token', async () => {
    const forged = jwt.sign({ sub: '000000000000000000000000' }, 'wrong-secret');
    const res = await api().get('/api/auth/me').set(authHeader(forged));
    expect(res.status).toBe(401);
  });

  it('GET /me returns the logged-in user', async () => {
    const { user, token } = await createUser();
    const res = await api().get('/api/auth/me').set(authHeader(token));
    expect(res.status).toBe(200);
    expect(res.body.data.user.email).toBe(user.email);
  });

  it('PATCH /me updates allowed fields only', async () => {
    const { token } = await createUser();
    const res = await api()
      .patch('/api/auth/me')
      .set(authHeader(token))
      .send({ city: 'Pune', bio: 'Photographer', role: 'admin', email: 'hijack@example.com' });

    expect(res.status).toBe(200);
    expect(res.body.data.user).toMatchObject({ city: 'Pune', bio: 'Photographer', role: 'user' });
    expect(res.body.data.user.email).not.toBe('hijack@example.com');
  });

  it('PATCH /me/password checks the current password, then allows login with the new one', async () => {
    const { user, token, password } = await createUser();

    const wrong = await api()
      .patch('/api/auth/me/password')
      .set(authHeader(token))
      .send({ currentPassword: 'nottheone1', newPassword: 'newpass456' });
    expect(wrong.status).toBe(400);

    const ok = await api()
      .patch('/api/auth/me/password')
      .set(authHeader(token))
      .send({ currentPassword: password, newPassword: 'newpass456' });
    expect(ok.status).toBe(200);

    const login = await api().post('/api/auth/login').send({ email: user.email, password: 'newpass456' });
    expect(login.status).toBe(200);
  });
});

describe('GET /api/users/:id', () => {
  it('returns public fields only', async () => {
    const { user } = await createUser();
    const res = await api().get(`/api/users/${user._id}`);
    expect(res.status).toBe(200);
    expect(res.body.data.user.name).toBe(user.name);
    expect(res.body.data.user.email).toBeUndefined();
  });

  it('returns 400 for a malformed id', async () => {
    const res = await api().get('/api/users/not-an-id');
    expect(res.status).toBe(400);
  });
});
