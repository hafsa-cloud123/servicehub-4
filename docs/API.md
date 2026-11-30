# ServiceHub API Documentation

Base URL (local): `http://localhost:5000/api`

## Conventions

**Success response**

```json
{ "success": true, "message": "Services fetched", "data": [ ... ] }
```

List endpoints also return `"pagination": { "page", "limit", "total", "pages" }` next to `data`.

**Error response**

```json
{ "success": false, "message": "Validation failed", "errors": [ { "field": "title", "message": "Title must be 3 to 100 characters" } ] }
```

`errors` is only present for validation problems (status 400).

**Authentication.** Protected endpoints need the header

```
Authorization: Bearer <token>
```

The token is returned by `POST /auth/register` and `POST /auth/login`. It expires after `JWT_EXPIRES_IN` (default 7 days).

**Dates and times.** Booking dates are plain calendar dates (`YYYY-MM-DD`). Time slots look like `10:00-11:00` (24-hour). "Today" and "now" use the business time zone `APP_TIMEZONE` (default `Asia/Karachi`).

## Status codes

| Code | Meaning | Example |
| --- | --- | --- |
| 200 | OK | Fetched, updated, cancelled or deleted |
| 201 | Created | Account, service, booking or review created |
| 400 | Bad Request | Validation failed, invalid id, invalid JSON, past date |
| 401 | Unauthorized | No token, invalid token, expired token, wrong password |
| 403 | Forbidden | Wrong role, not the owner, deactivated account, CORS |
| 404 | Not Found | Unknown id or route |
| 409 | Conflict | Duplicate email or category, slot already booked, invalid status change |
| 413 | Payload Too Large | Request body bigger than 1 MB |
| 429 | Too Many Requests | Rate limit reached (production only, see below) |
| 500 | Server Error | Unexpected error (message hidden in production) |

**Rate limiting (production).** To slow down password guessing and abuse, the API limits requests per IP address: 10 failed logins per 15 minutes, 20 new accounts per hour, and 1000 requests per 15 minutes overall. When a limit is reached the API answers `429` with `{ "success": false, "message": "..." }`. The responses carry `RateLimit` headers. In development the limits are switched off. The values can be changed with the environment variables listed in `backend/.env.example`.

## Permission overview

| Endpoint | Public | Customer | Provider | Admin |
| --- | :-: | :-: | :-: | :-: |
| `POST /auth/register`, `POST /auth/login` | yes | | | |
| `GET /auth/me`, `PUT /users/me` | | yes | yes | yes |
| `GET /categories` | yes | yes | yes | yes |
| `POST/PUT/DELETE /categories` | | | | yes |
| `GET /services`, `/services/:id`, `/slots`, `/reviews`, `/cities` | yes | yes | yes | yes |
| `GET /services/my` | | | yes | |
| `POST /services` | | | yes | |
| `PUT /services/:id` | | | owner | |
| `DELETE /services/:id` | | | owner | yes |
| `POST /bookings`, `GET /bookings/my`, `PATCH /bookings/:id/cancel` | | yes | | |
| `GET /bookings/provider`, `PATCH /bookings/:id/status` | | | yes | |
| `GET /bookings` (all) | | | | yes |
| `GET /bookings/:id` | | own | own | yes |
| `POST /reviews` | | yes | | |
| `DELETE /reviews/:id` | | | | yes |
| `GET /users`, `PATCH /users/:id/status`, `GET /admin/stats` | | | | yes |

---

## Auth

### POST /auth/register
Creates a customer or provider account. **Admin accounts cannot be created here.**

```json
{ "name": "Hafsa Mudassar", "email": "hafsa@example.com", "password": "Secret123", "role": "customer", "phone": "0300-1234567", "city": "Lahore" }
```

| Field | Rule |
| --- | --- |
| name | 2 to 50 characters |
| email | valid email, must be unique (409 if taken) |
| password | 8 to 72 characters, at least one letter and one number. Stored as a bcrypt hash |
| role | optional: `customer` (default) or `provider`. `admin` is rejected with 400 |
| phone, city | optional |

Response `201`: `{ "data": { "user": { ... }, "token": "<jwt>" } }` (the password is never returned).

### POST /auth/login
```json
{ "email": "customer@servicehub.test", "password": "Password123" }
```
Response `200`: `{ "data": { "user": { ... }, "token": "<jwt>" } }`

- Wrong email **or** wrong password: `401 "Invalid email or password"` (the same message for both, so emails cannot be guessed).
- Deactivated account: `403`.

### GET /auth/me  (any logged-in user)
Returns the user of the token. The frontend uses it to restore the session after a page refresh.

---

## Users

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| PUT | `/users/me` | logged in | Update own `name`, `phone`, `city`. Role, email and status are ignored |
| GET | `/users` | admin | List users. Query: `search`, `role`, `isActive`, `page`, `limit` |
| PATCH | `/users/:id/status` | admin | Body `{ "isActive": true \| false }`. An admin cannot change their own status |

A deactivated user is blocked immediately: the token stops working (403) and login is refused.

---

## Categories

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| GET | `/categories` | public | List with `serviceCount` |
| POST | `/categories` | admin | Create. Body `{ "name", "description" }` |
| PUT | `/categories/:id` | admin | Update |
| DELETE | `/categories/:id` | admin | Delete (409 if services still use it) |

`name`: 2 to 40 characters, unique and not case sensitive.

