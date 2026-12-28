import os

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import select

from app.api.routes import router
from app.core.config import get_settings
from app.core.database import AsyncSessionLocal, init_db
from app.core.security import hash_password
from app.models.entities import Department, Role, User

settings = get_settings()

app = FastAPI(
    title=settings.app_name,
    version="0.1.0",
    description="Smart attendance API with JWT auth, face registration, real-time recognition, liveness checks, and reports.",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(router, prefix="/api")
# Browser requests are routed through Vercel at /api/backend/*; expose the same
# endpoints there as well in case the service receives the original path.
app.include_router(router, prefix="/api/backend", include_in_schema=False)


@app.on_event("startup")
async def startup() -> None:
    await init_db()
    await seed_bootstrap_admin()


async def seed_bootstrap_admin() -> None:
    async with AsyncSessionLocal() as session:
        existing = await session.scalar(select(User.id).limit(1))
        if existing:
            return

        department = Department(name="Operations", code="OPS")
        session.add(department)
        await session.flush()
        seed_email = os.getenv("SEED_ADMIN_EMAIL")
        seed_password = os.getenv("SEED_ADMIN_PASSWORD")
        if settings.environment != "production":
            seed_email = seed_email or "admin@attendly.local"
            seed_password = seed_password or "Attendly@2026"
        if not seed_email or not seed_password:
            raise RuntimeError("Set SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD before the first production startup.")

        admin = User(
            externalId="ADM-0001",
            name="Attendly Admin",
            email=seed_email.lower(),
            passwordHash=hash_password(seed_password),
            role=Role.ADMIN,
            departmentId=department.id,
            title="System Administrator",
        )
        session.add(admin)
        await session.commit()

