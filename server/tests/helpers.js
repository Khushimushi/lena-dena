import request from 'supertest';
import app from '../src/app.js';

export const api = () => request(app);

let counter = 0;

// Registers a fresh user and returns { user, token } for authenticated requests.
export async function createUser(overrides = {}) {
  counter += 1;
  const body = {
    name: `Test User ${counter}`,
    email: `user${counter}@example.com`,
    password: 'password123',
    ...overrides,
  };
  const res = await api().post('/api/auth/register').send(body);
  if (res.status !== 201) throw new Error(`createUser failed: ${JSON.stringify(res.body)}`);
  return { ...res.body.data, password: body.password };
}

export const authHeader = (token) => ({ Authorization: `Bearer ${token}` });
