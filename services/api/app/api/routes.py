from datetime import date, timedelta
from typing import Annotated

from fastapi import APIRouter, Depends, File, HTTPException, Query, Response, UploadFile, status
from sqlalchemy import desc, func, or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.api.dependencies import get_current_user, require_admin
from app.core.database import get_session
from app.core.security import create_access_token, hash_password, verify_password
from app.models.entities import (
    AttendanceRecord,
    AttendanceStatus,
    CaptureQuality,
    Department,
    FaceEmbedding,
    FaceSample,
    Role,
    User,
)
from app.schemas.contracts import (
    AttendanceRead,
    DashboardSummary,
    FaceQualityRead,
    FaceSampleResponse,
    FaceEnrollmentProgress,
    LoginRequest,
    ManualAttendanceRequest,
    RecognitionDetection,
    RecognitionResponse,
    SignupRequest,
    TokenResponse,
    TrendPoint,
    UserCreate,
    UserRead,
)
from app.services.attendance import attendance_counts, mark_attendance_once
from app.services.reports import build_csv, build_pdf, build_xlsx
from app.vision.face_engine import face_engine
from app.vision.liveness import liveness_tracker

router = APIRouter()


def department_code(name: str) -> str:
    return "".join(part[0] for part in name.split() if part).upper()[:8] or name[:4].upper()


async def get_or_create_department(session: AsyncSession, name: str) -> Department:
    code = department_code(name)
    result = await session.execute(select(Department).where(or_(Department.name == name, Department.code == code)))
    department = result.scalar_one_or_none()
    if department:
        return department
    department = Department(name=name, code=code)
    session.add(department)
    await session.flush()
    return department


@router.get("/health", tags=["system"])
async def health() -> dict[str, str]:
    return {"status": "ok", "service": "smart-attendance-api"}


@router.post("/auth/signup", response_model=TokenResponse, tags=["auth"])
async def signup(payload: SignupRequest, session: Annotated[AsyncSession, Depends(get_session)]) -> TokenResponse:
    department = await get_or_create_department(session, payload.department or "Operations")
    user = User(
        externalId=payload.external_id,
        name=payload.name,
        email=payload.email.lower(),
        passwordHash=hash_password(payload.password),
        role=Role.USER,
        departmentId=department.id,
        isActive=True,
    )
    session.add(user)
    try:
        await session.commit()
    except IntegrityError as exc:
        await session.rollback()
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Email or ID already exists") from exc
    await session.refresh(user, ["department"])
    token = create_access_token(user.id, {"role": user.role.value})
    return TokenResponse(access_token=token, user=UserRead.model_validate(user))


@router.post("/auth/login", response_model=TokenResponse, tags=["auth"])
async def login(payload: LoginRequest, session: Annotated[AsyncSession, Depends(get_session)]) -> TokenResponse:
    result = await session.execute(
        select(User).options(selectinload(User.department)).where(User.email == payload.email.lower())
    )
    user = result.scalar_one_or_none()
    if user is None or not verify_password(payload.password, user.passwordHash):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid email or password")
    if not user.isActive:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Account is inactive")
    token = create_access_token(user.id, {"role": user.role.value})
    return TokenResponse(access_token=token, user=UserRead.model_validate(user))


@router.get("/users/me", response_model=UserRead, tags=["users"])
async def me(current_user: Annotated[User, Depends(get_current_user)]) -> UserRead:
    return UserRead.model_validate(current_user)


@router.get("/users", response_model=list[UserRead], tags=["users"])
async def list_users(
    _: Annotated[User, Depends(require_admin)],
    session: Annotated[AsyncSession, Depends(get_session)],
    search: str | None = None,
    department: str | None = None,
    role: Role | None = None,
) -> list[UserRead]:
    stmt = select(User).options(selectinload(User.department)).order_by(User.name.asc())
    if search:
        term = f"%{search}%"
        stmt = stmt.where(or_(User.name.ilike(term), User.email.ilike(term), User.externalId.ilike(term)))
    if role:
        stmt = stmt.where(User.role == role)
    if department:
        stmt = stmt.join(Department).where(Department.name == department)
    result = await session.execute(stmt)
    return [UserRead.model_validate(user) for user in result.scalars().all()]


