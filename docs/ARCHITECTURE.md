# System Architecture

## Overview

ServiceHub is a three-tier web application.

![System architecture](images/architecture.png)

| Tier | Technology | Hosted on |
| --- | --- | --- |
| Presentation | React (Vite), React Router, Axios | Vercel |
| Application | Node.js, Express REST API | Vercel (serverless function) or Render |
| Data | MongoDB with Mongoose | MongoDB Atlas |

```
Visitor's browser
   │  HTTPS
   ▼
Vercel ── serves the React app (HTML, CSS, JavaScript)
   │  the app calls the API with Axios (JSON over HTTPS)
   ▼
Vercel or Render ── Express API  (checks the token, the role and the input, runs the business rules)
   │  Mongoose
   ▼
MongoDB Atlas ── stores users, categories, services, bookings and reviews
```

The frontend and the backend are separate applications. They communicate only through the REST API, so each can be deployed, changed and scaled on its own. CORS makes sure that only the frontend address can call the API from a browser.

**Two ways to run the API.** On a normal server (your computer, Render) `server.js` starts Express and keeps it running. On Vercel there is no always-running server, so `backend/api/index.js` runs as a serverless function: for each request it checks the configuration, reuses a cached database connection and hands the request to the same Express app (`app.js`). `backend/vercel.json` sends every URL to that function. All business logic is shared, only the entry point differs.

## How a request travels through the backend

```
Request
  → helmet (security headers)  → CORS  → JSON body parser (1 MB limit)  → rate limiter
  → route
  → protect         (verify the JWT, load the user from the database)
  → authorize       (is the role allowed?)
  → validator       (express-validator rules)
  → controller      (business logic, ownership checks)
  → Mongoose model  (schema validation) → MongoDB
Response: { success, message, data }
Any error → central error handler → { success: false, message } with the right status code
```

## Authentication flow

1. The user sends email and password to `POST /api/auth/login`.
2. The backend finds the user, compares the password with the bcrypt hash and, if it matches, signs a JWT containing the user id.
3. The frontend stores the token and adds `Authorization: Bearer <token>` to every request (Axios interceptor).
4. On each protected request the backend verifies the token, loads the user from the database and checks `isActive` and the role.
5. If the server answers 401 (expired or invalid token) the frontend logs the user out and shows a message.

## Booking flow

```
Customer picks a date
  → GET /services/:id/slots?date=...      (slots from the working hours, minus booked ones)
Customer chooses a slot
  → POST /bookings                         (rules checked, price copied, status "pending")
Provider
  → PATCH /bookings/:id/status             (confirmed, rejected, then completed)
Customer
  → PATCH /bookings/:id/cancel             (before the booking starts)
  → POST /reviews                          (after "completed"; the average rating is updated)
```

## Folder structure

```
backend/
  config/        database connection
  controllers/   business logic
  middleware/    auth (protect, authorize), validate, rateLimit, notFound, errorHandler
  models/        Mongoose schemas
  routes/        URL → controller mapping and validation rules
  tests/         automated API tests
  utils/         token, time, slots, rating helpers and the seed script
  app.js         Express app (middleware and routes)
  server.js      start-up checks, database connection, graceful shutdown
frontend/
  src/components/  reusable UI parts
  src/context/     AuthContext
  src/hooks/       useAuth, useFetch, useFlash
  src/pages/       one file per page
  src/services/    api.js (Axios)
```

## Main design decisions

| Decision | Reason |
| --- | --- |
| Separate frontend and backend | Independent deployment; the same API could serve a mobile app later |
| JWT instead of server sessions | The API stays stateless, which suits free hosting where instances restart |
| Role read from the database on every request | A deactivated user or a changed role takes effect at once |
| References between collections | Bookings and reviews grow without limit and are queried independently |
| Price snapshot in each booking | Changing a service price must not change old bookings |
| Unique partial index on bookings | The database guarantees no double booking, even for simultaneous requests |
| Time zone setting (`APP_TIMEZONE`) | The server runs in UTC, but "today" and "now" must follow the business time zone |
| Filters stored in the URL | A filtered page can be refreshed and shared |
| Central error handler | Every error has the same JSON shape and the correct status code |
