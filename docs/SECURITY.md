# Security

This page lists the security measures of ServiceHub, how secrets are handled, and what is still missing.

## Secrets management

| Rule | How it is done |
| --- | --- |
| No secrets in the code | The database address, JWT secret and passwords are read from environment variables (`process.env`) |
| `.env` is never committed | `.env` and `.env.*` are listed in `.gitignore`; only `.env.example` (placeholder values) is committed |
| Local files vs. production | Locally the values come from `backend/.env`; on Render they are typed into the dashboard; on Vercel only `VITE_` variables are used and they contain no secrets |
| A weak secret cannot be used in production | The server stops at start-up if `JWT_SECRET` is shorter than 32 characters or `CLIENT_URL` is missing |
| Automatic check | `node scripts/check-secrets.js` scans the repository for connection strings with passwords, private keys, tokens, hashes and secret values, and checks `.gitignore` and tracked `.env` files. GitHub Actions runs it on every push |
| Passwords | Hashed with bcrypt before saving; never returned by the API; the seed password for a public demo should be different from the development one |

## Application security

| Area | Measure |
| --- | --- |
| Authentication | JWT with an expiry time; login returns the same error for a wrong email and a wrong password |
| Authorization | `protect` and `authorize(...roles)` middleware on every protected route, plus ownership checks (a provider edits only their own services, a customer cancels only their own bookings) |
| Fresh permissions | The user and role are read from the database on every request, so a deactivated account is blocked immediately |
| No privilege escalation | The role is chosen only from customer or provider at registration; `role`, `email` and `isActive` are ignored in profile updates; the role inside a token is not trusted |
| Input validation | express-validator on every route and Mongoose schema validation; the frontend validates too |
| Injection | Inputs are checked to be strings (blocks NoSQL operators such as `{ "$gt": "" }`); search text is escaped before it is used in a regular expression |
| Brute force | Rate limiting in production: 10 failed logins per 15 minutes per IP address, 20 new accounts per hour, 1000 API requests per 15 minutes |
| HTTP headers | `helmet` adds secure headers; `X-Powered-By` is hidden |
| CORS | Only the address in `CLIENT_URL` can call the API from a browser |
| Request size | JSON bodies are limited to 1 MB |
| Error messages | Errors use one JSON format; unexpected server errors show a generic message in production (details only in the server log) |
| Data protection | The database prevents double booking even when two requests arrive at the same moment (unique partial index) |

## Known limitations

| Limitation | Why it matters | Possible improvement |
| --- | --- | --- |
| The token is kept in `localStorage` | A cross-site scripting (XSS) bug could read it | Use an httpOnly, secure cookie |
| No password reset or email verification | Users cannot recover an account | Add an email service |
| Atlas allows connections from any address (`0.0.0.0/0`) | Needed for free Render hosting; the database password is the only protection | Use a paid plan with a fixed IP, or Atlas private networking |
| No logging of security events | Hard to investigate abuse | Add structured logs and alerts |
| Rate limit counters are kept in memory | On Vercel each function instance counts on its own, so the limit is not exact | Use a shared store such as Redis |

## How to check security yourself

1. `node scripts/check-secrets.js` must pass.
2. `git ls-files | grep .env` must show only `.env.example` files.
3. Postman folder **09 Security checks** and `npm run test:api` verify headers, CORS, roles and token handling.