---

## Services

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| GET | `/services` | public | List with filters (below) |
| GET | `/services/cities` | public | Cities that have services |
| GET | `/services/my` | provider | The logged-in provider's own services |
| GET | `/services/:id` | public | One service |
| GET | `/services/:id/slots?date=YYYY-MM-DD` | public | Slots of one day with availability |
| GET | `/services/:id/reviews` | public | Reviews, newest first. Query: `page`, `limit` |
| POST | `/services` | provider | Create. The owner is the logged-in provider |
| PUT | `/services/:id` | provider (owner) | Update (403 for other providers) |
| DELETE | `/services/:id` | provider (owner) or admin | Delete or archive (see below) |

**Query parameters of `GET /services`:** `search`, `category` (id), `city`, `minPrice`, `maxPrice`, `sort` (`newest`, `price_asc`, `price_desc`, `rating`), `page`, `limit` (1 to 50, default 9).

**Body of POST and PUT**

```json
{
  "title": "House Wiring and Switch Repair",
  "category": "<category id>",
  "description": "Fix faulty switches, sockets and wiring problems.",
  "price": 1500,
  "durationMinutes": 60,
  "city": "Lahore",
  "workingDays": ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
  "startTime": "09:00",
  "endTime": "18:00"
}
```

Rules: title 3 to 100 characters, description 10 to 1000, price 0 or more, duration 15 to 480 minutes, at least one working day, `endTime` after `startTime`, and the duration must fit inside the working hours. `provider`, `averageRating`, `reviewCount` and `isActive` cannot be set by the client.

**Deleting a service**

1. If it has pending or confirmed bookings: `409`.
2. If it only has booking history (completed, cancelled or rejected): it is **archived** (hidden from the public) so old bookings and reviews keep working.
3. If it never had a booking: it is deleted completely.

**Slots response**

```json
{
  "success": true,
  "message": "Slots fetched",
  "data": {
    "date": "2026-12-09",
    "weekday": "Wed",
    "slots": [
      { "timeSlot": "09:00-10:00", "available": false, "reason": "booked" },
      { "timeSlot": "10:00-11:00", "available": true, "reason": null }
    ]
  }
}
```

`reason` is `booked` (the provider already has a pending or confirmed booking that overlaps) or `past` (today's slot has already started). A date in the past returns 400. A non-working weekday returns an empty list.

---

## Bookings

All booking endpoints need a token.

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| POST | `/bookings` | customer | Create a booking request |
| GET | `/bookings/my?status=&page=&limit=` | customer | Own bookings |
| GET | `/bookings/provider?status=&page=&limit=` | provider | Requests for the provider's services (shows customer contact details) |
| GET | `/bookings?status=&page=&limit=` | admin | All bookings |
| GET | `/bookings/:id` | customer, provider or admin involved | One booking (403 for everyone else) |
| PATCH | `/bookings/:id/status` | provider (owner) | Body `{ "status": "confirmed" \| "rejected" \| "completed" }` |
| PATCH | `/bookings/:id/cancel` | customer (owner) | Cancel |

**Create booking**

```json
{ "service": "<service id>", "date": "2026-12-09", "timeSlot": "09:00-10:00", "notes": "Please call before arriving" }
```

The booking is checked in this order, and the first failing rule stops the request:

1. The service exists and its provider is active (404 or 409).
2. The date is not in the past, and it is one of the service's working days (400).
3. `timeSlot` is one of the real slots of the service, inside the working hours (400). A slot that already started today is refused (400).
4. The provider has no pending or confirmed booking that **overlaps** this time, including bookings of the provider's other services (409).
5. The customer has no overlapping booking of their own (409).
6. The booking is saved. A unique database index guarantees that if two customers click at the same moment, only one succeeds and the other gets 409.

The service price is copied into the booking (`price`), so a later price change does not alter old bookings.

**Status workflow**

```
pending ──► confirmed ──► completed
   │            │
   ▼            ▼
rejected    (customer can cancel pending or confirmed bookings)
```

| Current status | Provider can set | Customer can |
| --- | --- | --- |
| pending | confirmed, rejected | cancel |
| confirmed | completed | cancel (only before it starts) |
| completed, rejected, cancelled | nothing (final) | nothing |

Any other change returns `409`. A cancelled or rejected booking frees its slot.

---

## Reviews

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| POST | `/reviews` | customer | Body `{ "booking", "rating": 1-5, "comment" }` |
| DELETE | `/reviews/:id` | admin | Remove a review |

Rules: the booking must belong to the customer (403), must be `completed` (409), and can only be reviewed once (409). After a review is added or removed, the service's `averageRating` and `reviewCount` are recalculated automatically. Review responses show the customer's name only, never the email.

---

## Admin

### GET /admin/stats  (admin)

```json
{
  "data": {
    "users": { "total": 6, "customers": 3, "providers": 2, "admins": 1 },
    "services": { "total": 13, "active": 13 },
    "categories": 8,
    "bookings": { "total": 9, "pending": 2, "confirmed": 1, "completed": 4, "rejected": 0, "cancelled": 2 },
    "reviews": 3,
    "revenue": 7100,
    "recentBookings": [ ... ]
  }
}
```

`revenue` is the sum of the prices of completed bookings.

---

## Health

`GET /api/health` returns `{ "success": true, "message": "ServiceHub API is running" }`.
