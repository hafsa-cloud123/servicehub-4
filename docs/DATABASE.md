# Database Design

ServiceHub uses **MongoDB** (hosted on MongoDB Atlas) with **Mongoose** schemas. There are five collections.

![Database relationships](images/er.png)

## Relationships

| Relationship | Type | How |
| --- | --- | --- |
| User (provider) → Service | one to many | `services.provider` references a user |
| Category → Service | one to many | `services.category` references a category |
| User (customer) → Booking | one to many | `bookings.customer` |
| User (provider) → Booking | one to many | `bookings.provider` (copied from the service for fast queries) |
| Service → Booking | one to many | `bookings.service` |
| Booking → Review | one to zero-or-one | `reviews.booking` (unique) |
| Service → Review | one to many | `reviews.service` |

**Why references and not embedding?** Bookings and reviews grow without limit and are searched on their own (for example "all bookings of this customer"), so they are separate collections linked by ObjectId.

## Collections

All collections have `createdAt` and `updatedAt` (Mongoose timestamps).

### users

| Field | Type | Rules |
| --- | --- | --- |
| name | String | required, 2 to 50 characters |
| email | String | required, unique, lowercase, valid format |
| password | String | required, minimum 8 characters, stored as a **bcrypt hash**, hidden from queries |
| role | String | `customer` (default), `provider` or `admin` |
| phone, city | String | optional |
| isActive | Boolean | default true; an admin can deactivate the account |

### categories

| Field | Type | Rules |
| --- | --- | --- |
| name | String | required, 2 to 40 characters, unique (not case sensitive) |
| description | String | optional, up to 200 characters |

### services

| Field | Type | Rules |
| --- | --- | --- |
| provider | ObjectId → User | required |
| category | ObjectId → Category | required |
| title | String | required, 3 to 100 characters |
| description | String | required, 10 to 1000 characters |
| price | Number | required, 0 or more |
| durationMinutes | Number | required, 15 to 480 |
| city | String | required |
| workingDays | [String] | at least one of Mon to Sun |
| startTime, endTime | String | `HH:MM`; end after start, and the duration must fit inside the working hours |
| averageRating, reviewCount | Number | calculated from reviews |
| isActive | Boolean | false means archived (hidden) |

### bookings

| Field | Type | Rules |
| --- | --- | --- |
| customer, provider | ObjectId → User | required |
| service | ObjectId → Service | required |
| date | Date | calendar date saved as midnight UTC |
| timeSlot | String | `HH:MM-HH:MM`, for example `10:00-11:00` |
| price | Number | **price snapshot** copied from the service at booking time |
| status | String | `pending` (default), `confirmed`, `completed`, `rejected`, `cancelled` |
| notes | String | optional, up to 300 characters |

### reviews

| Field | Type | Rules |
| --- | --- | --- |
| booking | ObjectId → Booking | required, unique (one review per booking) |
| customer | ObjectId → User | required |
| service | ObjectId → Service | required |
| rating | Number | whole number 1 to 5 |
| comment | String | optional, up to 500 characters |

## Indexes

| Collection | Index | Purpose |
| --- | --- | --- |
| users | `{ email: 1 }` unique | fast login, no duplicate accounts |
| categories | `{ name: 1 }` unique, case-insensitive collation | no duplicate category names |
| services | `{ category: 1, city: 1 }` | filtered browsing |
| bookings | `{ provider: 1, date: 1, timeSlot: 1 }` unique, only for `pending` and `confirmed` | **the database itself prevents double booking**, even for two simultaneous requests |
| bookings | `{ customer: 1 }` | "my bookings" |
| reviews | `{ booking: 1 }` unique | one review per booking |

## Business rules stored in the data

- A rejected or cancelled booking leaves the partial index, so its slot can be booked again.
- A service with booking history is archived (`isActive: false`) instead of deleted, so old bookings and reviews keep working.
- Deleting a category is refused while services use it.

## How the database was tested

- CRUD for every collection through the API (create, read, update, delete) with Postman and `npm run test:api`.
- Relationships: populated fields (provider, category, customer, service) are checked in the responses.
- Consistency: rating recalculation after a review is added or removed, booking status totals match the statistics, and the unique indexes are checked with simultaneous requests.
- In MongoDB Atlas (Browse Collections) the five collections and their documents can be inspected directly.
