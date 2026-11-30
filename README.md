# ServiceHub – Local Service Booking Platform

[![CI](https://github.com/hafsa-cloud123/servicehub-4/actions/workflows/ci.yml/badge.svg)](https://github.com/hafsa-cloud123/servicehub-4/actions/workflows/ci.yml)

A full-stack MERN (MongoDB, Express, React, Node.js) web application where customers discover and book local service providers (electrician, plumber, home tutor, salon, mechanic and similar), and providers manage their services and bookings.

Built as the Month 3 industry project of the **AUREX Full-Stack Engineering Internship**.

## Live Demo

| | Address |
| --- | --- |
| **Website (Vercel)** | `https://YOUR-APP.vercel.app` *(replace after deployment)* |
| **API (Vercel or Render)** | `https://YOUR-API.vercel.app/api/health` *(replace after deployment)* |

On free hosting the API can be slow for the first request after a pause.
Demo accounts for reviewers are provided separately (see `docs/FINAL_SUBMISSION.md`).

## Table of Contents

1. [Project Overview](#project-overview)
2. [Problem Statement](#problem-statement)
3. [Features](#features)
4. [User Roles](#user-roles)
5. [Technology Stack](#technology-stack)
6. [System Architecture](#system-architecture)
7. [Database Structure](#database-structure)
8. [API Documentation](#api-documentation)
9. [Installation Instructions](#installation-instructions)
10. [Environment Variables](#environment-variables)
11. [Running Locally](#running-locally)
12. [Deployment](#deployment)
13. [Testing](#testing)
14. [Security](#security)
15. [Screenshots](#screenshots)
16. [Known Limitations](#known-limitations)
17. [Future Improvements](#future-improvements)
18. [Project Documentation](#project-documentation)
19. [Author](#author)

## Project Overview

ServiceHub connects people who need a local service with the professionals who offer it. A customer searches the catalogue, sees which time slots are free and books one. The provider confirms, rejects or completes the booking. An admin manages users and categories and watches the statistics of the platform.

The project covers the complete life cycle of a production application: requirement analysis and design, a REST API with a database, a React interface, authentication and role-based access control, business logic, testing, security and deployment.

## Problem Statement

Most people find local service providers through word of mouth, WhatsApp groups or phone calls. Customers cannot easily compare services, prices and reviews. Time slots are agreed informally, so double bookings and no-shows are common. Providers have no single place to manage their schedule and build a reputation.

ServiceHub gives customers a searchable catalogue with real-time slot availability, gives providers a dashboard for their services and booking requests, and gives admins control over the platform.

## Features

- **Authentication:** register and log in with bcrypt-hashed passwords and JWT tokens; the session survives a page refresh
- **Role-based access control:** every protected route is checked on the backend; the frontend hides and blocks pages by role
- **Service catalogue:** search, category, city and price filters, sorting and pagination
- **Booking workflow:** choose a date, see available slots, send a request; the provider confirms, rejects or completes it; the customer can cancel
- **Business rules:** no past dates, working days and hours respected, no overlapping bookings for a provider or a customer, no double booking even when two customers click at the same moment, the price is saved with the booking
- **Reviews:** star rating and comment after a completed booking; the average rating is calculated automatically
- **Dashboards:** customer bookings, provider requests and services, admin statistics, users and bookings
- **Quality:** validation on the frontend and the backend, one consistent error format, loading, error, empty and success states, responsive design, rate limiting in production, security headers

## User Roles

| Role | What they can do |
| --- | --- |
| Customer | Browse and search services, see free slots, book and cancel, review a completed booking, edit the profile |
| Provider | Create, edit and delete own services, set working days and hours, confirm, reject or complete booking requests |
| Admin | Dashboard statistics, manage users (activate or deactivate), manage categories, view all bookings, remove reviews |

Anyone can register as a customer or a provider. Admin accounts are created by the seed script only.

## Technology Stack

| Layer | Technology |
| --- | --- |
| Frontend | React, Vite, React Router, Axios, Context API |
| Backend | Node.js, Express |
| Database | MongoDB, Mongoose, MongoDB Atlas |
| Security | bcryptjs, jsonwebtoken (JWT), helmet, CORS, express-validator, express-rate-limit |
| Testing | Postman collection, Node API test script, GitHub Actions |
| Hosting | Vercel (frontend and backend), or Vercel (frontend) with Render (backend); MongoDB Atlas (database) |

## System Architecture

![System architecture](docs/images/architecture.png)

The React app (Vercel) calls the Express REST API (Vercel serverless function or Render) over HTTPS with JSON. The API talks to MongoDB Atlas through Mongoose. Every protected request passes through the token check, the role check, validation and the controller before it reaches the database. More detail, the request flow and the design decisions are in [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).

## Database Structure

Five collections: **users**, **categories**, **services**, **bookings** and **reviews**.

![Database relationships](docs/images/er.png)

Fields, rules and indexes are in [`docs/DATABASE.md`](docs/DATABASE.md). Two important decisions: the price is copied into every booking, and a unique partial index on bookings (provider, date and time slot for pending or confirmed bookings) prevents double booking at database level.

## API Documentation

28 endpoints, all starting with `/api`. Full details, rules and examples are in [`docs/API.md`](docs/API.md).

| Module | Endpoints |
| --- | --- |
| Auth | `POST /auth/register`, `POST /auth/login`, `GET /auth/me` |
| Users | `PUT /users/me`, `GET /users` (admin), `PATCH /users/:id/status` (admin) |
| Categories | `GET /categories`, `POST`, `PUT /:id`, `DELETE /:id` (admin) |
| Services | `GET /services`, `GET /services/my`, `GET /services/:id`, `GET /services/:id/slots`, `GET /services/:id/reviews`, `POST`, `PUT /:id`, `DELETE /:id` |
| Bookings | `POST /bookings`, `GET /bookings/my`, `GET /bookings/provider`, `GET /bookings` (admin), `GET /bookings/:id`, `PATCH /bookings/:id/status`, `PATCH /bookings/:id/cancel` |
| Reviews | `POST /reviews`, `DELETE /reviews/:id` (admin) |
| Admin | `GET /admin/stats` |

A Postman collection is in [`docs/postman/`](docs/postman/).

## Installation Instructions

**You need:** Node.js 22 LTS or newer (https://nodejs.org; 20.19 also works), Git, and a MongoDB database (MongoDB Atlas free tier or a local MongoDB). See [`docs/MONGODB_ATLAS_GUIDE.md`](docs/MONGODB_ATLAS_GUIDE.md).

```bash
git clone https://github.com/<your-username>/servicehub-4.git
cd servicehub-4

# backend
cd backend
npm install
cp .env.example .env        # on Windows: copy .env.example .env

# frontend (new terminal)
cd frontend
npm install
cp .env.example .env        # on Windows: copy .env.example .env
```

## Environment Variables

Real values are never committed: `.env` is listed in `.gitignore`, and the `.env.example` files contain placeholders only.

**backend/.env**

| Variable | Meaning |
| --- | --- |
| `PORT` | API port (default 5000; hosting platforms set it themselves; not used on Vercel) |
| `NODE_ENV` | `development` locally, `production` when deployed |
| `MONGO_URI` | MongoDB connection string (**secret**) |
| `JWT_SECRET` | Secret that signs login tokens. Required; at least 32 characters in production (**secret**) |
| `JWT_EXPIRES_IN` | Token lifetime, for example `7d` |
| `CLIENT_URL` | Frontend address allowed by CORS. Required in production, no slash at the end |
| `APP_TIMEZONE` | Time zone for "today" in booking rules (default `Asia/Karachi`) |
| `SEED_PASSWORD` | Password of the demo accounts created by the seed script |
| `RATE_LIMIT_ENABLED`, `AUTH_RATE_LIMIT_MAX`, `REGISTER_RATE_LIMIT_MAX`, `API_RATE_LIMIT_MAX` | Optional rate limit settings (on in production) |

Create a secret with: `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`

**frontend/.env**

| Variable | Meaning |
| --- | --- |
| `VITE_API_URL` | Backend address ending in `/api` |
| `VITE_SHOW_DEMO_ACCOUNTS` | `true` shows the demo login buttons (always visible during development; keep `false` on a public website) |

## Running Locally

```bash
# terminal 1: backend
cd backend
npm run seed        # demo categories, services, bookings and users (deletes existing data)
npm run dev         # API on http://localhost:5000

# terminal 2: frontend
cd frontend
npm run dev         # website on http://localhost:5173
```

Open http://localhost:5000/api/health to check the API. After seeding you can log in with `admin@servicehub.test`, `provider@servicehub.test` and `customer@servicehub.test` (password from `SEED_PASSWORD`, default `Password123`).

## Deployment

The database is on **MongoDB Atlas**. Two deployment options are documented step by step, each with the environment variables and a troubleshooting table:

- **Everything on Vercel** (two Vercel projects from this repository: `frontend` and `backend`): [`docs/DEPLOYMENT_VERCEL.md`](docs/DEPLOYMENT_VERCEL.md)
- **Frontend on Vercel, backend on Render**: [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md)

The hosting services redeploy automatically on every push to `main`.

## Testing

| Level | How |
| --- | --- |
| API | Postman collection (99 requests, 10 folders, local and production environments) |
| API (automated) | `npm run test:api` in the backend folder: 176 checks |
| Frontend | Manual checklist for desktop and mobile |
| Database | CRUD, relationships and consistency checks |
| Integration | The same checks on the live website |
| Automatic | GitHub Actions: secrets scan, API tests, frontend build |

Instructions and the checklist are in [`docs/TESTING.md`](docs/TESTING.md).

## Security

Passwords are hashed with bcrypt; login uses expiring JWT tokens; every protected route has role and ownership checks; inputs are validated; login attempts are rate limited in production; secrets live only in environment variables; and `node scripts/check-secrets.js` verifies that no secret is committed. Details and remaining risks are in [`docs/SECURITY.md`](docs/SECURITY.md).

## Screenshots

| Home | Booking panel |
| --- | --- |
| ![Home](docs/screenshots/01-home.png) | ![Booking panel](docs/screenshots/w3-02-booking-panel.png) |

| My bookings (customer) | Booking requests (provider) |
| --- | --- |
| ![My bookings](docs/screenshots/w3-03-my-bookings.png) | ![Provider requests](docs/screenshots/w3-04-provider-requests.png) |

| Admin dashboard | Login |
| --- | --- |
| ![Admin dashboard](docs/screenshots/w3-06-admin-dashboard.png) | ![Login](docs/screenshots/w3-01-login.png) |

More screenshots are in `docs/screenshots/`.

## Known Limitations

- The login token is stored in `localStorage` (an httpOnly cookie would be safer)
- No password reset, email verification or email and SMS notifications
- A provider can mark a booking as completed before its time (the start time is not checked)
- On free hosting the API sleeps or cold-starts when idle, so the first request after a pause is slow
- Atlas must allow connections from any address because free hosting has no fixed IP
- No online payment

## Future Improvements

- httpOnly cookies, password reset and email verification
- Email or SMS notifications
- Allow "completed" only after the booking has started
- Online payment
- Photos for services and map locations
- Automated frontend tests and a staging environment

## Project Documentation

| Document | Content |
| --- | --- |
| [`docs/API.md`](docs/API.md) | All endpoints, rules and examples |
| [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) | Architecture, request flow and design decisions |
| [`docs/DATABASE.md`](docs/DATABASE.md) | Collections, relationships and indexes |
| [`docs/DEPLOYMENT_VERCEL.md`](docs/DEPLOYMENT_VERCEL.md) | Deploy frontend and backend on Vercel, step by step |
| [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md) | Alternative: backend on Render |
| [`docs/TESTING.md`](docs/TESTING.md) | Test plan, Postman and checklists |
| [`docs/SECURITY.md`](docs/SECURITY.md) | Security measures and secrets handling |
| [`docs/PRESENTATION.md`](docs/PRESENTATION.md) | Demo script, challenges and questions |
| [`docs/FINAL_SUBMISSION.md`](docs/FINAL_SUBMISSION.md) | Final submission checklist |
| [`docs/ServiceHub_Task1_Planning_Document.docx`](docs/ServiceHub_Task1_Planning_Document.docx) | Original planning document |
| [`docs/progress/`](docs/progress/) | Week 2 and Week 3 progress reports |

## Author

**[YOUR NAME]**
AUREX Full-Stack Engineering Intern
GitHub: [YOUR GITHUB PROFILE LINK]
