# Project Presentation Notes

Use these notes for the demonstration and the technical explanation in the final review. Practise saying everything in your own words.

## 1. One-minute introduction

"ServiceHub is a full-stack web application for booking local services such as electricians, plumbers and tutors. Customers search for a service, see which time slots are free and book one. Providers manage their services and confirm or reject requests. An admin manages users and sees statistics. I built it with React, Express, MongoDB and Node.js, with JWT login and role-based access control, and I deployed it on Vercel and MongoDB Atlas."

## 2. Demonstration script (about 6 minutes)

| Time | What to show | What to say |
| --- | --- | --- |
| 0:00 | The live home page | Categories and services come from the database through the API |
| 0:45 | Search and filters; refresh with filters in the address | The filters are stored in the URL, so a page can be shared |
| 1:30 | Register a new customer (show a validation error first) | Validation happens in the browser and again on the server |
| 2:15 | Open a service, pick a date, choose a slot, send the request | Slots are calculated from the working hours; booked and past slots are blocked |
| 3:00 | Log in as the provider and confirm the request, then complete it | The status workflow is enforced by the backend |
| 3:45 | Log in as the customer and write a review | Only a completed booking can be reviewed, and the rating updates automatically |
| 4:30 | Log in as the admin: dashboard, users, deactivate a user | Roles decide what each person can see and do |
| 5:15 | Try an admin page as a customer ("Access denied") | The frontend blocks it, and the backend would refuse it anyway |
| 5:45 | The GitHub repository and the Postman run | Documentation, tests and a CI check |

## 3. Technical explanation

**Architecture.** Three tiers: a React app (Vercel), an Express REST API (Render) and MongoDB (Atlas). They talk through JSON over HTTPS. CORS lets only my frontend call the API.

**Authentication.** On login the server compares the password with the bcrypt hash and signs a JWT. The frontend sends it in the `Authorization` header. The `protect` middleware verifies the token and loads the user from the database; `authorize` checks the role. Ownership rules (a provider edits only their own services) are checked in the controllers.

**Booking logic.** For a service, the slots are generated from its start time, end time and duration. A booking is accepted only if the date is not in the past, it is a working day, the slot is real, and neither the provider nor the customer has an overlapping booking. A unique partial index in MongoDB guarantees that two simultaneous requests cannot both succeed. The price is copied into the booking.

**Database.** Five collections linked by references. Bookings and reviews are separate because they grow without limit and are queried on their own.

**Quality.** One error format and central error handling, validation on both sides, rate limiting in production, a Postman collection, 176 automated API checks, a secrets scan, and a CI workflow.

## 4. Challenges and how they were solved

| Challenge | Solution |
| --- | --- |
| Two customers booking the same slot at the same moment | A unique partial index on provider, date and slot (for pending and confirmed bookings); the second request gets a clear 409 message |
| A provider has several services, so slots can overlap across them | The overlap check compares time ranges against all active bookings of the provider, not only the same service |
| The cloud server runs in UTC, but "today" and "now" must follow Pakistan time | A time zone setting (`APP_TIMEZONE`) is used for all date and time rules |
| Keeping permissions consistent | The backend enforces every rule; the frontend only hides and redirects for a better experience. The role is read from the database on every request |
| The server could not connect to MongoDB Atlas ("connection closed") | The Atlas Network Access list did not contain my current IP address; allowing access fixed it |
| The `frontend` folder appeared as an empty, unclickable folder on GitHub | A hidden `.git` folder inside `frontend` made Git treat it as a separate repository; removing it and adding the files again fixed it |
| Some Postman requests returned 400 "invalid id" | They were sent one by one, so variables such as `{{serviceId}}` were empty. The collection must run in order with the Collection Runner |
| Free hosting wakes the API up slowly, and Vercel runs the backend as short-lived serverless functions | Longer request timeout and a clear message in the frontend; the database connection is cached and shared by simultaneous requests, so the free database is not flooded with connections |
| Keeping secrets out of GitHub | `.env` files are ignored, `.env.example` holds placeholders, and a script scans the repository for secrets |

## 5. Future improvements

- Store the login token in an httpOnly cookie instead of `localStorage`
- Password reset and email verification
- Email or SMS notifications when a booking changes
- Allow "completed" only after the booking time has started
- Online payment
- Provider ratings page, photos for services and map location
- Automated frontend tests and a staging environment
- Real-time updates with WebSockets

## 6. Questions you may be asked

| Question | Short answer |
| --- | --- |
| What is the difference between authentication and authorization? | Authentication proves who you are (login and token). Authorization decides what you may do (role and ownership checks) |
| Why bcrypt for passwords? | It adds a random salt and is deliberately slow, so stolen hashes are very hard to crack. Plain passwords are never stored |
| Why JWT? | The server does not need to store sessions, which suits restarts on free hosting. The token has an expiry time |
| What if a token is stolen? | It works until it expires, which is a limitation of JWT. Deactivating the user blocks it at once, because the user is loaded from the database on every request |
| How do you stop a customer from opening an admin API? | The `authorize('admin')` middleware returns 403, whatever the frontend does |
| How do you prevent double booking? | An application check for overlaps, plus a unique partial index in the database for the case of simultaneous requests |
| Why is the price stored inside the booking? | So that a later price change does not change old bookings (a price snapshot) |
| What is CORS and why is it needed? | The browser blocks calls to another address unless the server allows it. The API allows only the frontend address from `CLIENT_URL` |
| How is the project deployed? | The code is on GitHub. Two Vercel projects use the same repository: one builds the React frontend, the other runs the Express API as a serverless function. Both redeploy on every push to `main`. Secrets live in the Vercel dashboard |
| How do you keep secrets safe? | In environment variables, never in Git; `.env` is ignored; a script and the CI check scan for secrets |
| What would you do next? | Cookies for the token, password reset, notifications and automated frontend tests |
