# Testing Guide

ServiceHub is tested at several levels. Run them before every submission and write your results in the table at the end.

| Level | Tool | What it proves |
| --- | --- | --- |
| API tests | Postman collection | Every endpoint works and refuses bad, unauthorized and forbidden requests |
| API tests (automated) | `npm run test:api` | 176 checks of security, roles, booking rules, reviews and errors |
| Frontend tests | Manual checklist | Pages, forms, navigation, login and roles work on desktop and mobile |
| Database tests | API + MongoDB Atlas | CRUD, relationships and data consistency |
| Integration tests | The live website | Frontend, backend and database work together after deployment |
| Automatic checks | GitHub Actions | Install, API tests, frontend build and secrets scan on every push |

---

## 1. Postman collection

Files in [`postman/`](postman/):

- `ServiceHub.postman_collection.json`: 99 requests in 10 folders
- `ServiceHub_Local.postman_environment.json`: `baseUrl = http://localhost:5000/api`
- `ServiceHub_Production.postman_environment.json`: the live backend (edit the two values first)

**How to run it**

1. Start MongoDB, run `npm run seed`, then `npm run dev` in the backend folder.
2. In Postman choose **Import** and select the collection and the environment file. Select the environment (top right).
3. Open the collection and press **Run**. Keep the folder order and run the **whole collection** (not single requests): the first folder logs in and saves the tokens, and later requests use variables such as `{{serviceId}}` and `{{bookingId}}` that earlier requests fill in. A request sent alone with empty variables answers 400 "invalid id".
4. Take a screenshot of the run summary.

For the live website choose the **ServiceHub – Production** environment, set `baseUrl` (your live API address plus `/api`) and `demoPassword` (the seed password you used), then run the collection.

| Folder | What it checks |
| --- | --- |
| 00 Setup | Health check and login for admin, two providers and a customer |
| 01 Authentication | Register, duplicate email, role `admin` rejected, weak password, wrong password, injection attempt, token checks |
| 02 Categories | Public read; only the admin can create, update and delete |
| 03 Services | Providers manage only their own services; validation; filters and pagination |
| 04 Availability | Slots for a day; past and missing dates rejected |
| 05 Bookings | Booking, slot conflict, role checks, status workflow, cancellation, slot freed again |
| 06 Reviews | Review rules and automatic rating |
| 07 Admin and users | Statistics, user list, profile update, deactivation |
| 08 Error handling | Unknown route, invalid JSON, delete rules |
| 09 Security checks | Security headers, CORS refuses unknown origins, no password in responses |

Every request has tests for the status code and the response. All areas include failure cases (400, 401, 403, 404, 409).

**Command line (optional):**

```bash
npx newman run docs/postman/ServiceHub.postman_collection.json -e docs/postman/ServiceHub_Local.postman_environment.json
```

## 2. Automated API tests

```bash
cd backend
npm run seed          # fresh data
npm run dev           # in another terminal
npm run test:api      # in this terminal
```

`backend/tests/api.test.js` sends real HTTP requests (like Postman) and prints `PASS` or `FAIL` for 176 checks:

- **Security:** password hashing, NoSQL injection attempt, forged or expired tokens, a token with an edited role, deactivated and deleted accounts, security headers
- **RBAC:** each role against each protected endpoint
- **Booking logic:** past dates, non-working days, slots outside working hours, overlapping bookings, one customer in two places, two customers booking the same slot at the same moment (exactly one succeeds), slots freed after reject or cancel, price snapshot
- **Reviews:** only completed bookings, one per booking, average rating recalculated after adding or deleting
- **Errors:** invalid JSON, oversized body, unknown routes, invalid ids, CORS

The script adds test users and services. Run `npm run seed` again to reset the database.

## 3. Frontend checklist (manual)

Start both servers and open http://localhost:5173. Demo accounts after `npm run seed`: `customer@servicehub.test`, `provider@servicehub.test`, `admin@servicehub.test`, password `Password123` (local development only).

**Functional**

| # | Action | Expected result |
| --- | --- | --- |
| 1 | Open `/my-bookings` while logged out | Redirected to the login page with a message |
| 2 | Submit the register form empty, then with a weak password | Field errors are shown, nothing is sent |
| 3 | Register a customer account | Redirected to My bookings; the navigation bar shows the name and role |
| 4 | Refresh the page | Still logged in |
| 5 | Log out, then log in with a wrong password | "Invalid email or password" |
| 6 | As a customer open `/admin` or `/services/new` | "Access denied" page |
| 7 | As a provider add a service (all days, 09:00 to 12:00) | Service created; Edit and Delete buttons visible |
| 8 | As a customer open that service and pick a date | Three slots appear |
| 9 | Select a slot and send the request | Success message; the slot becomes "Booked" |
| 10 | As the provider open Booking requests | The request is visible with the customer's contact details |
| 11 | Confirm, then mark as completed | The status changes; the tabs list it under the right status |
| 12 | As the customer open My bookings, Completed tab | "Leave a review" is visible |
| 13 | Submit a review without stars, then with 4 stars | Error first, then the review is saved |
| 14 | Open the service page | The rating and the review are shown |
| 15 | Book and then cancel another slot | Status Cancelled; the slot is free again |
| 16 | As the admin open the dashboard | Statistics and the latest bookings are shown |
| 17 | As the admin deactivate the customer | The customer can no longer log in |
| 18 | As the admin remove the review | The rating returns to "No reviews yet" |

**Forms, navigation and layout**

| # | Check | Expected result |
| --- | --- | --- |
| 19 | Every form: empty submit, too short text, wrong format | A clear message under the field |
| 20 | Every navigation link for each role | Opens the right page; no dead links |
| 21 | Open an unknown address such as `/abc` | The "Page not found" page |
| 22 | Stop the backend and reload | A clear "Cannot reach the server" message with a Try again button |
| 23 | **Desktop** (1280 px) and **mobile** (open the browser developer tools with F12, choose the device toolbar, pick a phone) | No horizontal scrolling; buttons and slots are easy to tap |

## 4. Database testing

| Check | How |
| --- | --- |
| CRUD | Create, read, update and delete a service and a category in the app, then see the change in Atlas (**Browse Collections**) |
| Relationships | A booking shows its customer, provider and service; a service shows its provider and category |
| Consistency | After a review is added or removed the service rating changes; the booking numbers in the admin dashboard add up |
| Constraints | Two bookings for the same provider, date and slot are refused; a duplicate email or category is refused |

## 5. Integration testing on the live website

After deployment follow Step 7 and Step 8 of [`DEPLOYMENT.md`](DEPLOYMENT.md): test the live site for all three roles, repeat the booking workflow, refresh a deep page, and run the Postman collection with the Production environment.

## 6. Automatic checks (GitHub Actions)

The file `.github/workflows/ci.yml` runs on every push: it scans for secrets, installs the backend, seeds a test database, starts the API and runs `npm run test:api`, and builds the frontend. A green tick on the repository means all of them passed.

## Your test results

| Test | Date | Result |
| --- | --- | --- |
| Postman collection, local | | |
| Postman collection, production | | |
| `npm run test:api` | | |
| Manual frontend checklist (desktop) | | |
| Manual frontend checklist (mobile) | | |
| Live website check | | |
| `node scripts/check-secrets.js` | | |
