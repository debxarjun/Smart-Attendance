from __future__ import annotations

from math import isfinite
from typing import Any, Literal

EmotionLabel = Literal["Happy", "Neutral", "Sad", "Unclear"]


def estimate_expression(landmarks: Any) -> tuple[EmotionLabel, float]:
    """Return a conservative mouth-shape cue from MediaPipe face landmarks.

    This is a visible-expression estimate, not a reliable inference of someone's
    internal emotional state. A neutral or unclear result is preferred to a
    confident guess when the mouth geometry is ambiguous.
    """
    try:
        left = landmarks[61]
        right = landmarks[291]
        upper = landmarks[13]
        lower = landmarks[14]
        mouth_width = abs(float(right.x) - float(left.x))
        if mouth_width < 0.035:
            return "Unclear", 0.0

        corner_y = (float(left.y) + float(right.y)) / 2
        lip_center_y = (float(upper.y) + float(lower.y)) / 2
        curve = (lip_center_y - corner_y) / mouth_width
        if not isfinite(curve):
            return "Unclear", 0.0

        if curve >= 0.055:
            return "Happy", round(min(0.86, 0.56 + (curve - 0.055) * 1.5), 2)
        if curve <= -0.055:
            return "Sad", round(min(0.86, 0.56 + (-curve - 0.055) * 1.5), 2)
        return "Neutral", round(max(0.45, 0.7 - abs(curve) * 2.5), 2)
    except (AttributeError, IndexError, TypeError, ValueError):
        return "Unclear", 0.0

