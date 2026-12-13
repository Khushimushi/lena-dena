# Lena-Dena: Rental Marketplace (MERN)

> *Lena-Dena* is Hindi for "give and take".

People buy expensive things they only use a few times: a DSLR for one trip, a drill for one shelf, a tent for one weekend. **Lena-Dena lets owners list those items for rent and lets renters book them for specific dates.** Owners approve requests, the system guarantees an item is never double-booked, and renters review items after returning them.

- **Live demo:** https://lena-dena-ten.vercel.app (API: https://lena-dena-api.onrender.com/api/health). The free API server sleeps when idle, so the first load can take up to a minute.
- **Repository:** https://github.com/Khushimushi/lena-dena
- **Demo logins** (after seeding): `priya@example.com` / `arjun@example.com` (owners), `demo@example.com` (renter), password `demo12345`

![Browse page](docs/screenshots/browse.jpg)

## Contents
- [Features](#features)
- [Screenshots](#screenshots)
- [Tech stack](#tech-stack)
- [Architecture](#architecture)
- [Getting started](#getting-started)
- [Deployment](#deployment)
- [Testing](#testing)
- [AI usage](#ai-usage)
- [Known limitations](#known-limitations)
- [API reference](#api-reference)

## Features

| Area | What you can do |
|---|---|
| **Accounts** | Register, log in, edit profile, change password |
| **Listings** | List an item with up to 5 photos; edit, pause or delete it |
| **Browse** | Search, filter by category/city/price, sort (newest, price, top rated), paginate; filters live in the URL |
| **Bookings** | Pick dates on an availability calendar, see the price, request; owner accepts/declines; cancel; mark returned |
| **Dashboard** | Requests to answer, items out on rent, upcoming rentals, earnings, per-listing stats |
| **Reviews** | Rate a completed rental 1–5 stars, once; ratings drive "Top rated" |
| **Notifications** | Bell with unread count for every booking and review event |

### Authentication
- Passwords hashed with bcrypt; stateless JWT auth (`Authorization: Bearer`, 7-day expiry) on protected API routes and protected React routes. After login you return to the page you were trying to open
- Validation with zod on the server, mirrored on the client for instant feedback
- **Hardened after a Code0 security review** (see [CODE0_LOG.md](CODE0_LOG.md)):
  - changing your password revokes all older tokens (`tokenVersion` in the JWT);
  - passwords are checked against bcrypt's 72-**byte** limit;
  - password changes are rate-limited per account;
  - `JWT_SECRET` must be at least 32 characters.
- Login gives an identical message *and* response time for an unknown email and a wrong password, so accounts can't be discovered through login; login is rate-limited per IP

### Listings and browsing
- Title, description, category, condition, daily price (₹), city, up to 5 photos with instant previews and a chosen cover photo
- Photos are resized server-side to max 1200 px WebP with EXIF (e.g. GPS) stripped; files that aren't real images are rejected even if renamed
- Only the owner can change a listing, and only with photos they uploaded themselves
- Search, filters and sorting are stored in the URL (`/?q=tent&category=outdoor&sort=price_asc`), so results are shareable and survive refresh

### Bookings
- **Availability calendar:** booked days are struck through and past days disabled; a range can't cross booked days or exceed 30 days
- **Server-side pricing:** the client shows `days × price/day` as a preview; the server recomputes it from its own copy of the price and snapshots it on the booking
- **Lifecycle:** `pending → accepted → completed`, or `rejected` / `cancelled`, defined in one transition table in [`booking.service.js`](server/src/services/booking.service.js):

  | From | To | Who | Rule |
  |---|---|---|---|
  | pending | accepted / rejected | owner | |
  | pending | cancelled | renter | |
  | accepted | cancelled | owner or renter | only before the start date |
  | accepted | completed | owner ("mark as returned") | only once the rental has started |

- **No double bookings, even when two actions happen at the same moment.** Accepting runs in a MongoDB transaction that re-checks for overlaps *and* writes to the item, so two simultaneous acceptances conflict and MongoDB retries one, which then sees the clash. A test fires two accepts at once and expects exactly one to win; with the protection removed, that test fails. Creating a request uses the same mechanism, so a double-click can't create duplicate requests (a bug found by Code0)
- Accepting a request automatically declines other pending requests for overlapping dates, and tells those renters why
- Dates are calendar days (`YYYY-MM-DD`, both ends inclusive: 14–16 Dec = 3 days) stored at UTC midnight, so they never shift with time zones; "today" is India time
- Email and phone are only shared between renter and owner once a booking is accepted
- Listings with pending or upcoming bookings can't be deleted (pause instead); booking history keeps the item title if a listing is deleted later

### Dashboard
- Where you land after logging in, covering both sides of the marketplace: requests to answer, upcoming bookings on your items, earnings (completed) plus confirmed income, your own upcoming rentals
- Action lists: **Needs your response** (accept/decline inline), **Out on rent** (flagged *overdue* after the end date; mark as returned), **Your upcoming rentals**
- A listings table with per-item pending/upcoming counts and earnings, plus edit and pause; it turns into stacked cards on mobile
- One request (`GET /api/dashboard`); counts and sums are computed by MongoDB aggregation pipelines (`$group` + `$cond`) rather than by loading every booking into Node

### Reviews
- Only the renter of a **completed** rental can review it, once, so every review comes from someone who actually used the item
- Item pages show the average, the count and the reviews (newest first, "show more" paging)
- Saving the review, marking the booking reviewed and updating the item's average happen in one transaction. MongoDB updates the average itself in one atomic operation (`newAvg = (avg × count + rating) / (count + 1)`), so simultaneous reviews can't overwrite each other. A unique index on `booking` is the final guard against double reviews
- The star picker is built on radio buttons, so it works with the keyboard and screen readers

### Notifications
- A bell in the navbar with an unread badge and a dropdown of the latest 20; clicking one opens the right page and marks it read
- Sent for: new request (owner); accepted / declined / auto-declined (renter); cancelled (the other side); returned, with a nudge to review (renter); new review (owner)
- Saved **in the same transaction as the change they describe**, so a change that rolls back never leaves a notification behind
- The badge polls one indexed count every 30 s, only while the tab is visible; MongoDB deletes notifications after 90 days (TTL index)

## Screenshots

| Booking with the availability calendar | Reviews |
|---|---|
| ![Item page with date range selected and price summary](docs/screenshots/item-booking.jpg) | ![Item page reviews section](docs/screenshots/reviews.jpg) |
| **Owner dashboard** | **Renter view with a notification** |
| ![Owner dashboard with stats and listings table](docs/screenshots/dashboard.jpg) | ![Notification dropdown and accepted rental](docs/screenshots/notifications.jpg) |

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | React 19, Vite, React Router 7, Axios, plain CSS with design tokens |
| Backend | Node.js 20+, Express 5 |
| Database | MongoDB Atlas with Mongoose (transactions, aggregation, TTL index) |
| Auth & validation | JWT, bcryptjs, zod, express-rate-limit |
| Uploads | multer (memory storage), sharp |
| Testing | Vitest, Supertest, mongodb-memory-server (in-memory replica set) |
| Tooling | oxlint, concurrently |
| Hosting | Render (API), Vercel (frontend), MongoDB Atlas |

## Architecture

```mermaid
flowchart LR
  subgraph Browser
    UI["React SPA<br/>pages + components"] --> AX["axios client<br/>adds JWT, handles 401"]
  end
  AX -- "/api (JSON)" --> R
  subgraph "Express API"
    R[routes] --> MW["middleware<br/>auth · zod validation · rate limits"]
    MW --> C[controllers]
    C --> S["services<br/>booking · review · notification · image"]
    S --> M[Mongoose models]
    C --> M
  end
  M --> DB[("MongoDB Atlas<br/>replica set")]
```

- **Routes** map URLs to handlers; **middleware** authenticates, validates (zod) and rate-limits before a handler runs; **controllers** handle HTTP; **services** hold logic shared across endpoints and anything that needs a transaction (booking rules, ratings, notifications)
- **Errors** are thrown as `ApiError` and turned into one JSON shape by a central error handler; Express 5 forwards async errors automatically
- **Frontend:** one file of API calls per feature in `client/src/api`, auth state in a React context, pages per route, shared UI in `components/`. Pages use a "derived loading" pattern (each response remembers which request it answers), which avoids stale data when navigating quickly

### Data model

```mermaid
erDiagram
  USER ||--o{ ITEM : owns
  USER ||--o{ BOOKING : rents
  ITEM ||--o{ BOOKING : "is booked in"
  ITEM ||--o{ IMAGE : has
  BOOKING ||--o| REVIEW : "may get"
  USER ||--o{ NOTIFICATION : receives
  ITEM {
    string title
    number pricePerDay
    bool isActive
    number ratingAverage
    number ratingCount
  }
  BOOKING {
    date startDate
    date endDate
    number totalPrice
    string status
    string itemTitle
  }
  REVIEW {
    number rating
    string comment
  }
```

A booking stores its own copy of the owner, item title and price, so history stays correct if the listing changes or is deleted.

### Project structure

```
lena-dena/
├── client/src/
│   ├── api/            # axios instance + one file of API calls per feature
│   ├── components/     # layout, items, bookings, reviews, ui
│   ├── context/, hooks/
│   ├── pages/          # one component per route
│   └── utils/          # dates, formatting, validation (mirrors the server rules)
├── server/
│   ├── src/
│   │   ├── config/     # env validation, DB connection
│   │   ├── routes/ → middleware/ → controllers/ → services/ → models/
│   │   ├── validators/ # zod schemas for bodies, queries, params
│   │   ├── constants/, utils/
│   │   ├── app.js      # builds the Express app (imported by tests)
│   │   └── server.js   # connects to MongoDB, then listens
│   ├── scripts/        # seed.js (demo data), attach-seed-photos.js, seed-images/ (photos + CREDITS.md)
│   └── tests/          # API tests
├── docs/screenshots/
└── CODE0_LOG.md        # Code0 activities, verification and outcomes
```

## Getting started

### Prerequisites
- Node.js 20.6 or newer
- A MongoDB connection string: a free MongoDB Atlas cluster, or a local `mongod` running as a replica set (bookings use transactions)

### Install and configure
```bash
git clone https://github.com/Khushimushi/lena-dena.git
cd lena-dena
npm run install:all
cp server/.env.example server/.env.development
```
Set `MONGO_URI` and `JWT_SECRET` (at least 32 characters) in `server/.env.development`. `npm run dev` loads that file; `npm start` loads `server/.env.production` if it exists (on a host such as Render, set the variables in its dashboard instead).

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
Creates 3 demo accounts, 12 listings (each with a real photo) and 9 reviewed past rentals. Re-running only replaces the demo accounts' listings, bookings and reviews; it refuses to run against production without `--force`.

To add the photos to demo listings that were seeded before they existed, without deleting anything:
```bash
npm run seed:photos --prefix server
```
The photos are openly licensed images from Wikimedia Commons; authors and licences are in [`server/scripts/seed-images/CREDITS.md`](server/scripts/seed-images/CREDITS.md).

## Deployment

| Part | Host | Config in this repo |
|---|---|---|
| API | Render (free web service) | [`render.yaml`](render.yaml) Blueprint: root `server`, `npm ci --omit=dev`, `npm start`, health check `/api/health` |
| Frontend | Vercel | [`client/vercel.json`](client/vercel.json): sends every path to `index.html`, so links such as `/dashboard` work on refresh |
| Database | MongoDB Atlas (free M0) | A separate database for production, e.g. `…mongodb.net/lena-dena-prod?…` |

**Environment variables**

| Where | Variable | Value |
|---|---|---|
| Render | `MONGO_URI` | Atlas connection string for the production database |
| Render | `JWT_SECRET` | A new random string of 48+ bytes, different from development |
| Render | `CLIENT_ORIGIN` | The Vercel URL, e.g. `https://lena-dena.vercel.app` |
| Vercel | `VITE_API_URL` | The Render URL plus `/api`, e.g. `https://lena-dena-api.onrender.com/api`. Add it as type **Config**, not Secret: `VITE_` values are built into the public JavaScript, and the API address is public anyway |

**Order:** deploy the API first, then deploy the frontend with `VITE_API_URL` set, then set `CLIENT_ORIGIN` on Render to the Vercel URL. `VITE_API_URL` is built into the JavaScript bundle, so changing it needs a Vercel redeploy. Trailing slashes are stripped from both URLs, so either form works.

**Atlas network access:** Render's free tier has no fixed outbound IP, so Atlas must allow `0.0.0.0/0`. The database is still protected by its username and password, which should be long and random.

**Cold starts:** the free Render service sleeps after about 15 minutes without traffic, and the first request then takes 30–60 s. The frontend allows 60 s per request and shows a "Waking up the server…" banner if `/api/health` hasn't answered within 3 s.

## Testing

```bash
npm test --prefix server
```

**101 API tests in 8 files**, all passing. They run with Vitest + Supertest against an in-memory MongoDB replica set, so they're fast, repeatable and never touch a real database.

| File | Tests | Covers |
|---|---|---|
| `auth.test.js` | 17 | register/login, validation, protected routes, token revocation, byte-length passwords, rate limits |
| `items.test.js` | 17 | uploads, CRUD, ownership, search, filters, sorting, pagination, paused listings |
| `items.edge.test.js` | 15 | upload limits, PATCH ownership, price and pagination edges *(written with Code0)* |
| `bookings.test.js` | 17 | pricing, date validation, overlaps, transitions, **simultaneous accepts**, privacy, delete protection |
| `bookings.bugs.test.js` | 16 | **duplicate-request race**, date helpers, non-overlapping concurrent accepts *(Code0 bug hunt)* |
| `dashboard.test.js` | 6 | aggregated stats, action lists, data isolation between users |
| `reviews.test.js` | 7 | completed-only, renter-only, averages, **simultaneous double submit** |
| `notifications.test.js` | 6 | every event, read/unread, users only see their own |

**How the tests were checked to catch real bugs** (a test that only ever passes proves little):
- For the most important tests, the protecting code was **removed temporarily to confirm the test then fails** (race-safe accepting, PATCH image ownership), then restored
- Security fixes were written **test-first**: each regression test failed against the old code before the fix
- Concurrency tests were run repeatedly, not just once (e.g. the duplicate-request race reproduced in 9/10 runs before the fix and 0/5 after)
- Every feature was also checked end to end in a browser against MongoDB Atlas

Frontend checks: `npm run lint --prefix client` (oxlint) and `npm run build --prefix client`. There are no automated UI tests (see limitations).

## AI usage

Two AI tools were used, in different roles.

**Claude Code (Anthropic), as a pair programmer.** It was used to plan the milestones, propose designs, write and explain the code feature by feature, run the tests and check each feature in a browser. Decisions on scope and trade-offs were made by me (for example: cutting payments, storing photos in MongoDB, polling instead of WebSockets), and I reviewed and committed each milestone myself.

**Code0 (VS Code extension), as an independent reviewer and tester.** It was used for 4 documented activities. Each one recorded what it found, what was **independently verified** (reproduced with tests, mutation checks, reading the code), and what was accepted or rejected. Full details are in **[CODE0_LOG.md](CODE0_LOG.md)**.

| # | Code0 activity | Result |
|---|---|---|
| 1 | **Security review** of authentication | 8 findings. 5 fixed test-first (incl. a HIGH: old tokens stayed valid after a password change), 1 deferred, 1 accepted, 1 rejected with reasons. I implemented HIGH-1 with a `tokenVersion` counter instead of Code0's timestamp suggestion. |
| 2 | **Test writer** for listing and upload edge cases | 15 tests added. Needed 3 drafts: the first had 5 of 12 broken or redundant tests (non-existent imports, wrong expectations). A mutation check proved the final tests catch real regressions. |
| 3 | **Bug hunter** on bookings | Found a **real race condition** (double-submit created duplicate requests), reproduced 9/10 times and fixed with a transaction. Rejected Code0's suggested unique index, which would have blocked legitimate bookings for different dates. |
| 4 | **PR review** of everything built after Activity 3 (41 files) | Code0 said "ready to merge" twice. Checking showed round 1 cited files that don't exist and labelled guesses as confirmed. I pushed back and round 2 was accurate, but **still missed a real race** in the notification badge. I found it myself, reproduced it by forcing the request timing, and fixed it. |

**Lesson:** AI output was treated like a colleague's pull request. Its claims were reproduced before being acted on, its tests had to fail against broken code before they were trusted, and its suggestions were weighed against the design rather than applied as given.

## Known limitations
- **JWT in `localStorage`:** an XSS bug could read the token. Mitigations: React escapes rendered text, the code has no `dangerouslySetInnerHTML`/`eval`, and a password change revokes old tokens. An httpOnly cookie would be safer but needs `SameSite=None` cross-site cookies between Vercel and Render, which browsers increasingly block.
- **Registration reveals existing emails** (409 response). Avoiding that properly needs an email-verification flow, which is out of scope. Mitigated by the IP rate limit.
- **No refresh tokens:** sessions end after 7 days.
- Rate-limit counters are in memory: they reset on restart and aren't shared between server instances.
- **Photos are stored in MongoDB** (~100–200 KB each after compression), not object storage. That keeps setup to one service and survives redeploys on hosts with temporary disks, but Atlas's free tier (512 MB) limits it to a few thousand photos. Moving to S3/Cloudinary only changes `image.controller.js` and `imageUrl()`.
- Photos uploaded in the form but never saved to a listing stay in the database (no cleanup job yet).
- Search uses case-insensitive regex (supports partial words like "cam"), which scans the collection; a large catalogue would need MongoDB Atlas Search.
- **No payments:** the total is an agreed price; payment and deposit are settled in person.
- **Requires a MongoDB replica set** for transactions. Atlas always is one; a local `mongod` must run as a single-node replica set (`mongod --replSet rs0`, then `rs.initiate()`).
- Bookings aren't completed automatically (the owner marks an item returned), and unanswered requests don't expire (the renter can cancel).
- Reviews can't be edited or deleted, and owners can't review renters.
- **Notifications are polled, not pushed:** they can take up to 30 s to appear. WebSockets/SSE would be instant, but free hosting tiers sleep idle servers and drop long-lived connections. No email notifications.
- No automated frontend tests; the UI was verified manually in the browser.
- **Free-tier hosting:** the API sleeps when idle, so the first visit after a quiet spell takes up to a minute (a banner explains the wait). Atlas has to accept connections from any IP, because Render's free tier has no fixed one.

## API reference

All responses use one shape. Success: `{ "success": true, "data": { … } }`. Error: `{ "success": false, "message": "Validation failed", "details": { "email": "Email is required" } }`.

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
| DELETE | `/api/items/:id` | owner | Delete a listing, its photos and reviews (blocked while bookings are active) |
| GET | `/api/items/:id/availability` | – | Accepted date ranges from today on (no renter details) |
| GET | `/api/items/:id/reviews` | – | `page, limit` → `{ reviews, summary: { average, count }, pagination }` |
| POST | `/api/images` | ✔ | Upload up to 5 photos (multipart field `images`) → ids |
| GET | `/api/images/:id` | – | Serve a photo (cached long-term) |
| POST | `/api/bookings` | ✔ | Request: `{ itemId, startDate, endDate, message? }` (dates `YYYY-MM-DD`) |
| GET | `/api/bookings` | ✔ | `role=renter` (my rentals) or `role=owner` (requests for my items), optional `status` |
| GET | `/api/bookings/:id` | renter/owner | One booking |
| PATCH | `/api/bookings/:id/status` | renter/owner | `{ status: accepted \| rejected \| cancelled \| completed, note? }` |
| GET | `/api/dashboard` | ✔ | Stats, per-listing counts/earnings, action lists |
| POST | `/api/reviews` | renter | `{ bookingId, rating: 1-5, comment? }` for a completed rental, once |
| GET | `/api/notifications` | ✔ | Latest 20 → `{ notifications, unread }` |
| GET | `/api/notifications/unread-count` | ✔ | `{ unread }` (polled by the navbar) |
| PATCH | `/api/notifications/:id/read` | ✔ | Mark one read (own notifications only) |
| PATCH | `/api/notifications/read-all` | ✔ | Mark all read |
