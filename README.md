# Lena-Dena: Rental Marketplace (MERN)

> *Lena-Dena* is Hindi for "give and take".

People buy expensive things they only use a few times: a DSLR for one trip, a drill for one shelf, a tent for one weekend. Lena-Dena lets owners list those items for rent and lets renters book them for specific dates. Owners approve requests, and the system blocks double bookings.

**Status:** in progress. This README grows with each milestone.

## Tech stack

| Layer    | Technology |
|----------|------------|
| Frontend | React 19, Vite, React Router, Axios |
| Backend  | Node.js, Express 5 |
| Database | MongoDB Atlas with Mongoose |
| Auth & validation | JWT, bcryptjs, zod, express-rate-limit |
| Testing | Vitest, Supertest, mongodb-memory-server |

## Project structure

```
lena-dena/
├── client/                 # React app (Vite)
│   └── src/
│       ├── api/            # axios instance + one file of API calls per feature
│       ├── components/     # reusable UI (layout, cards, forms)
│       └── pages/          # one component per route
└── server/                 # Express API
    └── src/
        ├── config/         # env validation, DB connection
        ├── controllers/    # request handlers (business logic)
        ├── middleware/     # auth, validation, error handling
        ├── models/         # Mongoose schemas
        ├── routes/         # URL -> controller mapping
        ├── utils/          # helpers (ApiError, ...)
        ├── app.js          # builds the Express app (imported by tests)
        └── server.js       # connects to MongoDB, then starts listening
```

## Getting started

### Prerequisites
- Node.js 20.6 or newer
- A MongoDB connection string (free MongoDB Atlas cluster, or a local `mongod`)

### Install
```bash
git clone <repo-url>
cd lena-dena
npm run install:all
```

### Configure
```bash
cp server/.env.example server/.env.development
```
Then set `MONGO_URI` and `JWT_SECRET` in `server/.env.development`. `npm run dev` loads that file; `npm start` loads `server/.env.production` if it exists (on a host such as Render, set the variables in its dashboard instead).

### Run
```bash
npm run dev
```
- Frontend: http://localhost:5173
- API: http://localhost:5000/api/health

### Test
```bash
npm test --prefix server
```
API tests use Vitest + Supertest against an in-memory MongoDB (`mongodb-memory-server`), so they never touch your real database.

## Features

### Authentication (Milestone 2)
- Register / log in with email and password; passwords hashed with bcrypt (cost 10)
- Stateless JWT auth (`Authorization: Bearer <token>`, 7-day expiry)
- Protected API routes (`protect` middleware) and protected React routes (`<ProtectedRoute>`); after login the user returns to the page they were trying to open
- Profile page: edit name, phone, city, bio, avatar; change password
- Public profile endpoint exposes only non-sensitive fields
- Request validation with zod on the server, mirrored in the client for instant feedback
- Login rate limit (20 attempts / 15 min per IP) and identical error message *and* timing for unknown email vs. wrong password, so accounts can't be enumerated through login
- Changing your password revokes all older tokens (`tokenVersion` in the JWT); password changes limited to 5 / 15 min per account
- Passwords checked against bcrypt's 72-**byte** limit; `JWT_SECRET` must be at least 32 characters

## Known limitations
- **JWT in `localStorage`:** an XSS bug could read the token. Mitigations: React escapes rendered text, the code has no `dangerouslySetInnerHTML`/`eval`, and a password change revokes old tokens. An httpOnly cookie would be safer but needs `SameSite=None` cross-site cookies between Vercel and Render, which browsers increasingly block.
- **Registration reveals existing emails** (409 response). Avoiding that properly needs an email-verification flow, which is out of scope. Mitigated by the IP rate limit.
- **No refresh tokens:** sessions end after 7 days and the user logs in again.
- Rate-limit counters are kept in memory, so they reset on restart and aren't shared between multiple server instances.

## API reference

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET | `/api/health` | – | API and database status |
| POST | `/api/auth/register` | – | Create account → `{ user, token }` |
| POST | `/api/auth/login` | – | Log in → `{ user, token }` |
| GET | `/api/auth/me` | ✔ | Current user |
| PATCH | `/api/auth/me` | ✔ | Update profile (name, phone, city, bio, avatarUrl) |
| PATCH | `/api/auth/me/password` | ✔ | Change password → fresh `{ user, token }` |
| GET | `/api/users/:id` | – | Public profile |

## API response format

Success:
```json
{ "success": true, "data": { } }
```
Error:
```json
{ "success": false, "message": "Validation failed", "details": { "email": "Email is required" } }
```
