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
- A MongoDB connection string: a free MongoDB Atlas cluster, or a local `mongod` running as a replica set (bookings use transactions)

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
Creates 3 demo accounts, 12 listings and 9 reviewed past rentals. Log in as `priya@example.com`, `arjun@example.com` or `demo@example.com`, password `demo12345`. Re-running only replaces the demo accounts' listings, bookings and reviews.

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

### Bookings (Milestone 4)
- Availability calendar on each item: booked days are struck through, past days disabled, and a selected range can't cross booked days or exceed 30 days
- Live price preview (`days × price/day`); the **server** recomputes the total from its own copy of the price, so a request can't set its own total. The price is snapshotted on the booking, so later price changes don't affect it
- Lifecycle: `pending → accepted → completed`, or `rejected` / `cancelled`. A single transition table in `booking.service.js` defines who may do what:
  | From | To | Who | Rule |
  |---|---|---|---|
  | pending | accepted / rejected | owner | |
  | pending | cancelled | renter | |
  | accepted | cancelled | owner or renter | only before the start date |
  | accepted | completed | owner ("mark as returned") | only once the rental has started |
- **No double bookings, even under a race.** Accepting runs in a MongoDB transaction that re-checks for overlaps and writes to the item, so two simultaneous acceptances for the same item conflict and MongoDB retries one, which then sees the clash. A test fires two accepts at once and expects exactly one to win. Removing the protection makes that test fail (both get accepted). Creating a request uses the same transaction, so a double-click can't create two identical requests (a bug found by Code0's bug hunt; see `CODE0_LOG.md`)
- Accepting a request automatically declines other pending requests for overlapping dates
- Dates are calendar days (`YYYY-MM-DD`, both ends inclusive, so 14–16 Dec = 3 days) stored at UTC midnight, so they never shift with time zones; "today" is India time
- Contact details (email, phone) are only shared between renter and owner once a booking is accepted
- Bookings page with "My rentals" / "Requests for my items" views and status filters
- Listings with pending or upcoming bookings can't be deleted (pause instead); past bookings keep the item title if the listing is deleted later

### Dashboard (Milestone 5)
- One page for both sides of the marketplace, and where you land after logging in
- Stat cards: requests waiting for your answer, upcoming bookings on your items, earnings (completed) plus confirmed income (accepted), your own upcoming rentals
- Action lists: **Needs your response** (accept/decline inline), **Out on rent** (items with a renter now, flagged *overdue* after the end date; mark as returned), **Your upcoming rentals**
- Listings table with per-item pending/upcoming counts and earnings, plus edit and pause/resume; it turns into stacked cards on mobile
- Served by a single `GET /api/dashboard` call.

### Reviews
- After the owner marks a rental returned, the renter can leave a 1–5 star rating and an optional comment, **once per rental**. Only real, completed rentals can be reviewed, so every review comes from someone who actually used the item
- Item pages show the average, the count and the reviews (newest first, "show more" paging); browse cards show the rating, and "Top rated" sorting uses it
- The star picker is built on radio buttons, so it works with the keyboard and screen readers
- **Consistent ratings:** saving the review, marking the booking reviewed and updating the item's average happen in one transaction. The average is updated by MongoDB itself in one atomic update (`newAvg = (avg × count + rating) / (count + 1)`), so simultaneous reviews can't overwrite each other. A unique index on `booking` is the final guard against double reviews (tested with two simultaneous submissions)
- Demo data includes 9 reviewed past rentals

