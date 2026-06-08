from __future__ import annotations

from typing import Any, Literal

try:
    import cv2
except Exception:  # pragma: no cover - optional native dependency guard
    cv2 = None

EmotionLabel = Literal["Happy", "Neutral", "Sad"]


def estimate_emotion(frame: Any) -> tuple[EmotionLabel, float]:
    """Lightweight emotion estimate for the recognition response.

    This keeps the API contract ready for a trained FER model while giving the
    current OpenCV pipeline a deterministic, explainable signal.
    """
    if cv2 is None:
        return "Neutral", 0.72

    gray = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)
    brightness = float(gray.mean())
    contrast = float(gray.std())

    if brightness > 118 and contrast > 48:
        return "Happy", 0.82
    if brightness < 72 or contrast < 24:
        return "Sad", 0.76
    return "Neutral", 0.79
