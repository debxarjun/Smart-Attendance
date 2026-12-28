# VisageTrack — Smart Attendance

VisageTrack is a face-recognition attendance system with blink-based liveness checks, duplicate prevention, attendance analytics, and CSV, Excel, and PDF exports.

## Stack

- **Web app:** Next.js 15, TypeScript, Tailwind CSS, NextAuth credentials
- **API:** FastAPI, SQLAlchemy, PostgreSQL
- **Vision:** OpenCV, MediaPipe, and face-recognition
- **Deployment:** Vercel multi-service project (Next.js web service + private Python container API)

## Repository layout

- `apps/web` — the Next.js dashboard
- `services/api` — FastAPI authentication, attendance, and computer-vision service
- `prisma/schema.prisma` — database schema reference
- `docker-compose.yml` — local PostgreSQL, API, and web app
- `vercel.json` — Vercel Services definitions, private service binding, and public routing

## Deploy on Vercel

This repository is configured as one Vercel project with two services. Import the repository with the **Services** preset and keep the root directory at `./`.

The service layout is:

- `web` — public Next.js service. All public site routes go to this service.
- `api` — private FastAPI container service. It receives no direct public traffic.
- `web` calls `api` through Vercel's `ATTENDANCE_API_URL` service binding. Browser requests use the same-origin `/api/backend/*` Next.js route, which forwards to the private service.

People use one Smart Attendance account for the web app and recognition service. They can create an account from the sign-in page, then enroll their own face from Registration; admins can enroll other people. The browser does not need a separately configured API account.

After importing, refresh the Services configuration if Vercel still shows the repository's earlier setup. Confirm it detects both `web` and `api` from the root `vercel.json`.

Configure environment variables before the first production deployment:

### Web service

| Variable | Value |
| --- | --- |
| `NEXT_PUBLIC_API_URL` | Optional. On Vercel, browser requests default to the same-origin `/api/backend` proxy, which uses the `ATTENDANCE_API_URL` service binding. |
| `NEXTAUTH_SECRET` | A unique random secret |
| `NEXTAUTH_URL` | The Vercel deployment URL, such as `https://your-project.vercel.app` |

### API service

| Variable | Value |
| --- | --- |
| `ENVIRONMENT` | `production` |
| `DATABASE_URL` | Connection string for a managed PostgreSQL database |
| `JWT_SECRET` | A unique random secret different from `NEXTAUTH_SECRET` |
| `SEED_ADMIN_EMAIL` | Email for the initial administrator |
| `SEED_ADMIN_PASSWORD` | A strong password for the initial administrator |
| `PORT` | `8000` |

Do not create an `ATTENDANCE_API_URL` environment variable yourself. Vercel injects it from the service binding in `vercel.json`. The API remains private; do not add a public rewrite to it. The browser proxy route is part of the web service.

A managed PostgreSQL database is required because Vercel container filesystems are not durable storage. The API creates its tables on startup and creates the initial admin only when the database has no users. Production does not use the public demo password. Keep the database URL and both application secrets private.

## Run locally

1. Copy `.env.example` to `.env`.
2. Start PostgreSQL:
   ```bash
   docker compose up postgres
   ```
3. Install Node packages and start the API:
   ```bash
   npm install
   npm run dev:api
   ```
4. In another terminal, start the web app:
   ```bash
   npm run dev:web
   ```

Open `http://localhost:3000`. In development, the bootstrap admin defaults to `admin@attendly.local` / `Attendly@2026`; change these values in `.env` before sharing the environment.

## Main workflows

- Admins create users and capture three webcam samples from Registration.
- The API checks image quality, extracts embeddings, and stores accepted face samples.
- Recognition sends camera frames to the API, checks a blink for liveness, matches enrolled embeddings, and records attendance once per person per day.
- Attendance, analytics, and reports provide filters and CSV, Excel, or PDF exports.

Recognition requires the API and an enrolled face profile. The browser does not pretend to recognize a face or record attendance when the API is missing.