@router.post("/users", response_model=UserRead, tags=["users"])
async def create_user(
    payload: UserCreate,
    _: Annotated[User, Depends(require_admin)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> UserRead:
    department = await get_or_create_department(session, payload.department)
    user = User(
        externalId=payload.external_id,
        name=payload.name,
        email=payload.email.lower(),
        passwordHash=hash_password(payload.password),
        role=payload.role,
        departmentId=department.id,
        title=payload.title,
        phone=payload.phone,
    )
    session.add(user)
    try:
        await session.commit()
    except IntegrityError as exc:
        await session.rollback()
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Email or ID already exists") from exc
    await session.refresh(user, ["department"])
    return UserRead.model_validate(user)


@router.post("/faces/samples", response_model=FaceSampleResponse, tags=["faces"])
async def capture_face_sample(
    current_user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
    user_id: str,
    image: UploadFile = File(...),
) -> FaceSampleResponse:
    if current_user.role != Role.ADMIN and current_user.id != user_id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="You can only enroll your own face")

    user = await session.get(User, user_id)
    if user is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")

    image_bytes = await image.read()
    result = face_engine.extract_embedding(image_bytes)
    quality = result.quality
    if not quality.accepted or result.embedding is None:
        progress = await session.scalar(
            select(func.count(FaceSample.id)).where(
                FaceSample.userId == user_id,
                FaceSample.quality == CaptureQuality.ACCEPTED,
            )
        )
        return FaceSampleResponse(
            sample_id="",
            user_id=user_id,
            progress=int(progress or 0),
            ready=False,
            quality=FaceQualityRead(
                quality=quality.quality,
                sharpness=quality.sharpness,
                brightness=quality.brightness,
                face_count=quality.face_count,
                accepted=False,
                reason=quality.reason,
            ),
        )

    sample = FaceSample(
        userId=user_id,
        quality=quality.quality,
        sharpness=quality.sharpness,
        brightness=quality.brightness,
        faceCount=quality.face_count,
        livenessScore=None,
    )
    embedding = FaceEmbedding(userId=user_id, vector=result.embedding, quality=quality.sharpness, source="webcam")
    session.add_all([sample, embedding])
    await session.commit()

    progress = await session.scalar(
        select(func.count(FaceSample.id)).where(
            FaceSample.userId == user_id,
            FaceSample.quality == CaptureQuality.ACCEPTED,
        )
    )
    progress_value = int(progress or 0)
    return FaceSampleResponse(
        sample_id=sample.id,
        user_id=user_id,
        progress=progress_value,
        ready=progress_value >= face_engine.required_samples,
        quality=FaceQualityRead(
            quality=quality.quality,
            sharpness=quality.sharpness,
            brightness=quality.brightness,
            face_count=quality.face_count,
            accepted=True,
            reason=quality.reason,
        ),
    )


@router.get("/faces/progress", response_model=FaceEnrollmentProgress, tags=["faces"])
async def face_enrollment_progress(
    current_user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
    user_id: str | None = None,
) -> FaceEnrollmentProgress:
    target_id = user_id or current_user.id
    if current_user.role != Role.ADMIN and target_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="You can only view your own enrollment progress")

    if await session.get(User, target_id) is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")

    progress = await session.scalar(
        select(func.count(FaceSample.id)).where(
            FaceSample.userId == target_id,
            FaceSample.quality == CaptureQuality.ACCEPTED,
        )
    )
    sample_count = int(progress or 0)
    required = face_engine.required_samples
    return FaceEnrollmentProgress(
        user_id=target_id,
        progress=sample_count,
        required=required,
        ready=sample_count >= required,
    )


