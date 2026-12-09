"""Camera move per shot from the per-frame similarity transforms.

Numbers are reported the way a builder needs them: zoom factor (x1.39 push),
travel as % of frame and px at 1080p output, rotation in degrees, the frames the
move runs, its easing as the closest cubic-bezier, shake, and keyframes.
"""
from __future__ import annotations

import math

import numpy as np
from scipy.ndimage import uniform_filter1d

from .frames import M_INLIERS, M_RESID, M_ROT, M_SCALE, M_TX, M_TY, Features

BEZIERS = {
    "linear": (0.0, 0.0, 1.0, 1.0),
    "ease": (0.25, 0.1, 0.25, 1.0),
    "ease-in": (0.42, 0.0, 1.0, 1.0),
    "ease-out": (0.0, 0.0, 0.58, 1.0),
    "ease-in-out": (0.42, 0.0, 0.58, 1.0),
    "sine-in-out": (0.37, 0.0, 0.63, 1.0),
    "cubic-out": (0.33, 1.0, 0.68, 1.0),
    "cubic-in": (0.32, 0.0, 0.67, 0.0),
    "quint-in-out": (0.83, 0.0, 0.17, 1.0),
    "expo-out": (0.16, 1.0, 0.3, 1.0),
    "expo-in": (0.7, 0.0, 0.84, 0.0),
    "expo-in-out": (0.87, 0.0, 0.13, 1.0),
    "back-out": (0.34, 1.56, 0.64, 1.0),
}


def bezier_curve(x1, y1, x2, y2, xs: np.ndarray) -> np.ndarray:
    t = np.linspace(0, 1, 400)
    bx = 3 * (1 - t) ** 2 * t * x1 + 3 * (1 - t) * t ** 2 * x2 + t ** 3
    by = 3 * (1 - t) ** 2 * t * y1 + 3 * (1 - t) * t ** 2 * y2 + t ** 3
    order = np.argsort(bx)
    return np.interp(xs, bx[order], by[order])


def fit_easing(progress: np.ndarray) -> dict:
    """progress: 0..1 samples over the move, evenly spaced in time."""
    if len(progress) < 4:
        return {"name": "cut-in (too short to fit)", "bezier": None, "rmse": None}
    xs = np.linspace(0, 1, len(progress))
    best = None
    for name, b in BEZIERS.items():
        err = float(np.sqrt(np.mean((bezier_curve(*b, xs) - progress) ** 2)))
        if best is None or err < best[2]:
            best = (name, b, err)
    name, b, err = best
    return {"name": name, "bezier": f"cubic-bezier({b[0]:g}, {b[1]:g}, {b[2]:g}, {b[3]:g})", "rmse": round(err, 3)}


def output_size(width: int, height: int) -> tuple[int, int]:
    """1080p in the film's orientation (short side 1080)."""
    if width >= height:
        return round(1080 * width / height / 2) * 2, 1080
    return 1080, round(1080 * height / width / 2) * 2


def register(jpeg_a: bytes, jpeg_b: bytes) -> dict | None:
    """Direct similarity transform from frame A to frame B (SIFT + RANSAC). None if unsure."""
    import cv2

    a = cv2.imdecode(np.frombuffer(jpeg_a, np.uint8), cv2.IMREAD_GRAYSCALE)
    b = cv2.imdecode(np.frombuffer(jpeg_b, np.uint8), cv2.IMREAD_GRAYSCALE)
    if a is None or b is None:
        return None
    sift = cv2.SIFT_create(nfeatures=1500)
    ka, da = sift.detectAndCompute(a, None)
    kb, db = sift.detectAndCompute(b, None)
    if da is None or db is None or len(ka) < 20 or len(kb) < 20:
        return None
    matches = cv2.BFMatcher(cv2.NORM_L2).knnMatch(da, db, k=2)
    good = [m for m, n2 in (p for p in matches if len(p) == 2) if m.distance < 0.75 * n2.distance]
    if len(good) < 25:
        return None
    pa = np.float32([ka[m.queryIdx].pt for m in good])
    pb = np.float32([kb[m.trainIdx].pt for m in good])
    M, inl = cv2.estimateAffinePartial2D(pa, pb, method=cv2.RANSAC, ransacReprojThreshold=2.0,
                                         maxIters=2000, confidence=0.995)
    if M is None or inl is None or int(inl.sum()) < 20 or inl.mean() < 0.3:
        return None
    h, w = a.shape
    cx, cy = w / 2, h / 2
    return {"zoom": float(math.hypot(M[0, 0], M[1, 0])),
            "tx": float((M[0, 0] * cx + M[0, 1] * cy + M[0, 2] - cx) / w),
            "ty": float((M[1, 0] * cx + M[1, 1] * cy + M[1, 2] - cy) / h),
            "rot": float(math.degrees(math.atan2(M[1, 0], M[0, 0]))),
            "inliers": int(inl.sum())}


