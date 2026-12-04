# Sweety – blood glucose tracker

A small web app where a patient records up to four blood glucose readings a day and views daily, month-to-date and monthly reports.

**Stack:** Node.js + Express API · PostgreSQL · Redis · BullMQ · React (Vite) · Jest/Supertest and Vitest/React Testing Library.

![Dashboard](screenshots/02-dashboard.png)

## Features

- Sign up / log in (bcrypt-hashed passwords, JWT auth). Users only ever see their own readings.
- Add, view, edit and delete readings (date, time slot, value in mg/dl).
- Validation with clear messages in the UI (and enforced again on the server and by database constraints).
- Reports: highest, lowest, average (1 decimal) and count for **Daily**, **Month to date** and **Last month**, with an empty state; the daily report lists each reading with its slot.
- Bonus included: pagination on `GET /readings`, line chart (Recharts), full-stack `docker-compose.yml` (PostgreSQL, Redis, API, Client), React Testing Library tests for the reading form, Redis caching for reports (cleared on reading changes), BullMQ daily reminder job for users with fewer than 4 readings, and a Doctor role portal to view assigned patients' reports.

## Requirements

Node.js 18+ (`pnpm`) and PostgreSQL 14+ — or just Docker to run the full stack.

## Setup

### Option 1: Docker (recommended — starts everything)

```bash
docker compose up -d --build             # starts PostgreSQL (5433), Redis (6379), API (4000), and Client (5173)
docker compose exec server pnpm db:seed  # optional: demo patient + demo doctor + ~75 days of readings
```

Open **http://localhost:5173** in your browser.

### Option 2: Run locally with pnpm

```bash
# 1. Database (Docker PostgreSQL on localhost:5433, or your own local Postgres)
docker compose up -d db

# 2. API
cd server
cp .env.example .env                      # set DATABASE_URL (port 5433 if using Docker db) / JWT_SECRET
pnpm install
pnpm db:migrate                           # creates the tables
pnpm db:seed                              # demo user + ~75 days of readings
pnpm dev                                  # http://localhost:4000

# 3. Client (new terminal)
cd client
cp .env.example .env
pnpm install
pnpm dev                                  # http://localhost:5173
```

**Demo logins:**
- **Patient:** `demo@sweety.app` / `demo12345`
- **Doctor:** `doctor@sweety.app` / `doctor12345` (assigned to `demo@sweety.app`)

You can also click **Patient** or **Doctor** under *Demo accounts* on the login page.

The seed starts from *yesterday*, so today is empty and you can try adding readings straight away.

## Tests

```bash
# API – unit tests + integration tests against a real PostgreSQL
docker compose exec db createdb -U sweety sweety_test   # or: createdb sweety_test
cd server && TEST_DATABASE_URL=postgres://sweety:sweety@localhost:5433/sweety_test pnpm test

# Client – reading form tests
cd client && pnpm test
```

**Warning:** the API integration tests truncate the `users` and `readings` tables of the *test* database. Never point `TEST_DATABASE_URL` at your real data.

## Environment variables

`server/.env.example`

| Variable | Purpose |
| --- | --- |
| `PORT` | API port (default 4000) |
| `DATABASE_URL` | PostgreSQL connection string |
| `REDIS_URL` | Optional, Redis connection string for report caching and BullMQ reminders |
| `JWT_SECRET` | Secret for signing tokens – use a long random string |
| `JWT_EXPIRES_IN` | Token lifetime (default `7d`) |
| `CLIENT_ORIGIN` | Allowed CORS origin (default `http://localhost:5173`) |
| `TEST_DATABASE_URL` | Optional, database used by the tests |

`client/.env.example`: `VITE_API_URL` – base URL of the API.

## API

All routes except `/auth/register` and `/auth/login` need `Authorization: Bearer <token>`. Errors look like `{ "error": "message" }`.

| Method & path | Description |
| --- | --- |
| `POST /auth/register` | `{ name, email, password, role? }` (`role`: `patient` or `doctor`) → `{ token, user }` |
| `POST /auth/login` | `{ email, password }` → `{ token, user }` |
| `GET /auth/me` | Current user |
| `GET /readings` | `?page=1&limit=20` plus optional `date`, `from`, `to` filters. Returns `{ data, page, limit, total, totalPages }` |
| `POST /readings` | `{ date: "YYYY-MM-DD", slot, value }`. Slots: `morning`, `after_breakfast`, `after_lunch`, `after_dinner` |
| `PUT /readings/:id` | Same body as POST |
| `DELETE /readings/:id` | 204 on success |
| `GET /reports/daily?date=` | Stats + list of that day's readings |
| `GET /reports/month-to-date?date=` | 1st of the month → selected date |
| `GET /reports/monthly?date=` | The whole month *before* the selected date's month |
| `GET /doctor/patients` | *(Doctor)* List assigned patients |
| `POST /doctor/patients` | *(Doctor)* `{ email }` — assign a patient to the doctor |
| `GET /doctor/patients/:id/reports/:type?date=` | *(Doctor)* View an assigned patient's report |
| `GET /doctor/patients/:id/readings` | *(Doctor)* View an assigned patient's readings |

## Project layout

```
server/src
  app.js · index.js · config.js · db.js · cache.js
  schema.sql · migrate.js · seed.js
  dates.js         date helpers + report date ranges (pure, unit-tested)
  validation.js    validation rules and exact error messages (pure, unit-tested)
  jobs/reminders.js BullMQ daily reminder queue and worker
  middleware/auth.js
  routes/auth.js · readings.js · reports.js · doctor.js
server/tests       dates, validation, doctor, and API integration tests
client/src
  App.jsx · api.js · validate.js · dates.js · slots.js
  components/      AuthForm · DayLog · DoctorDashboard · ReadingForm (+ test) · ReadingHistory · Reports · TrendChart
docker-compose.yml + server/Dockerfile + client/Dockerfile
```

## Notes

### Assumptions

- **Check order for readings:** value → slot → date → "max 4 per day" → "slot already used". Max-4 is checked before the duplicate-slot rule because once a day has four readings every slot is taken, so the duplicate message would otherwise always hide the max-4 message.
- **Integers only** for glucose values (whole number, 40–600 inclusive). Numeric strings such as `"112"` are accepted.
- **"Future" is based on the server's local date.** Dates are stored as plain `DATE` and passed around as `YYYY-MM-DD` strings so timezone conversion can never shift a reading to another day.
- **Monthly report = the calendar month before the selected date's month** (selected 15 Oct → 1–30 Sep), as in the brief's example. Reports cannot be requested for a future date.
- **Slot uniqueness is also a database constraint** (`UNIQUE (user_id, reading_date, slot)`), so two simultaneous requests cannot create a duplicate.
- **Average** is computed in SQL and rounded to 1 decimal; the UI always shows one decimal.
- Login uses one generic error for "unknown email" and "wrong password". Passwords must be at least 8 characters.
- The JWT is kept in `localStorage` for simplicity.
- No glucose "normal / high / low" colouring: that is medical interpretation the brief did not ask for.

### What I would improve with more time

- Store the JWT in an httpOnly cookie, add refresh tokens, rate-limit login and add password reset.
- Let users set their own timezone and use it for "today" and the future-date check.
- Request validation with a schema library (e.g. zod) shared by client and server.
- End-to-end tests (Playwright) and tests for the API client and report components.
- CSV/PDF export of reports for doctor visits.
