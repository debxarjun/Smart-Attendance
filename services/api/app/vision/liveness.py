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
from app.vision.emotion import EmotionLabel, estimate_expression


settings = get_settings()


@dataclass
class LivenessState:
    blink_count: int = 0
    eye_closed: bool = False
    eye_closed_since: float | None = None
    open_eye_baseline: float | None = None
    subject_user_id: str | None = None
    last_seen: float = field(default_factory=time)


@dataclass
class LivenessResult:
    passed: bool
    blink_count: int
    eye_aspect_ratio: float | None
    score: float
    message: str
    expression: EmotionLabel = "Unclear"
    expression_confidence: float = 0.0


class LivenessTracker:
    def __init__(self) -> None:
        self.sessions: dict[str, LivenessState] = {}
        self.face_mesh = (
            mp_face_mesh.FaceMesh(refine_landmarks=True, max_num_faces=1) if mp_face_mesh is not None else None
        )

    def update(self, session_id: str, frame: Any, subject_user_id: str | None = None) -> LivenessResult:
        now = time()
        for old_session_id, old_state in list(self.sessions.items()):
            if now - old_state.last_seen > 300:
                del self.sessions[old_session_id]

        state = self.sessions.setdefault(session_id, LivenessState())
        if now - state.last_seen > 5:
            state.blink_count = 0
            state.eye_closed = False
            state.eye_closed_since = None
            state.open_eye_baseline = None
            state.subject_user_id = None
        state.last_seen = now
        if subject_user_id is not None:
            if state.subject_user_id is not None and state.subject_user_id != subject_user_id:
                state.blink_count = 0
                state.eye_closed = False
                state.eye_closed_since = None
                state.open_eye_baseline = None
            state.subject_user_id = subject_user_id

        landmarks = self._face_landmarks(frame)
        if landmarks is None:
            state.blink_count = 0
            state.eye_closed = False
            state.eye_closed_since = None
            state.open_eye_baseline = None
            return LivenessResult(
                passed=False,
                blink_count=state.blink_count,
                eye_aspect_ratio=None,
                score=0.0,
                message="Face landmarks unavailable. Keep one face centered, then blink once.",
            )

        ear = self._eye_aspect_ratio(landmarks, frame.shape[1], frame.shape[0])
        expression, expression_confidence = estimate_expression(landmarks)

        baseline = state.open_eye_baseline
        if baseline is None:
            baseline = max(ear, settings.liveness_ear_threshold)
        threshold = max(0.14, min(settings.liveness_ear_threshold, baseline * 0.74))
        eyes_closed = ear < threshold

        if eyes_closed and not state.eye_closed:
            state.eye_closed = True
            state.eye_closed_since = now
        elif not eyes_closed:
            if state.eye_closed:
                duration = now - (state.eye_closed_since or now)
                if 0.04 <= duration <= 1.5:
                    state.blink_count += 1
                state.eye_closed = False
                state.eye_closed_since = None
            state.open_eye_baseline = ear if state.open_eye_baseline is None else (
                state.open_eye_baseline * 0.85 + ear * 0.15
            )

        passed = state.blink_count >= settings.liveness_required_blinks
        score = min(1.0, state.blink_count / max(settings.liveness_required_blinks, 1))
        message = (
            f"Liveness verified: blink {state.blink_count}/{settings.liveness_required_blinks}."
            if passed
            else f"Blink once to verify you are live ({state.blink_count}/{settings.liveness_required_blinks})."
        )
        return LivenessResult(
            passed=passed,
            blink_count=state.blink_count,
            eye_aspect_ratio=round(ear, 4),
            score=round(score, 4),
            message=message,
            expression=expression,
            expression_confidence=expression_confidence,
        )

    def _face_landmarks(self, frame: Any) -> Any | None:
        if self.face_mesh is None or cv2 is None or np is None:
            return None
        rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
        try:
            result = self.face_mesh.process(rgb)
        except Exception:  # a malformed frame should not crash the recognition request
            return None
        if not result.multi_face_landmarks:
            return None
        return result.multi_face_landmarks[0].landmark

    def _eye_aspect_ratio(self, landmarks: Any, width: int, height: int) -> float:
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
        return float((vertical_1 + vertical_2) / (2.0 * horizontal)) if horizontal > 0 else 0.0


liveness_tracker = LivenessTracker()

