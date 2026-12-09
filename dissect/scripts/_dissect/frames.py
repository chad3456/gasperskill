"""Decode the video and measure every frame.

Pass 1 streams small frames through numpy and keeps only features: colour
histogram, brightness, saturation, sharpness, a 64 px thumbnail, and the
camera move from the previous frame (similarity transform from tracked points).
Pass 2 grabs chosen frames at sheet size for the contact sheets, OCR and palette.
"""
from __future__ import annotations

import io
import math
import subprocess
from dataclasses import dataclass, field
from functools import lru_cache

import cv2
import numpy as np

from .common import log, run

HIST_BINS = (16, 4, 4)  # hue, saturation, value
THUMB_LONG = 64
ANALYSIS_LONG = 256

# motion columns
M_SCALE, M_ROT, M_TX, M_TY, M_INLIERS, M_RESID, M_FLOW, M_NPTS = range(8)


def _even(x: float) -> int:
    return max(2, int(round(x / 2)) * 2)


def fit_size(w: int, h: int, long_side: int) -> tuple[int, int]:
    if w >= h:
        return _even(long_side), _even(long_side * h / w)
    return _even(long_side * w / h), _even(long_side)


@lru_cache(maxsize=1)
def passthrough_flag() -> list[str]:
    out = run(["ffmpeg", "-hide_banner", "-h", "full"], check=False).stdout or ""
    return ["-fps_mode", "passthrough"] if "-fps_mode" in out else ["-vsync", "0"]


@dataclass
class Features:
    fps: float
    width: int            # analysis size
    height: int
    n: int = 0
    luma: np.ndarray = field(default=None)       # 0..255 mean grey
    luma_std: np.ndarray = field(default=None)
    sat: np.ndarray = field(default=None)        # 0..255 mean saturation
    sharp: np.ndarray = field(default=None)      # variance of Laplacian
    rgb: np.ndarray = field(default=None)        # n x 3 mean colour
    hist: np.ndarray = field(default=None)       # n x bins, sums to 1
    hdist: np.ndarray = field(default=None)      # histogram change from previous frame, 0..1
    pdist: np.ndarray = field(default=None)      # mean abs thumbnail change, 0..1
    mdist: np.ndarray = field(default=None)      # same after undoing the camera move (pdist where unknown)
    thumbs: np.ndarray = field(default=None)     # n x th x tw uint8 grey
    motion: np.ndarray = field(default=None)     # n x 8, NaN where unknown
    motion_until: int = 0                        # motion measured for frames < this

    def t(self, i: int) -> float:
        return i / self.fps

    def hist_distance(self, i: int, j: int) -> float:
        i, j = int(np.clip(i, 0, self.n - 1)), int(np.clip(j, 0, self.n - 1))
        return float(0.5 * np.abs(self.hist[i] - self.hist[j]).sum())

    def thumb_distance(self, i: int, j: int) -> float:
        i, j = int(np.clip(i, 0, self.n - 1)), int(np.clip(j, 0, self.n - 1))
        return float(np.abs(self.thumbs[i].astype(np.int16) - self.thumbs[j]).mean() / 255.0)


def _motion(prev: np.ndarray, cur: np.ndarray) -> tuple[np.ndarray, np.ndarray | None]:
    """Similarity transform prev -> cur from tracked corners. Returns (8 motion columns, 2x3 matrix)."""
    out = np.full(8, np.nan, dtype=np.float32)
    pts = cv2.goodFeaturesToTrack(prev, maxCorners=220, qualityLevel=0.01, minDistance=6, blockSize=7)
    if pts is None or len(pts) < 10:
        out[M_NPTS] = 0 if pts is None else len(pts)
        return out, None
    nxt, st, _err = cv2.calcOpticalFlowPyrLK(prev, cur, pts, None, winSize=(21, 21), maxLevel=3,
                                             criteria=(cv2.TERM_CRITERIA_EPS | cv2.TERM_CRITERIA_COUNT, 20, 0.03))
    if nxt is None:
        return out, None
    ok = st.reshape(-1) == 1
    p0, p1 = pts.reshape(-1, 2)[ok], nxt.reshape(-1, 2)[ok]
    out[M_NPTS] = len(p0)
    if len(p0) < 10:
        return out, None
    M, inl = cv2.estimateAffinePartial2D(p0, p1, method=cv2.RANSAC, ransacReprojThreshold=1.0,
                                         maxIters=500, confidence=0.98)
    if M is None:
        return out, None
    h, w = prev.shape
    s = math.hypot(M[0, 0], M[1, 0])
    rot = math.degrees(math.atan2(M[1, 0], M[0, 0]))
    cx, cy = w / 2, h / 2
    ncx = M[0, 0] * cx + M[0, 1] * cy + M[0, 2]
    ncy = M[1, 0] * cx + M[1, 1] * cy + M[1, 2]
    pred = p0 @ M[:, :2].T + M[:, 2]
    resid = np.linalg.norm(p1 - pred, axis=1)
    flow = np.linalg.norm(p1 - p0, axis=1)
    out[M_SCALE] = s
    out[M_ROT] = rot
    out[M_TX] = (ncx - cx) / w          # fraction of frame width the centre moved
    out[M_TY] = (ncy - cy) / h
    out[M_INLIERS] = float(inl.mean()) if inl is not None else np.nan
    out[M_RESID] = float(np.percentile(resid, 90)) / w
    out[M_FLOW] = float(np.median(flow)) / w
    return out, M


