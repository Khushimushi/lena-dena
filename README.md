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

## API response format

Success:
```json
{ "success": true, "data": { } }
```
Error:
```json
{ "success": false, "message": "Validation failed", "details": { "email": "Email is required" } }
```
