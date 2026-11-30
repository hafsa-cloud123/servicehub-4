# Final Submission Package

**Project:** ServiceHub – Local Service Booking Platform
**Intern:** [YOUR NAME]

## Links

| Item | Link |
| --- | --- |
| GitHub repository | `https://github.com/<your-username>/servicehub-4` |
| Live frontend (Vercel) | `https://YOUR-APP.vercel.app` |
| Live backend (Vercel or Render) | `https://YOUR-API.vercel.app/api/health` |

**Demo accounts for the mentor** (send the password privately, never write it in the repository):

| Role | Email |
| --- | --- |
| Admin | `admin@servicehub.test` |
| Provider | `provider@servicehub.test` |
| Customer | `customer@servicehub.test` |

## Deliverables

| Required item | Where it is |
| --- | --- |
| Complete source code | `backend/` and `frontend/` folders |
| GitHub repository with clean history and README | repository root, `README.md` |
| Live frontend and backend | links above, guides in `docs/DEPLOYMENT_VERCEL.md` and `docs/DEPLOYMENT.md` |
| Database integration | MongoDB Atlas; `docs/DATABASE.md` |
| README with all required sections | `README.md` |
| API documentation | `docs/API.md` |
| Architecture diagram | `docs/images/architecture.png`, `docs/ARCHITECTURE.md` |
| Database design | `docs/images/er.png`, `docs/DATABASE.md` |
| Testing checklist and Postman collection | `docs/TESTING.md`, `docs/postman/` |
| Testing evidence (screenshots) | `docs/screenshots/` and your Postman run screenshots |
| Security and secrets handling | `docs/SECURITY.md`, `scripts/check-secrets.js`, `.env.example` files |
| Demonstration and technical explanation | `docs/PRESENTATION.md` |
| Challenges, solutions and future improvements | `docs/PRESENTATION.md` |

## Checklist before you submit

**Code and repository**

- [ ] `node scripts/check-secrets.js` prints "Secrets check passed"
- [ ] `git ls-files | grep .env` lists only `.env.example` files
- [ ] No `node_modules` or `dist` folder is committed
- [ ] The GitHub repository shows `backend` and `frontend` as normal folders (no arrow icon)
- [ ] The commit history has meaningful messages
- [ ] The **CI** badge in the README is green
- [ ] `[YOUR NAME]` and the live links are filled in (README and this file)

**Live website**

- [ ] The health address of the API answers
- [ ] The website loads services
- [ ] Login works for the admin, provider and customer
- [ ] The complete booking workflow works (book, confirm, complete, review)
- [ ] A refresh on a deep page such as `/services` works
- [ ] No CORS errors in the browser console
- [ ] The site looks right on a phone

**Testing evidence**

- [ ] Postman run (local) with all tests passing
- [ ] Postman run (production) with all tests passing
- [ ] `npm run test:api` output
- [ ] Screenshots of the live website for each role

**Presentation**

- [ ] Practise the demo in `docs/PRESENTATION.md` once with the live site
- [ ] Open the API health address two minutes before the demo (wakes up a sleeping free service)
- [ ] Be ready to explain: login and roles, the booking rules, and how the project is deployed

## Evaluation criteria and where to find the evidence

| Area | Weight | Evidence |
| --- | --- | --- |
| Project Planning and Architecture | 10% | Planning document, `docs/ARCHITECTURE.md` |
| React and Frontend Implementation | 15% | `frontend/`, screenshots |
| Backend and API Development | 15% | `backend/`, `docs/API.md` |
| Database and Data Management | 10% | `backend/models/`, `docs/DATABASE.md` |
| Authentication and Security | 10% | `backend/middleware/auth.js`, `docs/SECURITY.md` |
| Business Features and Logic | 10% | `backend/controllers/bookingController.js`, `docs/ARCHITECTURE.md` |
| Testing and Debugging | 10% | `docs/TESTING.md`, Postman, `npm run test:api` |
| Production Deployment | 5% | live links, `docs/DEPLOYMENT_VERCEL.md` |
| Code Quality and GitHub Practice | 5% | repository structure, commits, CI |
| Documentation and Presentation | 5% | `README.md`, `docs/` |
| Independence and Problem Solving | 5% | challenges in `docs/PRESENTATION.md` |
