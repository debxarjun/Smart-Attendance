# VisageTrack - Smart Attendance

VisageTrack is a full-stack smart attendance system with real-time face recognition, blink-based liveness checks, attendance de-duplication, analytics, exports, and a modern SaaS dashboard.

## Stack

- Frontend: Next.js 15, TypeScript, Tailwind CSS, shadcn-style components, Framer Motion, Recharts, NextAuth
- Backend: FastAPI, JWT auth, SQLAlchemy async service layer
- Computer vision: OpenCV, MediaPipe, `face_recognition` with an OpenCV fallback for local demos
- Database: PostgreSQL with Prisma schema and generated client support
- Exports: CSV, Excel, PDF
- Deployment: Docker Compose, web/API Dockerfiles, Vercel config for the dashboard

## Project Structure

```txt
apps/web                 Next.js dashboard
services/api             FastAPI service and vision pipeline
prisma/schema.prisma     PostgreSQL data model
docker-compose.yml       Local full-stack runtime
.env.example             Environment variables
```

## Quick Start

1. Create your environment file:

```bash
cp .env.example .env
```

2. Start PostgreSQL:

```bash
docker compose up postgres
```

3. Install and prepare the web app:

```bash
npm install
npm run db:generate
npm run db:push
```

4. Start the FastAPI backend:

```bash
cd services/api
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
python -m uvicorn app.main:app --reload --port 8000
```

5. Start the dashboard:

```bash
npm run dev:web
```

Open `http://localhost:3000`. The bootstrap admin is:

```txt
admin@attendly.local
Attendly@2026
```

## Core Workflows

- Admins create users and capture 3 webcam samples from `/registration`.
- The API validates frame quality: one face, acceptable sharpness, and usable brightness.
- Accepted samples are converted to embeddings and stored against the user.
- `/recognition` streams webcam frames, verifies liveness, matches against embeddings, and records attendance.
- Attendance records are unique by `userId + date`, preventing duplicate daily marking.
- Admins can search, filter, sort, and export attendance from `/attendance` and `/reports`.
- Users can view personal attendance stats and monthly calendar from `/profile`.

## API Highlights

- `POST /api/auth/signup`
- `POST /api/auth/login`
- `GET /api/users`
- `POST /api/users`
- `POST /api/faces/samples`
- `POST /api/recognition/identify`
- `GET /api/attendance`
- `POST /api/attendance/mark`
- `GET /api/dashboard/summary`
- `GET /api/analytics/trends`
- `GET /api/reports/export`

## Recognition Notes

The backend uses `face_recognition` when native dependencies are available. On machines where dlib cannot be installed quickly, the service falls back to OpenCV quality checks and deterministic development embeddings so the product flow remains testable. Production deployments should install `face_recognition`, calibrate `FACE_DISTANCE_THRESHOLD`, and use camera-specific lighting checks.

Liveness currently tracks blink evidence per recognition session with MediaPipe Face Mesh. For higher-security deployments, add challenge-response prompts, depth cameras, or model-based spoof detection.

## Full Docker Run

```bash
cp .env.example .env
docker compose up --build
```

Dashboard: `http://localhost:3000`
API docs: `http://localhost:8000/docs`

## Deployment

- Deploy `apps/web` to Vercel and set `NEXT_PUBLIC_API_URL`, `NEXTAUTH_URL`, `NEXTAUTH_SECRET`, and `DATABASE_URL`.
- Deploy `services/api` to a Python container host with camera ingress permissions where needed.
- Use managed PostgreSQL and run `npm run db:push` or Prisma migrations before first traffic.
- Store captured sample images in Cloudinary if you enable long-term image retention.