def _fill_gaps(x: np.ndarray, bad: np.ndarray, max_gap: int) -> np.ndarray:
    """Linear fill of short untracked gaps; long gaps become 0 (no move)."""
    x = x.copy()
    good = np.where(~bad)[0]
    if len(good) == 0:
        return np.zeros_like(x)
    i = 0
    n = len(x)
    while i < n:
        if bad[i]:
            j = i
            while j + 1 < n and bad[j + 1]:
                j += 1
            left = x[i - 1] if i > 0 else None
            right = x[j + 1] if j + 1 < n else None
            if j - i + 1 <= max_gap and (left is not None or right is not None):
                lv = left if left is not None else right
                rv = right if right is not None else left
                x[i:j + 1] = np.linspace(lv, rv, j - i + 3)[1:-1]
            else:
                x[i:j + 1] = 0.0
            i = j + 1
        else:
            i += 1
    return x


def _redistribute(x: np.ndarray, target: float) -> np.ndarray:
    """Make x sum to target, spreading the correction where x already moves (keeps the easing)."""
    diff = target - float(x.sum())
    wts = np.abs(x) + 1e-3 * (np.abs(x).max() + 1e-9)
    return x + diff * wts / wts.sum()


def camera(f: Features, start: int, end: int, skip: list[tuple[int, int]], out_wh: tuple[int, int],
           direct: dict | None = None) -> dict:
    """Camera move between frames start..end (inclusive), ignoring frames in skip ranges.

    direct: optional register() result for frames start -> end; when present it fixes the totals
    (per-frame estimates drift) while the per-frame curve keeps the timing and easing.
    """
    out_w, out_h = out_wh
    a, b = start + 1, min(end, f.motion_until - 1)
    if b - a < 2:
        return {"kind": "unknown", "reason": "too short or past the motion window", "frames": max(0, end - start + 1)}
    rows = f.motion[a:b + 1].copy()
    idx = np.arange(a, b + 1)
    bad = ~np.isfinite(rows[:, M_SCALE]) | (np.nan_to_num(rows[:, M_INLIERS]) < 0.3)
    for s, e in skip:
        bad |= (idx >= s - 1) & (idx <= e + 1)
    valid_frac = 1.0 - bad.mean()
    gap = max(3, int(f.fps / 2))
    logs = _fill_gaps(np.log(np.clip(np.nan_to_num(rows[:, M_SCALE], nan=1.0), 0.5, 2.0)), bad, gap)
    tx = _fill_gaps(np.nan_to_num(rows[:, M_TX]), bad, gap)
    ty = _fill_gaps(np.nan_to_num(rows[:, M_TY]), bad, gap)
    rot = _fill_gaps(np.nan_to_num(rows[:, M_ROT]), bad, gap)
    corrected = False
    if direct and not skip:
        logs = _redistribute(logs, math.log(direct["zoom"]))
        tx = _redistribute(tx, direct["tx"])
        ty = _redistribute(ty, direct["ty"])
        rot = _redistribute(rot, direct["rot"])
        corrected = True
    zoom = float(np.exp(logs.sum()))
    trav_x, trav_y, rot_total = float(tx.sum()), float(ty.sum()), float(rot.sum())

    aspect = f.width / f.height
    effects = {
        "zoom": abs(math.log(zoom)) * 0.5,
        "pan": math.hypot(trav_x, trav_y / aspect),
        "roll": abs(math.radians(rot_total)) * 0.5,
    }
    dominant = max(effects, key=effects.get)
    hp_x = tx - uniform_filter1d(tx, 9, mode="nearest")
    hp_y = ty - uniform_filter1d(ty, 9, mode="nearest")
    hp = np.hypot(hp_x * out_w, hp_y * out_h)
    near_bad = np.convolve(bad.astype(float), np.ones(9), mode="same") > 0
    shake_px = float(hp[~near_bad].std()) if (~near_bad).sum() >= 8 else 0.0
    resid = rows[~bad, M_RESID]
    element_px = float(np.median(resid) * out_w) if len(resid) else 0.0

    res = {
        "frames": end - start + 1,
        "tracked": round(float(valid_frac), 2),
        "zoom": round(zoom, 3),
        "travel_x_pct": round(trav_x * 100, 1),      # + content moves right (camera pans left)
        "travel_y_pct": round(trav_y * 100, 1),      # + content moves down (camera tilts up)
        "travel_px": [round(trav_x * out_w), round(trav_y * out_h)],
        "roll_deg": round(rot_total, 2),
        "shake_px": round(shake_px, 1),
        "element_motion_px_per_frame": round(element_px, 1),
        "checked_end_to_end": corrected,
    }
    if valid_frac < 0.5:
        res.update(kind="unknown", reason="few trackable points (flat graphics, blur or darkness)")
        return res
    if max(effects.values()) < 0.02:
        res["kind"] = "locked off" if shake_px < 1.5 else "handheld (no net move)"
        res["easing"] = None
        return res

    if dominant == "zoom":
        speed = np.abs(logs)
        res["kind"] = f"push in x{zoom:.2f}" if zoom > 1 else f"pull out x{zoom:.2f}"
    elif dominant == "pan":
        speed = np.hypot(tx, ty / aspect)
        horiz = abs(trav_x) >= abs(trav_y / aspect)
        if horiz:
            direction = "pan right" if trav_x < 0 else "pan left"      # content moves the other way
            res["kind"] = f"{direction} {abs(trav_x) * 100:.0f}% of width"
        else:
            direction = "tilt down" if trav_y < 0 else "tilt up"
            res["kind"] = f"{direction} {abs(trav_y) * 100:.0f}% of height"
    else:
        speed = np.abs(rot)
        res["kind"] = f"roll {rot_total:+.1f} deg"
    if shake_px >= 1.5:
        res["kind"] += " (handheld)" if shake_px < 4 else " (strong shake)"
    flow = rows[~bad, 6]  # M_FLOW: median point travel per frame, fraction of width
    if not corrected and len(flow) and float(np.nanmedian(flow)) * out_w < 1.0:
        res["kind"] += " (uncertain: sub-pixel drift, not confirmed end to end)"
        res["uncertain"] = True

    sp = uniform_filter1d(speed, 5, mode="nearest")
    peak = float(sp.max()) if len(sp) else 0.0
    active = np.where(sp > 0.15 * peak)[0] if peak > 0 else np.array([], int)
    if len(active):
        m0, m1 = int(active[0]), int(active[-1])
        seg = speed[m0:m1 + 1]
        prog = np.cumsum(seg) / max(seg.sum(), 1e-9)
        prog = np.concatenate([[0.0], prog])
        res["move_frames"] = [int(idx[m0]) - 1, int(idx[m1])]
        res["move_length"] = int(idx[m1] - idx[m0] + 2)
        res["easing"] = fit_easing(prog)
        cum_logs = np.cumsum(logs)
        cum_x, cum_y = np.cumsum(tx), np.cumsum(ty)
        keys = []
        for q in (0.0, 0.25, 0.5, 0.75, 1.0):
            k = min(int(np.searchsorted(prog, q - 1e-6)), len(seg))   # steps of the move completed
            j = m0 + k - 1                                   # last motion row applied (-1: none yet)
            frame = int(idx[m0]) - 1 + k
            cl = float(cum_logs[j]) if j >= 0 else 0.0
            cx = float(cum_x[j]) if j >= 0 else 0.0
            cy = float(cum_y[j]) if j >= 0 else 0.0
            keys.append({"at": q, "frame": frame, "scale": round(math.exp(cl), 3),
                         "x_pct": round(cx * 100, 1), "y_pct": round(cy * 100, 1)})
        res["keyframes"] = keys
        step = max(1, len(sp) // 60)
        res["speed_curve"] = [round(float(v) / peak, 3) for v in sp[::step]]
        res["speed_curve_step"] = step
    return res