@router.post("/recognition/identify", response_model=RecognitionResponse, tags=["recognition"])
async def identify_face(
    current_user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
    session_id: str = Query(...),
    camera_id: str | None = None,
    image: UploadFile = File(...),
) -> RecognitionResponse:
    image_bytes = await image.read()
    embedding_result = face_engine.extract_embedding(image_bytes)
    if not embedding_result.quality.accepted or embedding_result.embedding is None:
        return RecognitionResponse(
            session_id=session_id,
            engine=embedding_result.engine,
            detections=[
                RecognitionDetection(
                    confidence=0,
                    liveness_pass=False,
                    blink_count=0,
                    marked=False,
                    duplicate=False,
                    message=embedding_result.quality.reason,
                )
            ],
        )

    embedding_rows = await session.execute(select(FaceEmbedding.userId, FaceEmbedding.vector))
    stored = [(row.userId, row.vector) for row in embedding_rows.all()]
    matched_user_id, confidence, distance = face_engine.match(embedding_result.embedding, stored)
    if matched_user_id is None:
        return RecognitionResponse(
            session_id=session_id,
            engine=embedding_result.engine,
            detections=[
                RecognitionDetection(
                    confidence=confidence,
                    distance=distance,
                    liveness_pass=False,
                    blink_count=0,
                    marked=False,
                    duplicate=False,
                    message="No registered face was close enough to this frame. Check that three clear samples are registered, then improve lighting and face the camera directly.",
                )
            ],
        )

    frame = face_engine._decode(image_bytes)
    liveness = liveness_tracker.update(session_id, frame, subject_user_id=matched_user_id)
    user_result = await session.execute(
        select(User).options(selectinload(User.department)).where(User.id == matched_user_id)
    )
    matched_user = user_result.scalar_one()
    department_name = matched_user.department.name if matched_user.department else "Unassigned"

    if not liveness.passed:
        return RecognitionResponse(
            session_id=session_id,
            engine=embedding_result.engine,
            detections=[
                RecognitionDetection(
                    user_id=matched_user.id,
                    name=matched_user.name,
                    external_id=matched_user.externalId,
                    department=department_name,
                    confidence=confidence,
                    distance=distance,
                    emotion=liveness.expression,
                    emotion_confidence=liveness.expression_confidence,
                    liveness_pass=False,
                    blink_count=liveness.blink_count,
                    marked=False,
                    duplicate=False,
                    message=liveness.message,
                )
            ],
        )

    record, created = await mark_attendance_once(
        session,
        user_id=matched_user.id,
        confidence=confidence,
        source="face",
        camera_id=camera_id,
        session_id=session_id,
        liveness_pass=True,
    )
    return RecognitionResponse(
        session_id=session_id,
        engine=embedding_result.engine,
        detections=[
            RecognitionDetection(
                user_id=matched_user.id,
                name=matched_user.name,
                external_id=matched_user.externalId,
                department=department_name,
                confidence=confidence,
                distance=distance,
                emotion=liveness.expression,
                emotion_confidence=liveness.expression_confidence,
                liveness_pass=True,
                blink_count=liveness.blink_count,
                marked=created,
                duplicate=not created,
                message=(
                    f"Attendance marked at {record.markedAt.strftime('%H:%M:%S')}."
                    if created
                    else "Attendance already marked for today."
                ),
            )
        ],
    )


