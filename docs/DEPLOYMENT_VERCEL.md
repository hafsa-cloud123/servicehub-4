# Deploy Frontend AND Backend on Vercel (step by step)

Both parts of ServiceHub are deployed on **Vercel** as **two separate Vercel projects** that use the **same GitHub repository**:

```
Browser ──► Vercel project 1: servicehub-web  (React website, Root Directory = frontend)
                │  calls the API
                ▼
            Vercel project 2: servicehub-api  (Express API as a serverless function, Root Directory = backend)
                │
                ▼
            MongoDB Atlas (database)
```

| | Project 1 (website) | Project 2 (API) |
| --- | --- | --- |
| Name | `servicehub-web` | `servicehub-api` |
| Root Directory | `frontend` | `backend` |
| Framework Preset | Vite | **Other** |
| Needs these variables | `VITE_API_URL` | `NODE_ENV`, `MONGO_URI`, `JWT_SECRET`, `JWT_EXPIRES_IN`, `CLIENT_URL`, `APP_TIMEZONE` |

> **How the API works on Vercel.** Vercel has no always-running server. Every request starts the function in `backend/api/index.js`, which connects to the database (the connection is reused) and passes the request to the normal Express app. The file `backend/vercel.json` sends every URL to that function. When you run the API on your own computer, `server.js` is used instead.

> **Order matters:** Atlas → GitHub → API project → demo data → website project → tell the API the website address → test.

---

## Step 1: Local preparation (PowerShell)

Open PowerShell in your project folder (the one that contains `backend`, `frontend` and `docs`):

```powershell
cd "C:\Users\Dell\Downloads\servicehub-task4\servicehub-fullstack"
```

Create the two local `.env` files:

```powershell
copy backend\.env.example backend\.env
copy frontend\.env.example frontend\.env
```

Create a long random secret and copy the output:

```powershell
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

Open `backend\.env` (for example `code backend\.env`) and set these three lines:

```
MONGO_URI=mongodb+srv://<username>:<password>@cluster0.xxxxx.mongodb.net/servicehub?retryWrites=true&w=majority
JWT_SECRET=<paste the long secret here>
SEED_PASSWORD=<your own strong password, not Password123>
```

Check that everything works on your computer first. **Window 1:**

```powershell
cd backend
npm install
npm run seed
npm run dev
```

Open http://localhost:5000/api/health (it must say "ServiceHub API is running"). **Window 2:**

```powershell
cd "C:\Users\Dell\Downloads\servicehub-task4\servicehub-fullstack\frontend"
npm install
npm run dev
```

Open http://localhost:5173 and log in. Then press `Ctrl + C` in both windows.

## Step 2: Check secrets and the repository

```powershell
cd "C:\Users\Dell\Downloads\servicehub-task4\servicehub-fullstack"
node scripts/check-secrets.js
Test-Path frontend\.git
Test-Path backend\.git
```

The first command must print `Secrets check passed`. Both `Test-Path` lines must print `False`. If one prints `True`, delete that hidden folder, for example:

```powershell
Remove-Item -Recurse -Force frontend\.git
```

## Step 3: Push to GitHub

Create an **empty** repository named `servicehub-4` on github.com (do not add a README). Then:

```powershell
git init
git branch -M main
git add .
git status
```

In the list there must be **no** `.env` file (only `.env.example`). Then:

```powershell
git commit -m "feat: final production-ready version"
git remote add origin https://github.com/hafsa-cloud123/servicehub-4.git
git push -u origin main
```

If Git says "Author identity unknown":

```powershell
git config --global user.name "Hafsa Mudassar"
git config --global user.email "your-email@example.com"
```

and run the `git commit` line again.

If you already pushed an older version, copy the new files over your folder and push again:

```powershell
git add .
git commit -m "feat: deploy backend on Vercel"
git push
```

## Step 4: Open MongoDB Atlas for Vercel

1. https://cloud.mongodb.com → **Database**: the cluster must be *Active* (press **Resume** if it is paused).
2. **Network Access** → **Add IP Address** → **Allow Access From Anywhere** (`0.0.0.0/0`) → **Confirm**.
   Vercel functions use changing IP addresses, so a fixed address cannot be used. Your database is still protected by its username and password.
3. Wait two minutes until the status is *Active*.

## Step 5: Create the API project on Vercel (project 2)

1. Go to https://vercel.com and sign up **with GitHub**.
2. **Add New…** → **Project** → find `servicehub-4` → **Import**.
3. Set these fields:

   | Field | Value |
   | --- | --- |
   | Project Name | `servicehub-api` |
   | **Framework Preset** | **Other** |
   | **Root Directory** | click **Edit** and choose `backend` |
   | Build Command, Output Directory, Install Command | leave them as they are |

4. Open **Environment Variables** and add these six (Name and Value):

   | Name | Value |
   | --- | --- |
   | `NODE_ENV` | `production` |
   | `MONGO_URI` | your Atlas connection string |
   | `JWT_SECRET` | a long random secret (run the Step 1 command again to create a new one; at least 32 characters) |
   | `JWT_EXPIRES_IN` | `7d` |
   | `CLIENT_URL` | `http://localhost:5173` (temporary, you will change it in Step 8) |
   | `APP_TIMEZONE` | `Asia/Karachi` |

5. Press **Deploy**. After about a minute you get an address such as `https://servicehub-api.vercel.app`. **Write it down.**
6. Test it in PowerShell (use your address):

   ```powershell
   Invoke-RestMethod https://servicehub-api.vercel.app/api/health
   ```

   You must see "ServiceHub API is running". The first request after a pause can take a few seconds.

