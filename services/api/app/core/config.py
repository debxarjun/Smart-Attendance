from functools import lru_cache
from typing import Literal

from pydantic import Field, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    app_name: str = "Smart Attendance API"
    environment: Literal["development", "test", "production"] = "development"
    database_url: str = Field(
        default="postgresql+asyncpg://attendance:attendance@localhost:5432/attendance",
        validation_alias="DATABASE_URL",
    )
    jwt_secret: str = Field(default="replace-with-a-long-random-secret", validation_alias="JWT_SECRET")
    jwt_algorithm: str = "HS256"
    access_token_minutes: int = 60 * 12
    cors_origins: str = "http://localhost:3000,http://127.0.0.1:3000"
    face_confidence_threshold: float = Field(default=0.78, validation_alias="FACE_CONFIDENCE_THRESHOLD")
    face_distance_threshold: float = Field(default=0.48, validation_alias="FACE_DISTANCE_THRESHOLD")
    liveness_ear_threshold: float = Field(default=0.22, validation_alias="LIVENESS_EAR_THRESHOLD")
    liveness_required_blinks: int = Field(default=1, validation_alias="LIVENESS_REQUIRED_BLINKS")
    attendance_late_after: str = Field(default="09:15", validation_alias="ATTENDANCE_LATE_AFTER")

    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    @model_validator(mode="after")
    def require_production_jwt_secret(self) -> "Settings":
        if self.environment == "production" and self.jwt_secret == "replace-with-a-long-random-secret":
            raise ValueError("Set a unique JWT_SECRET before running the API in production.")
        return self

    @property
    def sqlalchemy_database_url(self) -> str:
        if self.database_url.startswith("postgresql://"):
            return self.database_url.replace("postgresql://", "postgresql+asyncpg://", 1)
        return self.database_url

    @property
    def cors_origin_list(self) -> list[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
