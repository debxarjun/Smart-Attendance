from __future__ import annotations

from dataclasses import dataclass, field
from time import time
from typing import Any

try:
    import cv2
    import mediapipe as mp
    import numpy as np
    mp_face_mesh = getattr(getattr(mp, "solutions", None), "face_mesh", None)
except Exception:  # pragma: no cover - optional native dependency guard
    cv2 = None
    mp_face_mesh = None
    np = None

from app.core.config import get_settings


settings = get_settings()


@dataclass
class LivenessState:
    blink_count: int = 0
    eye_closed: bool = False
    last_seen: float = field(default_factory=time)


@dataclass
class LivenessResult:
    passed: bool
    blink_count: int
    eye_aspect_ratio: float | None
    score: float
    message: str


class LivenessTracker:
    def __init__(self) -> None:
        self.sessions: dict[str, LivenessState] = {}
        self.face_mesh = (
            mp_face_mesh.FaceMesh(refine_landmarks=True, max_num_faces=1) if mp_face_mesh is not None else None
        )

    def update(self, session_id: str, frame: Any) -> LivenessResult:
        state = self.sessions.setdefault(session_id, LivenessState())
        state.last_seen = time()

        ear = self._eye_aspect_ratio(frame)
        if ear is None:
            return LivenessResult(
                passed=False,
                blink_count=state.blink_count,
                eye_aspect_ratio=None,
                score=0.0,
                message="Liveness unavailable; keep face centered and blink once.",
            )

        eyes_closed = ear < settings.liveness_ear_threshold
        if eyes_closed and not state.eye_closed:
            state.eye_closed = True
        elif not eyes_closed and state.eye_closed:
            state.blink_count += 1
            state.eye_closed = False

        passed = state.blink_count >= settings.liveness_required_blinks
        score = min(1.0, state.blink_count / max(settings.liveness_required_blinks, 1))
        return LivenessResult(
            passed=passed,
            blink_count=state.blink_count,
            eye_aspect_ratio=round(ear, 4),
            score=round(score, 4),
            message="Liveness verified." if passed else "Blink once to verify liveness.",
        )

    def _eye_aspect_ratio(self, frame: Any) -> float | None:
        if self.face_mesh is None or cv2 is None or np is None:
            return None

        rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
        result = self.face_mesh.process(rgb)
        if not result.multi_face_landmarks:
            return None

        landmarks = result.multi_face_landmarks[0].landmark
        height, width = frame.shape[:2]

        def point(index: int) -> Any:
            landmark = landmarks[index]
            return np.array([landmark.x * width, landmark.y * height])

        left = self._ear(point(33), point(160), point(158), point(133), point(153), point(144))
        right = self._ear(point(362), point(385), point(387), point(263), point(373), point(380))
        return float((left + right) / 2.0)

    @staticmethod
    def _ear(p1: Any, p2: Any, p3: Any, p4: Any, p5: Any, p6: Any) -> float:
        vertical_1 = np.linalg.norm(p2 - p6)
        vertical_2 = np.linalg.norm(p3 - p5)
        horizontal = np.linalg.norm(p1 - p4)
        return float((vertical_1 + vertical_2) / (2.0 * horizontal))


liveness_tracker = LivenessTracker()