> Use the short **production address** shown on the project page (`servicehub-api.vercel.app`), not the long address of a single deployment.

## Step 6: Put the demo data into the live database

This runs **on your computer** and writes into Atlas (the same `MONGO_URI` as in Vercel):

```powershell
cd "C:\Users\Dell\Downloads\servicehub-task4\servicehub-fullstack\backend"
npm run seed
```

It must print `Seed complete`. Demo accounts: `admin@servicehub.test`, `provider@servicehub.test`, `customer@servicehub.test` with your `SEED_PASSWORD`. Give this password to your mentor privately; never write it in the README.

> The seed script **deletes** the existing data first.

## Step 7: Create the website project on Vercel (project 1)

1. **Add New…** → **Project** → `servicehub-4` → **Import** again (the same repository).
2. Set these fields:

   | Field | Value |
   | --- | --- |
   | Project Name | `servicehub-web` |
   | Framework Preset | `Vite` (detected automatically) |
   | **Root Directory** | click **Edit** and choose `frontend` |
   | Build Command, Output Directory | leave the defaults |

3. **Environment Variables**: add exactly one (use your API address and keep `/api` at the end):

   | Name | Value |
   | --- | --- |
   | `VITE_API_URL` | `https://servicehub-api.vercel.app/api` |

   Do not add `VITE_SHOW_DEMO_ACCOUNTS`. The demo login buttons then stay hidden on the public site.
4. Press **Deploy**. You get an address such as `https://servicehub-web.vercel.app`. **Write it down.**

> Vercel reads `VITE_API_URL` while it **builds** the website. If you change it later, go to **Deployments → ⋯ → Redeploy**.

## Step 8: Tell the API the website address (CORS)

1. Vercel → project **servicehub-api** → **Settings** → **Environment Variables**.
2. Edit `CLIENT_URL` and set it to the website address **without a slash at the end**:
   `https://servicehub-web.vercel.app`
3. Save. Environment variables only apply to new deployments, so open **Deployments**, click **⋯** on the latest one and press **Redeploy**.

## Step 9: Test the live website

Open the website address and check:

| # | Check | Expected |
| --- | --- | --- |
| 1 | Home page | Categories and services appear |
| 2 | Log in as customer, provider and admin | Each opens its own page |
| 3 | Book a slot, confirm and complete it as the provider, review it as the customer | The whole workflow works |
| 4 | Open `/services` and refresh the page | The page opens (no 404) |
| 5 | Press `F12` and look at the Console | No red CORS errors |
| 6 | Open the site on your phone | The layout fits the screen |

## Step 10: Run Postman against the live API

1. In Postman import `docs/postman/ServiceHub_Production.postman_environment.json`.
2. Set `baseUrl` to `https://servicehub-api.vercel.app/api` and `demoPassword` to your `SEED_PASSWORD`.
3. Select that environment and press **Run** on the **whole** collection (not single requests). Take a screenshot.

## Step 11: Finish

Put the two live addresses and your name in `README.md` (and `docs/FINAL_SUBMISSION.md`), add screenshots of the live site to `docs/screenshots`, then:

```powershell
git add .
git commit -m "docs: add live links and screenshots"
git push
```

Vercel redeploys both projects automatically on every push to `main`.

---

## Troubleshooting

| Problem | Likely cause | Fix |
| --- | --- | --- |
| Opening the API address shows a Vercel **404 NOT_FOUND** page | Root Directory is not `backend`, or `backend/vercel.json` was not pushed | Project → Settings → General → Root Directory = `backend`; push the file; Redeploy |
| API answers `Server configuration error` (500) | A variable is missing or `JWT_SECRET` is shorter than 32 characters | Add or fix the variables, then **Redeploy** |
| API answers `Cannot connect to the database` (503) | Atlas does not allow the connection, or `MONGO_URI` is wrong | Do Step 4 again and check the password in `MONGO_URI`; Redeploy |
| Opening the API address shows a Vercel **login page** (Authentication Required) | Deployment Protection is on | Project → Settings → **Deployment Protection** → turn **Vercel Authentication** off for the production deployment; use the short production address |
| Browser console: *blocked by CORS policy* | `CLIENT_URL` does not match the website address, or the API was not redeployed | Exact address, `https://`, no slash at the end; save; **Redeploy** the API |
| Website says *Cannot reach the server* | Wrong or missing `VITE_API_URL` | It must end with `/api`; **Redeploy** the website |
| Page shows 404 after a refresh | `frontend/vercel.json` missing | Make sure it is pushed; Redeploy |
| Build fails with a Node version message | Wrong Node version | Project → Settings → General → Node.js Version = `22.x` |
| Login works locally but not live | The live database is empty | Run Step 6 |
| The first request is slow | The function was asleep (cold start) | Wait a few seconds; it is fast afterwards |

**Where to look for errors:** Vercel → your project → **Logs** (or **Deployments → the deployment → Functions / Runtime Logs**). The API writes the exact reason there, for example "JWT_SECRET is missing".

**Speed tip (optional):** Vercel → `servicehub-api` → Settings → **Functions** → choose the function region closest to your Atlas region.

## Good to know

- Rate limiting counts requests per running function instance on Vercel, so it is weaker than on a single server. It still slows down password guessing, but it is not a perfect limit.
- The free (Hobby) plan of Vercel is meant for personal, non-commercial projects, which is fine for a portfolio.
- If a secret is ever exposed, change the Atlas password and `JWT_SECRET`, update both in Vercel and Redeploy.
