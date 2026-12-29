from datetime import date, datetime
from typing import Any, Literal

from pydantic import BaseModel, EmailStr, Field

from app.models.entities import AttendanceStatus, CaptureQuality, Role


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: "UserRead"


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class SignupRequest(BaseModel):
    name: str
    email: EmailStr
    password: str = Field(min_length=8)
    external_id: str
    department: str | None = None


class DepartmentRead(BaseModel):
    id: str
    name: str
    code: str

    model_config = {"from_attributes": True}


class UserCreate(BaseModel):
    name: str
    email: EmailStr
    password: str = Field(min_length=8)
    external_id: str
    department: str
    title: str | None = None
    role: Role = Role.USER
    phone: str | None = None


class UserRead(BaseModel):
    id: str
    externalId: str
    name: str
    email: EmailStr
    role: Role
    avatarUrl: str | None = None
    phone: str | None = None
    title: str | None = None
    isActive: bool
    department: DepartmentRead | None = None

    model_config = {"from_attributes": True}


class AttendanceRead(BaseModel):
    id: str
    userId: str
    date: date
    markedAt: datetime
    status: AttendanceStatus
    confidence: float
    source: str
    department: str
    livenessPass: bool
    user: UserRead | None = None

    model_config = {"from_attributes": True}


class ManualAttendanceRequest(BaseModel):
    user_id: str
    confidence: float = 1
    source: Literal["manual", "qr"] = "manual"
    status: AttendanceStatus = AttendanceStatus.MANUAL


class FaceQualityRead(BaseModel):
    quality: CaptureQuality
    sharpness: float
    brightness: float
    face_count: int
    accepted: bool
    reason: str


class FaceSampleResponse(BaseModel):
    sample_id: str
    user_id: str
    progress: int
    required: int = 3
    ready: bool
    quality: FaceQualityRead


class FaceEnrollmentProgress(BaseModel):
    user_id: str
    progress: int
    required: int = 3
    ready: bool


class RecognitionDetection(BaseModel):
    user_id: str | None = None
    name: str | None = None
    external_id: str | None = None
    department: str | None = None
    confidence: float
    distance: float | None = None
    emotion: Literal["Happy", "Neutral", "Sad", "Unclear"] | None = None
    emotion_confidence: float | None = None
    liveness_pass: bool
    blink_count: int
    marked: bool
    duplicate: bool = False
    message: str


class RecognitionResponse(BaseModel):
    session_id: str
    engine: str
    detections: list[RecognitionDetection]


class DashboardSummary(BaseModel):
    total_users: int
    today_attendance: int
    attendance_percentage: float
    late_arrivals: int
    absent_users: int
    departments: list[dict[str, Any]]
    recent_activity: list[dict[str, Any]]


class TrendPoint(BaseModel):
    label: str
    present: int
    late: int
    absent: int


class ExportRequest(BaseModel):
    format: Literal["csv", "xlsx", "pdf"] = "csv"
    start: date
    end: date
    department: str | None = None