@router.post("/attendance/mark", response_model=AttendanceRead, tags=["attendance"])
async def manual_attendance(
    payload: ManualAttendanceRequest,
    _: Annotated[User, Depends(require_admin)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> AttendanceRead:
    record, _ = await mark_attendance_once(
        session,
        user_id=payload.user_id,
        confidence=payload.confidence,
        source=payload.source,
        liveness_pass=False,
        status=payload.status,
    )
    result = await session.execute(
        select(AttendanceRecord)
        .options(selectinload(AttendanceRecord.user).selectinload(User.department))
        .where(AttendanceRecord.id == record.id)
    )
    return AttendanceRead.model_validate(result.scalar_one())


@router.get("/attendance", response_model=list[AttendanceRead], tags=["attendance"])
async def list_attendance(
    current_user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
    search: str | None = None,
    department: str | None = None,
    status_filter: AttendanceStatus | None = Query(default=None, alias="status"),
    start: date | None = None,
    end: date | None = None,
    limit: int = Query(default=100, le=500),
) -> list[AttendanceRead]:
    stmt = (
        select(AttendanceRecord)
        .options(selectinload(AttendanceRecord.user).selectinload(User.department))
        .join(User)
        .order_by(desc(AttendanceRecord.markedAt))
        .limit(limit)
    )
    if current_user.role != Role.ADMIN:
        stmt = stmt.where(AttendanceRecord.userId == current_user.id)
    if search:
        term = f"%{search}%"
        stmt = stmt.where(or_(User.name.ilike(term), User.externalId.ilike(term), User.email.ilike(term)))
    if department:
        stmt = stmt.where(AttendanceRecord.department == department)
    if status_filter:
        stmt = stmt.where(AttendanceRecord.status == status_filter)
    if start:
        stmt = stmt.where(AttendanceRecord.date >= start)
    if end:
        stmt = stmt.where(AttendanceRecord.date <= end)

    result = await session.execute(stmt)
    return [AttendanceRead.model_validate(record) for record in result.scalars().unique().all()]


@router.get("/dashboard/summary", response_model=DashboardSummary, tags=["analytics"])
async def dashboard_summary(
    _: Annotated[User, Depends(require_admin)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> DashboardSummary:
    today = date.today()
    counts = await attendance_counts(session)
    percentage = (
        round((counts["today_attendance"] / counts["total_users"]) * 100, 1) if counts["total_users"] else 0.0
    )

    department_rows = await session.execute(
        select(Department.name, func.count(User.id)).join(User, isouter=True).group_by(Department.name)
    )
    departments = []
    for name, total in department_rows.all():
        present = (
            await session.scalar(
                select(func.count(AttendanceRecord.id)).where(
                    AttendanceRecord.department == name,
                    AttendanceRecord.date == today,
                )
            )
        ) or 0
        departments.append({"name": name, "total": int(total), "present": int(present)})

    activity_result = await session.execute(
        select(AttendanceRecord)
        .options(selectinload(AttendanceRecord.user))
        .order_by(desc(AttendanceRecord.markedAt))
        .limit(8)
    )
    activity = [
        {
            "id": record.id,
            "name": record.user.name if record.user else "Unknown",
            "externalId": record.user.externalId if record.user else "",
            "status": record.status.value,
            "time": record.markedAt.isoformat(),
            "confidence": record.confidence,
        }
        for record in activity_result.scalars().unique().all()
    ]
    return DashboardSummary(
        total_users=counts["total_users"],
        today_attendance=counts["today_attendance"],
        attendance_percentage=percentage,
        late_arrivals=counts["late_arrivals"],
        absent_users=counts["absent_users"],
        departments=departments,
        recent_activity=activity,
    )


@router.get("/analytics/trends", response_model=list[TrendPoint], tags=["analytics"])
async def attendance_trends(
    current_user: Annotated[User, Depends(get_current_user)],
    session: Annotated[AsyncSession, Depends(get_session)],
    days: int = Query(default=14, ge=7, le=90),
) -> list[TrendPoint]:
    start = date.today() - timedelta(days=days - 1)
    stmt = select(AttendanceRecord).where(AttendanceRecord.date >= start)
    if current_user.role != Role.ADMIN:
        stmt = stmt.where(AttendanceRecord.userId == current_user.id)
    result = await session.execute(stmt)
    grouped: dict[date, dict[str, int]] = {}
    for record in result.scalars().all():
        bucket = grouped.setdefault(record.date, {"present": 0, "late": 0, "absent": 0})
        key = "late" if record.status == AttendanceStatus.LATE else "present"
        bucket[key] += 1

    points: list[TrendPoint] = []
    for offset in range(days):
        current = start + timedelta(days=offset)
        values = grouped.get(current, {"present": 0, "late": 0, "absent": 0})
        points.append(TrendPoint(label=current.strftime("%b %d"), **values))
    return points


@router.get("/reports/export", tags=["reports"])
async def export_report(
    _: Annotated[User, Depends(require_admin)],
    session: Annotated[AsyncSession, Depends(get_session)],
    format: str = Query(default="csv", pattern="^(csv|xlsx|pdf)$"),
    start: date = Query(...),
    end: date = Query(...),
    department: str | None = None,
) -> Response:
    stmt = (
        select(AttendanceRecord)
        .options(selectinload(AttendanceRecord.user))
        .where(AttendanceRecord.date >= start, AttendanceRecord.date <= end)
        .order_by(AttendanceRecord.date.asc(), AttendanceRecord.markedAt.asc())
    )
    if department:
        stmt = stmt.where(AttendanceRecord.department == department)
    result = await session.execute(stmt)
    records = result.scalars().unique().all()

    if format == "xlsx":
        content = build_xlsx(records)
        media_type = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        extension = "xlsx"
    elif format == "pdf":
        content = build_pdf(records, start, end)
        media_type = "application/pdf"
        extension = "pdf"
    else:
        content = build_csv(records)
        media_type = "text/csv"
        extension = "csv"

    headers = {"Content-Disposition": f'attachment; filename="attendance-{start}-{end}.{extension}"'}
    return Response(content=content, media_type=media_type, headers=headers)


