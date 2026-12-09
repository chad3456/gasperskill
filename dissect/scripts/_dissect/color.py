"""Palette, background colour and grade numbers from sampled frames."""
from __future__ import annotations

import cv2
import numpy as np


def _pixels(jpeg: bytes, long_side: int = 96) -> np.ndarray:
    img = cv2.imdecode(np.frombuffer(jpeg, np.uint8), cv2.IMREAD_COLOR)  # BGR
    h, w = img.shape[:2]
    s = long_side / max(h, w)
    return cv2.resize(img, (max(1, int(w * s)), max(1, int(h * s))), interpolation=cv2.INTER_AREA)


def _hex(bgr) -> str:
    b, g, r = (int(round(float(v))) for v in bgr)
    return f"#{r:02X}{g:02X}{b:02X}"


def kmeans_palette(imgs: list[np.ndarray], k: int) -> list[dict]:
    px = np.concatenate([im.reshape(-1, 3) for im in imgs]).astype(np.float32)
    if len(px) < k:
        return []
    lab = cv2.cvtColor(px.reshape(-1, 1, 3).astype(np.uint8), cv2.COLOR_BGR2LAB).reshape(-1, 3).astype(np.float32)
    crit = (cv2.TERM_CRITERIA_EPS | cv2.TERM_CRITERIA_MAX_ITER, 30, 0.5)
    _c, labels, centers = cv2.kmeans(lab, k, None, crit, 3, cv2.KMEANS_PP_CENTERS)
    labels = labels.ravel()
    out = []
    for i in range(k):
        m = labels == i
        if not m.any():
            continue
        bgr = px[m].mean(axis=0)
        L, a, b = centers[i]
        out.append({"hex": _hex(bgr), "share": round(float(m.mean()), 3),
                    "lightness": round(float(L) / 2.55, 1),
                    "chroma": round(float(np.hypot(a - 128, b - 128)), 1)})
    out.sort(key=lambda d: -d["share"])
    return out


def background(img: np.ndarray) -> str:
    h, w = img.shape[:2]
    bw = max(1, min(h, w) // 12)
    border = np.concatenate([img[:bw].reshape(-1, 3), img[-bw:].reshape(-1, 3),
                             img[:, :bw].reshape(-1, 3), img[:, -bw:].reshape(-1, 3)])
    q = (border // 24).astype(np.int32)
    keys = q[:, 0] * 10000 + q[:, 1] * 100 + q[:, 2]
    vals, counts = np.unique(keys, return_counts=True)
    top = vals[np.argmax(counts)]
    return _hex(border[keys == top].mean(axis=0))


def grade(imgs: list[np.ndarray]) -> dict:
    px = np.concatenate([im.reshape(-1, 3) for im in imgs])
    lab = cv2.cvtColor(px.reshape(-1, 1, 3), cv2.COLOR_BGR2LAB).reshape(-1, 3).astype(np.float32)
    hsv = cv2.cvtColor(px.reshape(-1, 1, 3), cv2.COLOR_BGR2HSV).reshape(-1, 3).astype(np.float32)
    L = lab[:, 0] / 2.55
    warm = float((lab[:, 2] - 128).mean())
    return {
        "black_point": round(float(np.percentile(L, 2)), 1),
        "white_point": round(float(np.percentile(L, 98)), 1),
        "median_lightness": round(float(np.median(L)), 1),
        "contrast": round(float(np.percentile(L, 95) - np.percentile(L, 5)), 1),
        "saturation": round(float(hsv[:, 1].mean() / 2.55), 1),
        "temperature": "warm" if warm > 4 else ("cool" if warm < -4 else "neutral"),
        "warmth_b": round(warm, 1),
    }


def analyse(shot_frames: dict[int, bytes]) -> dict:
    """shot number -> JPEG of the shot's middle frame."""
    if not shot_frames:
        return {}
    imgs = {n: _pixels(j) for n, j in shot_frames.items()}
    per_shot = {}
    for n, im in imgs.items():
        per_shot[n] = {"palette": kmeans_palette([im], 3), "background": background(im), "grade": grade([im])}
    return {"film": kmeans_palette(list(imgs.values()), 6), "grade": grade(list(imgs.values())),
            "per_shot": per_shot}
