from __future__ import annotations

from dataclasses import dataclass
from typing import Any

try:
    import cv2
    import numpy as np
except Exception:  # pragma: no cover - optional native dependency guard
    cv2 = None
    np = None

try:
    import face_recognition
except Exception:  # pragma: no cover - dlib is often unavailable on dev laptops
    face_recognition = None

from app.core.config import get_settings
from app.models.entities import CaptureQuality


settings = get_settings()


@dataclass
class QualityResult:
    quality: CaptureQuality
    sharpness: float
    brightness: float
    face_count: int
    accepted: bool
    reason: str


@dataclass
class EmbeddingResult:
    embedding: list[float] | None
    quality: QualityResult
    engine: str


class FaceEngine:
    required_samples = 3

    def __init__(self) -> None:
        self.engine = "face_recognition" if face_recognition is not None else "opencv-fallback"

    def _decode(self, image_bytes: bytes) -> Any:
        if cv2 is None or np is None:
            raise RuntimeError("OpenCV and NumPy are required for image decoding")
        frame = cv2.imdecode(np.frombuffer(image_bytes, dtype=np.uint8), cv2.IMREAD_COLOR)
        if frame is None:
            raise ValueError("Could not decode image")
        return frame

    def _face_locations(self, frame: Any) -> list[Any]:
        if cv2 is None:
            return []
        rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
        if face_recognition is not None:
            return face_recognition.face_locations(rgb, model="hog")

        gray = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)
        cascade = cv2.CascadeClassifier(cv2.data.haarcascades + "haarcascade_frontalface_default.xml")
        boxes = cascade.detectMultiScale(gray, scaleFactor=1.1, minNeighbors=5)
        return [(y, x + w, y + h, x) for (x, y, w, h) in boxes]

    def assess_quality(self, image_bytes: bytes) -> tuple[QualityResult, Any, list[Any]]:
        frame = self._decode(image_bytes)
        gray = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)
        sharpness = float(cv2.Laplacian(gray, cv2.CV_64F).var())
        brightness = float(gray.mean())
        locations = self._face_locations(frame)
        face_count = len(locations)

        if face_count == 0:
            quality = CaptureQuality.NO_FACE
            reason = "No face detected in the frame."
        elif face_count > 1:
            quality = CaptureQuality.MULTIPLE_FACES
            reason = "Multiple faces detected; capture one person at a time."
        elif sharpness < 80:
            quality = CaptureQuality.BLURRY
            reason = "Image is too soft; hold still and improve focus."
        elif brightness < 45:
            quality = CaptureQuality.LOW_LIGHT
            reason = "Lighting is too low for reliable recognition."
        else:
            quality = CaptureQuality.ACCEPTED
            reason = "Sample accepted."

        result = QualityResult(
            quality=quality,
            sharpness=round(sharpness, 2),
            brightness=round(brightness, 2),
            face_count=face_count,
            accepted=quality == CaptureQuality.ACCEPTED,
            reason=reason,
        )
        return result, frame, locations

    def extract_embedding(self, image_bytes: bytes) -> EmbeddingResult:
        quality, frame, locations = self.assess_quality(image_bytes)
        if not quality.accepted:
            return EmbeddingResult(embedding=None, quality=quality, engine=self.engine)

        if face_recognition is None:
            unavailable = QualityResult(
                quality=quality.quality,
                sharpness=quality.sharpness,
                brightness=quality.brightness,
                face_count=quality.face_count,
                accepted=False,
                reason="The face-matching model is unavailable on this server. Recognition needs the face-recognition model; image-hash matching is not reliable.",
            )
            return EmbeddingResult(embedding=None, quality=unavailable, engine=self.engine)

        rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
        encodings = face_recognition.face_encodings(rgb, known_face_locations=locations)
        if encodings:
            return EmbeddingResult(
                embedding=[float(value) for value in encodings[0]],
                quality=quality,
                engine=self.engine,
            )
        return EmbeddingResult(
            embedding=None,
            quality=QualityResult(
                quality=quality.quality,
                sharpness=quality.sharpness,
                brightness=quality.brightness,
                face_count=quality.face_count,
                accepted=False,
                reason="The face was detected but could not be encoded. Move closer, face the camera, and try again.",
            ),
            engine=self.engine,
        )

    def match(self, candidate: list[float], stored: list[tuple[str, list[float]]]) -> tuple[str | None, float, float | None]:
        if np is None or not stored:
            return None, 0.0, None

        candidate_vector = np.array(candidate)
        best_user_id: str | None = None
        best_distance: float | None = None

        for user_id, vector in stored:
            reference = np.array(vector)
            if reference.shape != candidate_vector.shape:
                continue
            distance = float(np.linalg.norm(candidate_vector - reference))
            if best_distance is None or distance < best_distance:
                best_user_id = user_id
                best_distance = distance

        if best_distance is None:
            return None, 0.0, None

        # This is a normalized match score, not a probability. The distance
        # threshold is the single acceptance gate; a second confidence gate
        # used to silently reject ordinary matches at about 0.21 distance.
        confidence = max(0.0, min(1.0, 1.0 - (best_distance / max(settings.face_distance_threshold, 0.01))))
        if best_distance > settings.face_distance_threshold:
            return None, round(confidence, 4), round(best_distance, 4)
        return best_user_id, round(confidence, 4), round(best_distance, 4)


face_engine = FaceEngine()

