import enum
import uuid
from datetime import date, datetime
from typing import Any

from sqlalchemy import Boolean, Date, DateTime, Enum, Float, ForeignKey, Integer, JSON, String, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy.sql import func

from app.core.database import Base


def cuid() -> str:
    return f"c{uuid.uuid4().hex}"


class Role(str, enum.Enum):
    ADMIN = "ADMIN"
    USER = "USER"


class AttendanceStatus(str, enum.Enum):
    PRESENT = "PRESENT"
    LATE = "LATE"
    ABSENT = "ABSENT"
    EXCUSED = "EXCUSED"
    MANUAL = "MANUAL"


class CaptureQuality(str, enum.Enum):
    ACCEPTED = "ACCEPTED"
    BLURRY = "BLURRY"
    LOW_LIGHT = "LOW_LIGHT"
    MULTIPLE_FACES = "MULTIPLE_FACES"
    NO_FACE = "NO_FACE"
    SPOOF_RISK = "SPOOF_RISK"


class Department(Base):
    __tablename__ = "Department"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=cuid)
    name: Mapped[str] = mapped_column(String, unique=True, index=True)
    code: Mapped[str] = mapped_column(String, unique=True, index=True)
    createdAt: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updatedAt: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())

    users: Mapped[list["User"]] = relationship(back_populates="department")


class User(Base):
    __tablename__ = "User"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=cuid)
    externalId: Mapped[str] = mapped_column(String, unique=True, index=True)
    name: Mapped[str] = mapped_column(String)
    email: Mapped[str] = mapped_column(String, unique=True, index=True)
    passwordHash: Mapped[str] = mapped_column(String)
    role: Mapped[Role] = mapped_column(Enum(Role), default=Role.USER, index=True)
    avatarUrl: Mapped[str | None] = mapped_column(String, nullable=True)
    phone: Mapped[str | None] = mapped_column(String, nullable=True)
    departmentId: Mapped[str | None] = mapped_column(ForeignKey("Department.id"), nullable=True, index=True)
    title: Mapped[str | None] = mapped_column(String, nullable=True)
    isActive: Mapped[bool] = mapped_column(Boolean, default=True)
    createdAt: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updatedAt: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())

    department: Mapped[Department | None] = relationship(back_populates="users")
    faceEmbeddings: Mapped[list["FaceEmbedding"]] = relationship(back_populates="user", cascade="all, delete-orphan")
    faceSamples: Mapped[list["FaceSample"]] = relationship(back_populates="user", cascade="all, delete-orphan")
    attendance: Mapped[list["AttendanceRecord"]] = relationship(back_populates="user", cascade="all, delete-orphan")
    qrTokens: Mapped[list["QrBackupToken"]] = relationship(back_populates="user", cascade="all, delete-orphan")
    auditLogs: Mapped[list["AuditLog"]] = relationship(back_populates="actor")


class FaceEmbedding(Base):
    __tablename__ = "FaceEmbedding"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=cuid)
    userId: Mapped[str] = mapped_column(ForeignKey("User.id", ondelete="CASCADE"), index=True)
    vector: Mapped[list[float]] = mapped_column(JSON)
    quality: Mapped[float] = mapped_column(Float)
    source: Mapped[str] = mapped_column(String, default="webcam")
    createdAt: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    user: Mapped[User] = relationship(back_populates="faceEmbeddings")


class FaceSample(Base):
    __tablename__ = "FaceSample"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=cuid)
    userId: Mapped[str] = mapped_column(ForeignKey("User.id", ondelete="CASCADE"), index=True)
    imageUrl: Mapped[str | None] = mapped_column(String, nullable=True)
    quality: Mapped[CaptureQuality] = mapped_column(Enum(CaptureQuality), default=CaptureQuality.ACCEPTED)
    sharpness: Mapped[float] = mapped_column(Float)
    brightness: Mapped[float] = mapped_column(Float)
    faceCount: Mapped[int] = mapped_column(Integer)
    livenessScore: Mapped[float | None] = mapped_column(Float, nullable=True)
    createdAt: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    user: Mapped[User] = relationship(back_populates="faceSamples")


class Camera(Base):
    __tablename__ = "Camera"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=cuid)
    name: Mapped[str] = mapped_column(String)
    location: Mapped[str] = mapped_column(String)
    streamUrl: Mapped[str | None] = mapped_column(String, nullable=True)
    isActive: Mapped[bool] = mapped_column(Boolean, default=True)
    createdAt: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updatedAt: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now())

    records: Mapped[list["AttendanceRecord"]] = relationship(back_populates="camera")


class AttendanceRecord(Base):
    __tablename__ = "AttendanceRecord"
    __table_args__ = (UniqueConstraint("userId", "date", name="uq_attendance_user_date"),)

    id: Mapped[str] = mapped_column(String, primary_key=True, default=cuid)
    userId: Mapped[str] = mapped_column(ForeignKey("User.id", ondelete="CASCADE"), index=True)
    date: Mapped[date] = mapped_column(Date, index=True)
    markedAt: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    status: Mapped[AttendanceStatus] = mapped_column(Enum(AttendanceStatus), default=AttendanceStatus.PRESENT, index=True)
    confidence: Mapped[float] = mapped_column(Float)
    source: Mapped[str] = mapped_column(String, default="face")
    cameraId: Mapped[str | None] = mapped_column(ForeignKey("Camera.id"), nullable=True)
    department: Mapped[str] = mapped_column(String, index=True)
    sessionId: Mapped[str | None] = mapped_column(String, nullable=True)
    livenessPass: Mapped[bool] = mapped_column(Boolean, default=False)
    createdAt: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    user: Mapped[User] = relationship(back_populates="attendance")
    camera: Mapped[Camera | None] = relationship(back_populates="records")


class QrBackupToken(Base):
    __tablename__ = "QrBackupToken"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=cuid)
    userId: Mapped[str] = mapped_column(ForeignKey("User.id", ondelete="CASCADE"), index=True)
    tokenHash: Mapped[str] = mapped_column(String, unique=True)
    expiresAt: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    usedAt: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    createdAt: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    user: Mapped[User] = relationship(back_populates="qrTokens")


class ReportExport(Base):
    __tablename__ = "ReportExport"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=cuid)
    type: Mapped[str] = mapped_column(String)
    format: Mapped[str] = mapped_column(String)
    rangeStart: Mapped[date] = mapped_column(Date)
    rangeEnd: Mapped[date] = mapped_column(Date)
    fileUrl: Mapped[str | None] = mapped_column(String, nullable=True)
    requestedBy: Mapped[str] = mapped_column(String)
    createdAt: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class AuditLog(Base):
    __tablename__ = "AuditLog"

    id: Mapped[str] = mapped_column(String, primary_key=True, default=cuid)
    actorId: Mapped[str | None] = mapped_column(ForeignKey("User.id"), nullable=True, index=True)
    action: Mapped[str] = mapped_column(String, index=True)
    metadata: Mapped[dict[str, Any] | None] = mapped_column(JSON, nullable=True)
    ipAddress: Mapped[str | None] = mapped_column(String, nullable=True)
    createdAt: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())

    actor: Mapped[User | None] = relationship(back_populates="auditLogs")
