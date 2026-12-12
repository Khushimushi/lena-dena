import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';

// A JWT is a signed string holding { sub: userId }. The server can later verify
// the signature with the same secret to trust who the request is from,
// without storing sessions in the database.
export function signToken(userId) {
  return jwt.sign({ sub: String(userId) }, env.jwtSecret, { expiresIn: env.jwtExpiresIn });
}

// Throws if the token is expired, tampered with, or malformed.
export function verifyToken(token) {
  return jwt.verify(token, env.jwtSecret);
}
