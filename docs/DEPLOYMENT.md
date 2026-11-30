# Deployment Guide: frontend on Vercel, backend on Render (step by step)

> **Want everything on Vercel (frontend and backend)?** Use [`DEPLOYMENT_VERCEL.md`](DEPLOYMENT_VERCEL.md) instead. This page describes the alternative with Render for the backend.

This guide puts ServiceHub on the internet for free:

```
Browser  ──►  Vercel (React website)  ──►  Render (Express API)  ──►  MongoDB Atlas (database)
```

| Part | Service | What runs there |
| --- | --- | --- |
| Frontend | **Vercel** | the React website (`frontend` folder) |
| Backend | **Render** | the Express API (`backend` folder) |
| Database | **MongoDB Atlas** | the data (users, services, bookings ...) |

You need free accounts on GitHub, MongoDB Atlas, Render and Vercel. Sign up to Render and Vercel **with your GitHub account**, it makes connecting the repository easy.

> **Order matters.** Backend first, then frontend, then tell the backend the address of the frontend. The steps below are in that order.

---

## Step 1: Put the project on GitHub

1. Create an empty repository on GitHub named **`servicehub-4`** (the README badge links use this name; if you choose another name, change it in `README.md`).
2. Check that no secrets are in the project and that there is no `.git` folder inside `frontend` or `backend`:

   ```bash
   node scripts/check-secrets.js
   ```

   It must print `Secrets check passed`.
3. In the project folder (the one that contains `backend`, `frontend` and `docs`):

   ```bash
   git init
   git branch -M main
   git add .
   git status            # make sure no .env file is listed
   git commit -m "feat: final production-ready version"
   git remote add origin https://github.com/<your-username>/servicehub-4.git
   git push -u origin main
   ```

---

## Step 2: Prepare MongoDB Atlas

1. Log in to https://cloud.mongodb.com and open **Database**. The cluster must say *Active* (if it says *Paused*, press **Resume**).
2. **Network Access** → **Add IP Address** → **Allow Access From Anywhere** (`0.0.0.0/0`) → Confirm.
   Render uses changing IP addresses, so a fixed IP cannot be used on the free plan. Your database is still protected by its username and password, so use a strong password.
3. **Database Access**: make sure you have a database user. Avoid special characters such as `@` or `:` in the password.
4. Click **Connect** → **Drivers** and copy the connection string. Add the database name `servicehub` before the `?`:

   ```
   mongodb+srv://<username>:<password>@cluster0.xxxxx.mongodb.net/servicehub?retryWrites=true&w=majority
   ```

---

## Step 3: Deploy the backend on Render

1. Go to https://render.com → **New +** → **Web Service** → choose your GitHub repository `servicehub-4`.
2. Fill in the form:

   | Field | Value |
   | --- | --- |
   | Name | `servicehub-api` (this becomes part of the address) |
   | Region | the closest one (for example Singapore) |
   | Branch | `main` |
   | **Root Directory** | `backend` |
   | Runtime | `Node` |
   | **Build Command** | `npm ci` |
   | **Start Command** | `npm start` |
   | Instance Type | `Free` |

3. Open **Advanced** → set **Health Check Path** to `/api/health`.
4. Under **Environment Variables** add these (type them in the Render page, never in a file):

   | Key | Value |
   | --- | --- |
   | `NODE_ENV` | `production` |
   | `MONGO_URI` | your Atlas connection string from Step 2 |
   | `JWT_SECRET` | a long random value (see below) |
   | `JWT_EXPIRES_IN` | `7d` |
   | `CLIENT_URL` | `https://temporary.example` (you will change it in Step 6) |
   | `APP_TIMEZONE` | `Asia/Karachi` |

   Create the secret on your computer with:

   ```bash
   node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
   ```

   Render fills in `PORT` by itself. In production the server refuses to start if `JWT_SECRET` is shorter than 32 characters or if `CLIENT_URL` is missing.
5. Click **Create Web Service**. Wait until the log says **Your service is live**.
6. Open `https://<your-service>.onrender.com/api/health`. You should see `"ServiceHub API is running"`. This address is your **live backend URL**.

> **Free plan note:** Render puts a free service to sleep after about 15 minutes without visitors. The next request can take 30 to 60 seconds. The website shows a message if this happens. Open the health address once before a demo to wake it up.

*(Optional: the file `render.yaml` in the repository describes this same service, so you can also use **New + → Blueprint**. The manual way above is easier for a first deployment.)*

---

## Step 4: Add demo data to the live database

The live database is empty. The seed script fills it with demo categories, services and accounts. It runs **on your computer** and writes into Atlas.

1. In `backend/.env` on your computer set `MONGO_URI` to the same Atlas connection string, keep `NODE_ENV=development`, and set a **strong** `SEED_PASSWORD` (not `Password123`: the site is public).
2. Run:

   ```bash
   cd backend
   npm install
   npm run seed
   ```