def _compensated_diff(prev_thumb: np.ndarray, thumb: np.ndarray, M: np.ndarray, k: float) -> float:
    """Mean abs difference after undoing the camera move (thumbnail scale), 0..1."""
    Mt = M.astype(np.float32).copy()
    Mt[:, 2] *= k
    h, w = thumb.shape
    warped = cv2.warpAffine(prev_thumb, Mt, (w, h), flags=cv2.INTER_LINEAR, borderValue=0)
    valid = cv2.warpAffine(np.full_like(prev_thumb, 255), Mt, (w, h), flags=cv2.INTER_NEAREST, borderValue=0)
    valid = cv2.erode(valid, np.ones((3, 3), np.uint8)) > 0
    if valid.mean() < 0.4:
        return float(np.abs(thumb.astype(np.int16) - prev_thumb).mean() / 255.0)
    return float(np.abs(thumb.astype(np.int16) - warped)[valid].mean() / 255.0)


def analyse(path, probe, *, max_seconds: float | None, motion_seconds: float | None,
            long_side: int = ANALYSIS_LONG) -> Features:
    """Pass 1: stream every frame at the native rate and keep features."""
    w, h = fit_size(probe.width, probe.height, long_side)
    tw, th = fit_size(probe.width, probe.height, THUMB_LONG)
    fps = probe.fps
    cmd = ["ffmpeg", "-v", "error", "-nostdin", "-i", str(path)]
    if max_seconds:
        cmd += ["-t", f"{max_seconds:.3f}"]
    cmd += ["-an", "-sn", "-vf", f"fps={probe.fps_rational},scale={w}:{h}:flags=area,format=rgb24",
            "-f", "rawvideo", "-pix_fmt", "rgb24", "pipe:1"]
    total = probe.duration if not max_seconds else min(probe.duration, max_seconds)
    expect = max(1, int(total * fps) + 2)
    motion_frames = int(motion_seconds * fps) if motion_seconds else expect + 10

    luma, luma_std, sat, sharp, hdist, pdist, mdist = ([] for _ in range(7))
    rgb, hists, thumbs, motion = [], [], [], []
    frame_bytes = w * h * 3
    proc = subprocess.Popen(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, bufsize=frame_bytes * 4)
    prev_gray = prev_thumb = prev_hist = None
    i = 0
    next_report = 0.1
    try:
        while True:
            buf = proc.stdout.read(frame_bytes)
            if not buf or len(buf) < frame_bytes:
                break
            rgb_img = np.frombuffer(buf, np.uint8).reshape(h, w, 3)
            gray = cv2.cvtColor(rgb_img, cv2.COLOR_RGB2GRAY)
            hsv = cv2.cvtColor(rgb_img, cv2.COLOR_RGB2HSV)
            hist = cv2.calcHist([hsv], [0, 1, 2], None, list(HIST_BINS), [0, 180, 0, 256, 0, 256]).ravel()
            hist /= max(hist.sum(), 1.0)
            thumb = cv2.resize(gray, (tw, th), interpolation=cv2.INTER_AREA)
            luma.append(float(gray.mean()))
            luma_std.append(float(gray.std()))
            sat.append(float(hsv[..., 1].mean()))
            sharp.append(float(cv2.Laplacian(gray, cv2.CV_32F).var()))
            rgb.append(rgb_img.reshape(-1, 3).mean(axis=0))
            hists.append(hist.astype(np.float32))
            thumbs.append(thumb)
            if prev_gray is None:
                hdist.append(0.0)
                pdist.append(0.0)
                mdist.append(0.0)
                motion.append(np.full(8, np.nan, dtype=np.float32))
            else:
                hdist.append(float(0.5 * np.abs(hist - prev_hist).sum()))
                pd = float(np.abs(thumb.astype(np.int16) - prev_thumb).mean() / 255.0)
                pdist.append(pd)
                if i < motion_frames:
                    mv, M = _motion(prev_gray, gray)
                    motion.append(mv)
                    mdist.append(min(pd, _compensated_diff(prev_thumb, thumb, M, tw / w)) if M is not None else pd)
                else:
                    motion.append(np.full(8, np.nan, dtype=np.float32))
                    mdist.append(pd)
            prev_gray, prev_thumb, prev_hist = gray, thumb, hist
            i += 1
            if i / expect >= next_report:
                log(f"  frames {i}/{expect} ({100 * i / expect:.0f}%)")
                next_report += 0.1
    finally:
        proc.stdout.close()
        err = proc.stderr.read().decode(errors="ignore")
        proc.wait()
    if i == 0:
        raise RuntimeError(f"ffmpeg decoded no frames: {err[-800:]}")
    f = Features(fps=fps, width=w, height=h, n=i)
    f.luma, f.luma_std = np.array(luma, np.float32), np.array(luma_std, np.float32)
    f.sat, f.sharp = np.array(sat, np.float32), np.array(sharp, np.float32)
    f.rgb, f.hist = np.array(rgb, np.float32), np.stack(hists)
    f.hdist, f.pdist = np.array(hdist, np.float32), np.array(pdist, np.float32)
    f.mdist = np.array(mdist, np.float32)
    f.thumbs, f.motion = np.stack(thumbs), np.stack(motion)
    f.motion_until = min(i, motion_frames)
    return f


