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
| Uploads | multer (memory storage), sharp (resize/convert) |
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
        ├── services/       # logic shared by controllers (image ownership, ...)
        ├── validators/     # zod schemas for bodies, queries, params
        ├── constants/      # categories, conditions (single source of truth)
        ├── utils/          # helpers (ApiError, token, escapeRegex)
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

### Demo data (optional)
```bash
npm run seed --prefix server
```
Creates 3 demo accounts and 12 listings. Log in as `priya@example.com`, `arjun@example.com` or `demo@example.com`, password `demo12345`. Re-running only replaces the demo accounts' listings.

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

### Marketplace & listings (Milestone 3)
- List an item with title, description, category, condition, daily price (₹), city and up to 5 photos
- Photo upload with instant previews; choose the cover photo. The server resizes to max 1200px WebP, strips EXIF (e.g. GPS) and rejects files that aren't real images even if renamed
- Browse page: search (title/description), category, city and price-range filters, sort (newest, price ↑/↓, top rated), pagination
- Filters live in the URL (`/?q=tent&category=outdoor&sort=price_asc`), so searches are shareable and survive refresh/back
- Item details page with gallery and owner info (public fields only)
- Owners can edit, pause/resume (hidden from search) or delete their listings; only the owner can change a listing, and only with photos they uploaded

## Known limitations
- **JWT in `localStorage`:** an XSS bug could read the token. Mitigations: React escapes rendered text, the code has no `dangerouslySetInnerHTML`/`eval`, and a password change revokes old tokens. An httpOnly cookie would be safer but needs `SameSite=None` cross-site cookies between Vercel and Render, which browsers increasingly block.
- **Registration reveals existing emails** (409 response). Avoiding that properly needs an email-verification flow, which is out of scope. Mitigated by the IP rate limit.
- **No refresh tokens:** sessions end after 7 days and the user logs in again.
- Rate-limit counters are kept in memory, so they reset on restart and aren't shared between multiple server instances.
- **Photos are stored in MongoDB** (~100–200 KB each after compression), not object storage. That keeps setup to a single service and survives redeploys on hosts with temporary disks, but Atlas's free tier (512 MB) limits it to a few thousand photos. Uploads are capped at 30 requests per user per hour. Moving to S3/Cloudinary later only changes `image.controller.js` and `imageUrl()`.
- Photos uploaded in the form but never saved to a listing stay in the database (no cleanup job yet).
- Search uses case-insensitive regex (it supports partial words like "cam"), which scans the collection. That's fine at this scale; a large catalogue would need MongoDB Atlas Search.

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
| GET | `/api/items` | – | Browse: `q, category, city, minPrice, maxPrice, sort, page, limit` → `{ items, pagination }` |
| GET | `/api/items/categories` | – | Categories and conditions |
| GET | `/api/items/mine` | ✔ | Your listings, including paused ones |
| GET | `/api/items/:id` | – | Item details (paused items: owner only) |
| POST | `/api/items` | ✔ | Create a listing |
| PATCH | `/api/items/:id` | owner | Update a listing / pause (`isActive`) |
| DELETE | `/api/items/:id` | owner | Delete a listing and its photos |
| POST | `/api/images` | ✔ | Upload up to 5 photos (multipart field `images`) → ids |
| GET | `/api/images/:id` | – | Serve a photo (cached long-term) |

## API response format

Success:
```json
{ "success": true, "data": { } }
```
Error:
```json
{ "success": false, "message": "Validation failed", "details": { "email": "Email is required" } }
```
