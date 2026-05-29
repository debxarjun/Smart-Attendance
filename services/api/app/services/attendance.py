from datetime import date, datetime, time

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.config import get_settings
from app.models.entities import AttendanceRecord, AttendanceStatus, User


settings = get_settings()


def _late_cutoff() -> time:
    hour, minute = [int(value) for value in settings.attendance_late_after.split(":", maxsplit=1)]
    return time(hour=hour, minute=minute)


def status_for_now(now: datetime | None = None) -> AttendanceStatus:
    current = now or datetime.now()
    return AttendanceStatus.LATE if current.time() > _late_cutoff() else AttendanceStatus.PRESENT


async def mark_attendance_once(
    session: AsyncSession,
    *,
    user_id: str,
    confidence: float,
    source: str = "face",
    camera_id: str | None = None,
    session_id: str | None = None,
    liveness_pass: bool = False,
    status: AttendanceStatus | None = None,
) -> tuple[AttendanceRecord, bool]:
    today = date.today()
    existing_result = await session.execute(
        select(AttendanceRecord)
        .options(selectinload(AttendanceRecord.user).selectinload(User.department))
        .where(AttendanceRecord.userId == user_id, AttendanceRecord.date == today)
    )
    existing = existing_result.scalar_one_or_none()
    if existing:
        return existing, False

    user_result = await session.execute(select(User).options(selectinload(User.department)).where(User.id == user_id))
    user = user_result.scalar_one()
    department = user.department.name if user.department else "Unassigned"
    record = AttendanceRecord(
        userId=user_id,
        date=today,
        status=status or status_for_now(),
        confidence=confidence,
        source=source,
        cameraId=camera_id,
        department=department,
        sessionId=session_id,
        livenessPass=liveness_pass,
    )
    session.add(record)
    await session.commit()
    await session.refresh(record, ["user"])
    return record, True


async def attendance_counts(session: AsyncSession) -> dict[str, int]:
    today = date.today()
    total_users = await session.scalar(select(func.count(User.id)).where(User.isActive.is_(True))) or 0
    present_today = (
        await session.scalar(select(func.count(AttendanceRecord.id)).where(AttendanceRecord.date == today))
    ) or 0
    late_today = (
        await session.scalar(
            select(func.count(AttendanceRecord.id)).where(
                AttendanceRecord.date == today,
                AttendanceRecord.status == AttendanceStatus.LATE,
            )
        )
    ) or 0
    return {
        "total_users": int(total_users),
        "today_attendance": int(present_today),
        "late_arrivals": int(late_today),
        "absent_users": max(int(total_users) - int(present_today), 0),
    }
