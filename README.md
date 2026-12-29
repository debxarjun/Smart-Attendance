# Attendly

Smart Attendance (Attendly) is a browser-based attendance platform for face enrollment, live recognition, daily attendance records, analytics, and exports.

**Live app:** [smart-attendance-ruddy-nine.vercel.app](https://smart-attendance-ruddy-nine.vercel.app/)

## What it does

- Sign in or create an account, then enroll a face profile with three camera samples.
- Check camera-frame quality and compare live face embeddings with enrolled profiles.
- Use a blink cue as a basic liveness check before attendance is recorded. It can help reject a still photo, but it is not a guarantee against every spoof.
- Prevent duplicate attendance records for the same person on the same day.
- Review attendance by date range, search and filter records, and export CSV, Excel, or PDF files.
- View attendance trends, department totals, recent activity, and report summaries.
- Show a facial-expression estimate (`Happy`, `Neutral`, `Sad`, or `Unclear`) based on face-landmark cues. This is a lightweight visual estimate, not a reliable reading of someone’s internal emotion.

Recognition displays a normalized match score, not a probability. Results depend on enrollment quality, lighting, camera angle, and whether the face is clearly visible. Recognition requires the API and an enrolled face profile; the browser does not create a match or attendance record when the API is unavailable.

## Technology

- **Web app:** Next.js 15, TypeScript, Tailwind CSS, NextAuth credentials
- **API:** FastAPI, SQLAlchemy, PostgreSQL
- **Vision:** OpenCV, MediaPipe, and `face-recognition`
- **Hosting:** Vercel Services (public Next.js web service and private Python API service)

## Repository layout

- `apps/web` — Next.js app, dashboard, camera UI, and same-origin API proxy
- `services/api` — FastAPI authentication, attendance, face enrollment, recognition, and reports
- `prisma/schema.prisma` — database schema reference
- `docker-compose.yml` — local PostgreSQL, API, and web app
- `vercel.json` — Vercel service definitions and routing

## Deploy on Vercel

Import the repository as a Vercel **Services** project and keep the root directory set to `./`. The root `vercel.json` defines:

- `web` — public Next.js service
- `api` — private FastAPI container service

The web service calls the API using Vercel’s `ATTENDANCE_API_URL` service binding. The browser calls the same-origin `/api/backend/*` proxy; it does not need a separate API account or a public API URL.

Set these environment variables before the first production deployment:

### Web service

| Variable | Purpose |
| --- | --- |
| `NEXTAUTH_SECRET` | Unique random secret for NextAuth |
| `NEXTAUTH_URL` | Production web URL, for example `https://your-project.vercel.app` |
| `NEXT_PUBLIC_API_URL` | Optional. The Vercel deployment uses the same-origin API proxy by default. |

### API service

| Variable | Purpose |
| --- | --- |
| `ENVIRONMENT` | Set to `production` |
| `DATABASE_URL` | Managed PostgreSQL connection string |
| `JWT_SECRET` | Unique random secret, different from `NEXTAUTH_SECRET` |
| `SEED_ADMIN_EMAIL` | Initial administrator email |
| `SEED_ADMIN_PASSWORD` | Strong initial administrator password |
| `PORT` | `8000` |

Vercel injects `ATTENDANCE_API_URL` from the service binding; do not set it manually. Keep the API private and do not add a public rewrite for it. Use managed PostgreSQL because Vercel container filesystems are not durable. The API creates its tables on startup and creates the initial administrator only when the database has no users. Production does not use the development demo password. Keep the database URL and application secrets private.

## Run locally

Requirements: Node.js 20 or later, Python 3.11 or later, and Docker for PostgreSQL.

1. Copy `.env.example` to `.env` and configure the local database and secrets.
2. Start PostgreSQL:
   ```bash
   docker compose up postgres
   ```
3. In one terminal, install and start the API:
   ```bash
   cd services/api
   python -m venv .venv
   # Windows PowerShell: .\.venv\Scripts\Activate.ps1
   # macOS/Linux: source .venv/bin/activate
   python -m pip install -e ".[dev]"
   python -m uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
   ```
4. In a second terminal, install and start the web app from the repository root:
   ```bash
   npm install
   npm run dev:web
   ```

Open `http://localhost:3000`. For local development, the bootstrap administrator defaults to `admin@attendly.local` / `Attendly@2026`; override these values before sharing a local environment.

## Checks

From the repository root:

```bash
npm run build
npm run typecheck
npm run lint
```

From `services/api` with its development dependencies installed:

```bash
python -m pytest tests
python -m compileall -q app
```

The production smoke check for the current deployment returned `{"status":"ok","service":"smart-attendance-api"}` from `/api/backend/health`. The authenticated dashboard, registration, recognition, attendance, analytics, reports, and users routes loaded, and the camera preview started and stopped. The smoke check did not submit a recognition scan because a successful scan can write an attendance record. Test recognition with an enrolled test person when it is safe to create that record.

## Privacy and limitations

Face registration and attendance use the configured server and database; they are not stored only in the browser. A camera preview is opened only after the user starts it. Recognition sends camera frames to the API after the user starts recognition. Blink liveness and facial-expression estimates are signals for this demo, not guarantees or identity/security proofs.

