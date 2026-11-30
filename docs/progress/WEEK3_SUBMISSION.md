# Week 3 Submission – Authentication, Business Logic and Testing

**Project:** ServiceHub – Local Service Booking Platform
**Intern:** [YOUR NAME]
**Goal of the week:** secure the application with login and role-based access, build the main business feature (booking), and test the API.

## Completed features

**Authentication and security**

- Registration and login with **bcrypt** password hashing and **JWT** tokens (expire after 7 days by default)
- Password rules: 8 or more characters with a letter and a number; **admin accounts cannot be self-registered**
- Generic login error ("Invalid email or password") so registered emails cannot be guessed
- `protect` middleware (who are you?) and `authorize(...roles)` middleware (what may you do?)
- The role is read from the database on every request, so deactivating a user or changing a role works immediately
- Ownership checks: a provider can only edit their own services and manage bookings of their own services; a customer can only cancel or review their own bookings
- Secrets in `.env` only (`JWT_SECRET`, `MONGO_URI`); the server refuses to start without a JWT secret
- `helmet` security headers, CORS limited to the frontend address, 1 MB request limit, input type checks against NoSQL injection

**Roles and features**

| Role | What was built |
| --- | --- |
| Customer | Register and log in, book a time slot, My bookings with status tabs, cancel, review a completed booking, edit profile |
| Provider | Add, edit and delete own services, My services page, Booking requests page with Confirm, Reject and Mark as completed |
| Admin | Dashboard with statistics, user management (search, filter, activate, deactivate), all bookings, category management, remove reviews |

**Booking business logic**

- Slots are generated from the service's working hours and duration, for the working days only
- Past dates and slots that already started today are refused (time zone: Asia/Karachi)
- A provider cannot be booked twice at overlapping times, even across different services
- A customer cannot hold two overlapping bookings
- A unique database index stops two customers booking the same slot at the same moment
- Status workflow: pending → confirmed → completed, or rejected; the customer can cancel pending or confirmed bookings before they start; rejected and cancelled bookings free the slot
- The service price is copied into the booking (price snapshot)
- Reviews only for completed bookings, one per booking, with the service's average rating recalculated automatically
- A service with pending or confirmed bookings cannot be deleted; a service with history is archived instead of deleted

**Frontend**

- `AuthContext` (user, login, register, logout), session restored after refresh, token added to every request by an Axios interceptor
- `ProtectedRoute` (login and role check), "Access denied" page, redirect to login that remembers the wanted page
- Role-based navigation bar, login and register pages with validation, profile page
- Booking panel (date → slots → notes → request), booking lists with status tabs, review form with star picker, dashboards
- Expired or invalid sessions are handled (the user is logged out and told why)

**Testing**

- Postman collection with 95 requests and environment file (`docs/postman/`)
- Automated API test script with 176 checks (`npm run test:api`)
- Manual frontend checklist (`docs/TESTING.md`)

## API endpoints

28 endpoints are now implemented (all endpoints of the Week 1 plan). See [`API.md`](API.md).

## Known issues and limitations

| Issue | Possible improvement |
| --- | --- |
| The token is stored in `localStorage`, which is simple but exposed if the site has an XSS bug | Use an httpOnly cookie |
| No password reset, change password or email verification | Add after the core project |
| No rate limiting on login | Add `express-rate-limit` |
| A provider can mark a booking as completed before its time (the start time is not checked) | Allow "completed" only after the slot has started |
| No email or SMS notifications when a booking changes | Add a notification service |
| Search uses a text match, not a MongoDB text index | Review if search becomes slow |
| Not deployed yet | Week 4 |

## Next steps (Week 4)

Deploy the backend (Render or Railway) and the frontend (Vercel) with MongoDB Atlas, set `CLIENT_URL` and `VITE_API_URL`, add a production environment to the Postman collection, fix remaining bugs, add live links and final screenshots to the README, and record the demo.

## What to show in the demo video or screenshots

1. The login page, a failed login, and a successful login for each role (customer, provider, admin)
2. A guest or customer opening a page they may not see (redirect to login, "Access denied")
3. A customer choosing a date, seeing slots, and sending a booking request
4. The provider confirming and completing the booking
5. The customer reviewing it, and the new rating on the service page
6. The admin dashboard and user management
7. The Postman collection run with all tests green
8. The Git commit history