### In-app notifications
- A bell in the navbar with an unread badge, plus a dropdown of the latest 20; click one to jump to the right page (it's marked read), or "Mark all as read"
- Sent for: new booking request (to the owner); accepted, declined, or **auto-declined because the dates were taken** (to the renter); cancelled (to the other side); marked returned, with a nudge to leave a review (to the renter); new review (to the owner)
- **Saved in the same transaction as the change they describe**, so a change that fails and rolls back never leaves a notification behind
- The badge checks `GET /api/notifications/unread-count` (one indexed count) every 30 s, **only while the tab is visible**, and again when you return to the tab or change page
- A MongoDB TTL index deletes notifications automatically after 90 days Counts and sums are computed by MongoDB aggregation pipelines (`$group` + `$cond`), not by loading every booking into Node, and every query is scoped to the logged-in user

## Known limitations
- **JWT in `localStorage`:** an XSS bug could read the token. Mitigations: React escapes rendered text, the code has no `dangerouslySetInnerHTML`/`eval`, and a password change revokes old tokens. An httpOnly cookie would be safer but needs `SameSite=None` cross-site cookies between Vercel and Render, which browsers increasingly block.
- **Registration reveals existing emails** (409 response). Avoiding that properly needs an email-verification flow, which is out of scope. Mitigated by the IP rate limit.
- **No refresh tokens:** sessions end after 7 days and the user logs in again.
- Rate-limit counters are kept in memory, so they reset on restart and aren't shared between multiple server instances.
- **Photos are stored in MongoDB** (~100–200 KB each after compression), not object storage. That keeps setup to a single service and survives redeploys on hosts with temporary disks, but Atlas's free tier (512 MB) limits it to a few thousand photos. Uploads are capped at 30 requests per user per hour. Moving to S3/Cloudinary later only changes `image.controller.js` and `imageUrl()`.
- Photos uploaded in the form but never saved to a listing stay in the database (no cleanup job yet).
- Search uses case-insensitive regex (it supports partial words like "cam"), which scans the collection. That's fine at this scale; a large catalogue would need MongoDB Atlas Search.
- **No payments:** the "total" is an agreed price; renter and owner settle payment and the deposit in person.
- **Requires a MongoDB replica set** (for transactions). Atlas always is one; a plain local `mongod` must be started as a single-node replica set (`mongod --replSet rs0` then `rs.initiate()`).
- Bookings aren't completed automatically: the owner marks an item returned. Accepted bookings whose dates have passed stay "accepted" until then.
- Pending requests aren't expired automatically if the owner never responds (the renter can cancel them).
- Reviews can't be edited or deleted after posting, and owners can't review renters (one-way reviews only).
- **Notifications use polling, not push:** a new notification can take up to 30 seconds to appear. WebSockets or Server-Sent Events would make it instant, but free hosting tiers sleep idle servers and drop long-lived connections, so polling is the more reliable choice here. There are no email notifications.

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
| GET | `/api/items/:id/availability` | – | Accepted date ranges from today on (no renter details) |
| POST | `/api/bookings` | ✔ | Request to book: `{ itemId, startDate, endDate, message? }` (dates `YYYY-MM-DD`) |
| GET | `/api/bookings` | ✔ | `role=renter` (my rentals) or `role=owner` (requests for my items), optional `status` |
| GET | `/api/bookings/:id` | renter/owner | One booking |
| PATCH | `/api/bookings/:id/status` | renter/owner | `{ status: accepted \| rejected \| cancelled \| completed, note? }` |
| GET | `/api/dashboard` | ✔ | Stats, per-listing booking counts/earnings, and action lists for the current user |
| POST | `/api/reviews` | renter | `{ bookingId, rating: 1-5, comment? }`, for a completed rental, once |
| GET | `/api/items/:id/reviews` | – | `page, limit` → `{ reviews, summary: { average, count }, pagination }` |
| GET | `/api/notifications` | ✔ | Latest 20 → `{ notifications, unread }` |
| GET | `/api/notifications/unread-count` | ✔ | `{ unread }` (polled by the navbar) |
| PATCH | `/api/notifications/:id/read` | ✔ | Mark one read (own notifications only) |
| PATCH | `/api/notifications/read-all` | ✔ | Mark all read |

## API response format

Success:
```json
{ "success": true, "data": { } }
```
Error:
```json
{ "success": false, "message": "Validation failed", "details": { "email": "Email is required" } }
```