# --------------------------------------------------------------------------- pass 2
def _ranges(idx: list[int]) -> list[tuple[int, int]]:
    out: list[tuple[int, int]] = []
    for k in sorted(set(idx)):
        if out and k == out[-1][1] + 1:
            out[-1] = (out[-1][0], k)
        else:
            out.append((k, k))
    return out


def grab(path, probe, frames: list[int], *, long_side: int = 960, max_seconds: float | None = None,
         quality: int = 90) -> dict[int, bytes]:
    """Pass 2: return {frame index: JPEG bytes} at sheet size, in one decode."""
    from PIL import Image

    wanted = sorted({int(k) for k in frames if k >= 0})
    if not wanted:
        return {}
    w, h = fit_size(probe.width, probe.height, long_side)
    rngs = _ranges(wanted)
    base = ["ffmpeg", "-v", "error", "-nostdin", "-i", str(path)]
    if max_seconds:
        base += ["-t", f"{max_seconds:.3f}"]
    use_select = len(rngs) <= 400
    if use_select:
        expr = "+".join(f"between(n\\,{a}\\,{b})" for a, b in rngs)
        vf = f"fps={probe.fps_rational},select='{expr}',scale={w}:{h}:flags=lanczos,format=rgb24"
        cmd = base + ["-an", "-sn", "-vf", vf, *passthrough_flag(), "-f", "rawvideo", "pipe:1"]
    else:
        vf = f"fps={probe.fps_rational},scale={w}:{h}:flags=lanczos,format=rgb24"
        cmd = base + ["-an", "-sn", "-vf", vf, "-f", "rawvideo", "pipe:1"]
    frame_bytes = w * h * 3
    want_set = set(wanted)
    order = iter(wanted)
    out: dict[int, bytes] = {}
    proc = subprocess.Popen(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, bufsize=frame_bytes * 2)
    i = 0
    try:
        while True:
            buf = proc.stdout.read(frame_bytes)
            if not buf or len(buf) < frame_bytes:
                break
            if use_select:
                k = next(order, None)
                if k is None:
                    break
            else:
                k = i
                i += 1
                if k not in want_set:
                    continue
            img = Image.frombuffer("RGB", (w, h), buf, "raw", "RGB", 0, 1)
            b = io.BytesIO()
            img.save(b, "JPEG", quality=quality)
            out[k] = b.getvalue()
    finally:
        proc.stdout.close()
        proc.stderr.read()
        proc.wait()
    # frames past the end (rounding) reuse the last frame we have
    if out:
        last = max(out)
        for k in wanted:
            if k not in out and k > last:
                out[k] = out[last]
    return out