3. Remember the password. You will give the demo accounts to your mentor privately (do not write the password in the README):

   | Role | Email |
   | --- | --- |
   | Admin | `admin@servicehub.test` |
   | Provider | `provider@servicehub.test` |
   | Customer | `customer@servicehub.test` |

> The seed script **deletes** all existing data first. Run it only on a database you are happy to reset.

---

## Step 5: Deploy the frontend on Vercel

1. Go to https://vercel.com → **Add New…** → **Project** → import `servicehub-4`.
2. Set:

   | Field | Value |
   | --- | --- |
   | **Root Directory** | `frontend` |
   | Framework Preset | `Vite` (detected automatically) |
   | Build Command / Output | leave the defaults (`npm run build`, `dist`) |

3. Open **Environment Variables** and add:

   | Key | Value |
   | --- | --- |
   | `VITE_API_URL` | `https://<your-service>.onrender.com/api` (your Render address **plus `/api`**) |

   Do not add `VITE_SHOW_DEMO_ACCOUNTS`. The login page then hides the demo buttons, so the demo password is not shown to visitors.
4. Click **Deploy**. When it finishes you get an address like `https://servicehub-xxxx.vercel.app`. This is your **live frontend URL**.

> Vercel reads `VITE_API_URL` while it **builds** the site. If you change it later, press **Redeploy**. The file `frontend/vercel.json` makes page refreshes (for example on `/services`) work.

---

## Step 6: Tell the backend the address of the frontend

The backend only accepts requests from the frontend address (this is called CORS).

1. Render → your service → **Environment** → change `CLIENT_URL` to your Vercel address, **without a slash at the end**:
   `https://servicehub-xxxx.vercel.app`
2. **Save changes**. Render restarts the service automatically.

---

## Step 7: Test the live website

Open the Vercel address and check each line:

| # | Check | Expected |
| --- | --- | --- |
| 1 | Home page | Categories and services appear (this proves frontend → backend → database works) |
| 2 | Log in as customer, provider and admin | Each lands on its own page |
| 3 | Customer books a slot; provider confirms and completes it; customer reviews | The whole workflow works |
| 4 | Open `/services` and press refresh | The page loads (no 404) |
| 5 | Open the browser console (F12) | No red CORS errors |
| 6 | Open the site on your phone | The layout fits the screen |
| 7 | *(Optional)* Enter a wrong password 11 times | The 11th attempt shows "Too many failed login attempts". **This blocks your own address for 15 minutes, so do not do it just before a demo** |

## Step 8: Run Postman against the live backend

1. In Postman import `docs/postman/ServiceHub_Production.postman_environment.json`.
2. Set `baseUrl` to `https://<your-service>.onrender.com/api` and `demoPassword` to the seed password from Step 4.
3. Select that environment and run the whole collection with **Run**. Take a screenshot of the result.

(Running the collection creates a few test records in the live database. This is fine for a demo.)

## Step 9: Finish the portfolio

1. Put both live URLs in `README.md` (section *Live Demo*) and add a few screenshots of the **live** website to `docs/screenshots`.
2. Commit and push. Render and Vercel redeploy automatically on every push to `main`.
3. Check that the **CI** badge in the README is green.

---

## Troubleshooting

| Problem | Likely cause | Fix |
| --- | --- | --- |
| Render log: `Could not start the server: ... connection closed` or a timeout | Atlas does not allow Render's IP | Atlas → Network Access → allow `0.0.0.0/0`, wait 2 minutes, redeploy |
| Render log: `JWT_SECRET is missing or too short` | Variable missing or under 32 characters | Add a 96-character random value |
| Render log: `CLIENT_URL is required in production` | `CLIENT_URL` not set | Add it (Step 6) |
| Browser console: *blocked by CORS policy* | `CLIENT_URL` does not match the Vercel address | Use the exact address, with `https://` and no slash at the end; save and wait for the restart |
| Website says *Cannot reach the server* | Wrong `VITE_API_URL` or the service is asleep | Check the value ends with `/api`, redeploy Vercel, open the health address to wake Render |
| Page shows 404 after a refresh | `vercel.json` missing | Make sure `frontend/vercel.json` is committed |
| Vercel build fails | Wrong Root Directory | Set Root Directory to `frontend` |
| Render build fails | Wrong Root Directory | Set Root Directory to `backend` |
| Login works locally but not live | Database has no users | Run the seed script (Step 4) against the live database |
| Everything is slow the first time | Free Render service was asleep | Wait up to a minute, then it is fast |

## If a secret is ever exposed

If a password, connection string or `JWT_SECRET` is accidentally committed or shared, treat it as stolen: change the Atlas database password, create a new `JWT_SECRET` in Render (this logs everyone out), and update the values. Deleting the file from GitHub is not enough, because the old version stays in the history.
