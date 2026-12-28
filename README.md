# VisageTrack — Smart Attendance

VisageTrack is a face-recognition attendance system with blink-based liveness checks, duplicate prevention, attendance analytics, and CSV, Excel, and PDF exports.

## Stack

- **Web app:** Next.js 15, TypeScript, Tailwind CSS, NextAuth credentials
- **API:** FastAPI, SQLAlchemy, PostgreSQL
- **Vision:** OpenCV, MediaPipe, and face-recognition
- **Deployment:** Next.js dashboard on Vercel; Python API on a container host such as Render

## Repository layout

- `apps/web` — the Next.js dashboard
- `services/api` — FastAPI authentication, attendance, and computer-vision service
- `prisma/schema.prisma` — database schema reference
- `docker-compose.yml` — local PostgreSQL, API, and web app

## Deploy the dashboard to Vercel

This repository contains two applications. Import **the frontend app** as the Vercel project:

1. In Vercel, import `debxarjun/Smart-Attendance`.
2. If Vercel lists multiple applications, choose **frontend** and select **Import single project**. Do not choose the `Services` preset or import the Python API as the frontend.
3. Set the project **Root Directory** to `apps/web`. Keep the detected Next.js framework and build settings.
4. Add these environment variables in Vercel for Production and Preview:

   | Variable | Value |
   | --- | --- |
   | `NEXT_PUBLIC_API_URL` | Public API origin, for example `https://your-api.example.com` (no trailing slash and no `/api`) |
   | `NEXTAUTH_URL` | Your Vercel site URL, for example `https://your-project.vercel.app` |
   | `NEXTAUTH_SECRET` | A long random secret, for example output from `openssl rand -base64 32` |

5. Deploy or redeploy after adding the variables.

The dashboard can build without an API URL, but sign-in and live recognition stay unavailable until `NEXT_PUBLIC_API_URL` points to a reachable API. The production frontend no longer sends requests to `localhost`.

## Deploy the API

The face-recognition service uses native Python packages, so deploy `services/api` as a Docker web service on a Python container host. The repository includes `services/api/Dockerfile`.

Create a managed PostgreSQL database and configure these API service variables:

- `ENVIRONMENT=production`
- `DATABASE_URL` — the managed PostgreSQL connection string
- `JWT_SECRET` — a long random secret, different from `NEXTAUTH_SECRET`
- `CORS_ORIGINS` — your exact Vercel site origin, such as `https://your-project.vercel.app`; add comma-separated origins if you use a custom domain
- `SEED_ADMIN_EMAIL` and `SEED_ADMIN_PASSWORD` — set these before the first API startup to create the first admin account

The API creates its database tables on startup. It seeds an admin only when the database has no users. Production no longer falls back to the public demo password. After the API is live, set `NEXT_PUBLIC_API_URL` in Vercel to the API's public origin and redeploy the frontend.

Check API availability at `https://your-api.example.com/api/health`. Camera access requires HTTPS, which Vercel provides for the dashboard.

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

4. In a second terminal, start the web app:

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
