"""Find every boundary in frames and build the shot list.

Boundary kinds
  cut            hard cut, 1 frame
  jump cut       hard cut inside the same set-up (colours stay, pixels jump)
  dissolve       linear blend A -> B over n frames
  fade in/out    from/to black or white at the head/tail of the film
  dip to black   fade out, black hold, fade in (also dip to white)
  wipe/mask      A and B share the frame along a moving edge
  whip/blur      motion-blurred hand-off (sharpness collapses, big flow)
  flash cut      a few blown-out frames with different content either side
Changes inside a shot (do not start a new shot)
  continuous     the camera move reveals new content without a cut   -> S7+
  change?        a spike that might be a cut, shake, smoke or a flash  -> S7?
  flash          a few bright frames, same content either side         -> S7?
  brightness step  the picture gets lighter/darker within <= 4 frames
"""
from __future__ import annotations

from dataclasses import asdict, dataclass, field

import numpy as np
from scipy.ndimage import median_filter, uniform_filter1d

from .frames import M_FLOW, M_INLIERS, Features

DARK, BRIGHT, FLAT = 18.0, 238.0, 12.0


@dataclass
class Boundary:
    kind: str
    start: int            # first frame of the transition (cut: first frame of the new shot)
    end: int              # last frame of the transition (cut: same as start)
    confidence: float
    detail: dict = field(default_factory=dict)

    @property
    def length(self) -> int:
        return self.end - self.start + 1

    @property
    def pivot(self) -> int:
        """Frame where the next shot is considered to begin."""
        if self.kind in ("cut", "jump cut"):
            return self.start
        return (self.start + self.end + 1) // 2

    def as_dict(self) -> dict:
        d = asdict(self)
        d["length"] = self.length
        d["pivot"] = self.pivot
        return d


@dataclass
class Change:
    kind: str             # continuous | change? | flash | brightness step
    frame: int
    end: int
    confidence: float
    detail: dict = field(default_factory=dict)

    def as_dict(self) -> dict:
        d = asdict(self)
        d["length"] = self.end - self.frame + 1
        return d


@dataclass
class Shot:
    n: int
    start: int
    end: int
    fps: float
    t_in: str = ""        # transition kind into this shot
    t_out: str = ""
    clean_start: int = 0  # frames not covered by a transition
    clean_end: int = 0
    changes: list = field(default_factory=list)

    @property
    def frames(self) -> int:
        return self.end - self.start + 1

    @property
    def seconds(self) -> float:
        return self.frames / self.fps

    @property
    def mid(self) -> int:
        return (self.clean_start + self.clean_end) // 2

    def as_dict(self) -> dict:
        return {"n": self.n, "start": self.start, "end": self.end, "frames": self.frames,
                "start_t": round(self.start / self.fps, 3), "end_t": round((self.end + 1) / self.fps, 3),
                "seconds": round(self.seconds, 3), "in": self.t_in, "out": self.t_out,
                "clean": [self.clean_start, self.clean_end], "mid": self.mid,
                "changes": [c.as_dict() for c in self.changes]}


# --------------------------------------------------------------------------- helpers
def _local_base(x: np.ndarray, win: int) -> np.ndarray:
    """Rolling median that ignores the frame itself and its neighbours (robust baseline)."""
    n = len(x)
    pad = np.pad(x, win, mode="reflect")
    base = np.empty(n, np.float32)
    for i in range(n):
        seg = np.concatenate([pad[i:i + win - 1], pad[i + win + 2:i + 2 * win + 1]])
        base[i] = np.median(seg)
    return base


def _runs(mask: np.ndarray) -> list[tuple[int, int]]:
    out, start = [], None
    for i, m in enumerate(mask):
        if m and start is None:
            start = i
        elif not m and start is not None:
            out.append((start, i - 1))
            start = None
    if start is not None:
        out.append((start, len(mask) - 1))
    return out


def _blend_fit(f: Features, a: int, b: int, inner: list[int]) -> tuple[float, float, float]:
    """How well inner frames fit alpha*A + (1-alpha)*B (dissolve) and a per-pixel A/B mix (wipe).

    Returns (median dissolve residual, alpha monotonicity -1..1, median wipe residual),
    residuals relative to |A-B|.
    """
    A = f.thumbs[a].astype(np.float32)
    B = f.thumbs[b].astype(np.float32)
    dAB = A - B
    norm = float((dAB ** 2).sum())
    mean_ab = float(np.abs(dAB).mean())
    if norm < 1e-3 or mean_ab < 2.0:
        return 1.0, 0.0, 1.0
    res, alphas, wres = [], [], []
    for k in inner:
        M = f.thumbs[k].astype(np.float32)
        alpha = float(((M - B) * dAB).sum() / norm)
        fit = alpha * A + (1 - alpha) * B
        res.append(float(np.abs(M - fit).mean()) / mean_ab)
        alphas.append(alpha)
        wres.append(float(np.minimum(np.abs(M - A), np.abs(M - B)).mean()) / mean_ab)
    if len(alphas) >= 3:
        mono = float(np.corrcoef(np.arange(len(alphas)), alphas)[0, 1])
        mono = 0.0 if np.isnan(mono) else mono
    else:
        mono = -1.0 if alphas and alphas[0] >= alphas[-1] else 0.0
    return float(np.median(res)), mono, float(np.median(wres))


def _progress(f: Features, a: int, b: int, frames: list[int], model: str) -> list[float]:
    """0..1 progress of each frame from A to B: alpha for a dissolve, share of B pixels for a wipe."""
    A = f.thumbs[a].astype(np.float32)
    B = f.thumbs[b].astype(np.float32)
    dAB = A - B
    norm = float((dAB ** 2).sum()) or 1.0
    moving = np.abs(dAB) > 10
    out = []
    for k in frames:
        M = f.thumbs[k].astype(np.float32)
        if model == "wipe":
            closer_b = np.abs(M - B) < np.abs(M - A)
            out.append(float(closer_b[moving].mean()) if moving.any() else 0.0)
        else:
            out.append(float(np.clip(1 - ((M - B) * dAB).sum() / norm, 0, 1)))
    return out


def _trim(f: Features, s: int, e: int, model: str) -> tuple[int, int]:
    """Drop frames at the ends of a run that are still all A or already all B."""
    a, b = max(0, s - 1), min(f.n - 1, e + 1)
    prog = _progress(f, a, b, list(range(s, e + 1)), model)
    lo = next((i for i, v in enumerate(prog) if v > 0.04), 0)
    hi = next((i for i in range(len(prog) - 1, -1, -1) if prog[i] < 0.96), len(prog) - 1)
    if hi - lo < 1:
        return s, e
    return s + lo, s + hi


def _structure_similarity(f: Features, a: int, b: int) -> float:
    """Correlation of edge maps: ~1 when the picture is the same and only colour/light moved."""
    import cv2

    def edges(img):
        x = img.astype(np.float32)
        g = np.hypot(cv2.Sobel(x, cv2.CV_32F, 1, 0), cv2.Sobel(x, cv2.CV_32F, 0, 1))
        g -= g.mean()
        return g / (np.linalg.norm(g) + 1e-6)

    return float((edges(f.thumbs[a]) * edges(f.thumbs[b])).sum())


# --------------------------------------------------------------------------- detection
def detect(f: Features) -> tuple[list[Boundary], list[Change], dict]:
    n = f.n
    fps = f.fps
    if n < 3:
        return [], [], {"d": [0.0] * n}
    h, luma = f.hdist, f.luma
    p = f.mdist if f.mdist is not None else f.pdist   # pixel change after undoing the camera move
    d = (0.5 * h + p).astype(np.float32)
    win = max(8, int(round(fps / 2)))
    base = _local_base(d, win)
    pbase = _local_base(p, win)
    taken = np.zeros(n, bool)        # frames already explained by a boundary
    bounds: list[Boundary] = []
    changes: list[Change] = []

    # 1) black / white runs -> fades and dips --------------------------------
    dark = (luma < DARK) & (f.luma_std < FLAT)
    white = (luma > BRIGHT) & (f.luma_std < FLAT)
    for mask, colour in ((dark, "black"), (white, "white")):
        for a, b in _runs(mask):
            if colour == "white" and b - a + 1 <= 4 and 0 < a and b < n - 1:
                continue  # short white bursts are handled as flashes
            fo = a
            while fo > 0 and a - fo < int(2.5 * fps) and (
                    luma[fo - 1] > luma[fo] + 0.4 if colour == "black" else luma[fo - 1] < luma[fo] - 0.4):
                fo -= 1
            fi = b
            while fi < n - 1 and fi - b < int(2.5 * fps) and (
                    luma[fi + 1] > luma[fi] + 0.4 if colour == "black" else luma[fi + 1] < luma[fi] - 0.4):
                fi += 1
            out_len, in_len, hold = a - fo, fi - b, b - a + 1
            detail = {"colour": colour, "fade_out": out_len, "hold": hold, "fade_in": in_len}
            if a == 0:
                kind = f"fade in from {colour}" if in_len > 1 else f"opens on {colour}"
                bounds.append(Boundary(kind, 0, fi, 0.95, detail))
            elif b == n - 1:
                kind = f"fade out to {colour}" if out_len > 1 else f"cut to {colour}"
                bounds.append(Boundary(kind, fo, n - 1, 0.95, detail))
            else:
                kind = f"dip to {colour}"
                bounds.append(Boundary(kind, fo, fi, 0.95, detail))
            taken[max(0, fo - 1):fi + 2] = True

    # 2) flashes: a few frames far brighter than both sides -------------------
    i = 1
    while i < n - 1:
        if taken[i]:
            i += 1
            continue
        if luma[i] - luma[i - 1] > 45:
            j = i
            while j < n - 1 and j - i < 5 and luma[j + 1] - luma[i - 1] > 30:
                j += 1
            if j - i < 5 and j < n - 1 and luma[j] - luma[j + 1] > 25:
                before, after = max(0, i - 2), min(n - 1, j + 2)
                differ = f.hist_distance(before, after) > 0.3 or f.thumb_distance(before, after) > 0.12
                if differ:
                    bounds.append(Boundary("flash cut", i, j, 0.75, {"peak_luma": float(luma[i:j + 1].max())}))
                else:
                    changes.append(Change("flash", i, j, 0.7, {"peak_luma": float(luma[i:j + 1].max())}))
                taken[i - 1:j + 2] = True
                i = j + 1
                continue
        i += 1

    # 3) hard cuts and jump cuts ---------------------------------------------
    for i in range(1, n):
        if taken[i]:
            continue
        lo, hi = max(1, i - 2), min(n, i + 3)
        if d[i] < d[lo:hi].max():
            continue
        ratio = d[i] / max(base[i], 0.004)
        persists = f.hist_distance(i - 1, min(n - 1, i + 2)) > 0.45 * h[i] or \
            f.thumb_distance(i - 1, min(n - 1, i + 2)) > 0.45 * p[i]
        if not persists:
            continue
        # a cut is one frame of change: its pixel change towers over the frames either side
        side = max(p[i - 1], p[i + 1] if i + 1 < n else 0.0)
        peaky = p[i] >= 1.8 * side
        inl = f.motion[i, M_INLIERS]
        tracked = not np.isnan(inl) and inl > 0.75 and f.motion[i, M_FLOW] < 0.08
        if d[i] >= 0.20 and ratio >= 3.0 and peaky and p[i] >= 0.03 and not (tracked and h[i] < 0.3):
            conf = float(min(0.99, 0.5 + 0.08 * ratio + 0.5 * d[i]))
            bounds.append(Boundary("cut", i, i, conf, {"d": float(d[i]), "ratio": float(ratio)}))
            taken[i] = True
        elif p[i] >= 0.05 and peaky and p[i] >= 4.0 * max(pbase[i], 0.004) and h[i] < 0.2 and not tracked:
            bounds.append(Boundary("jump cut", i, i, 0.6, {"pdist": float(p[i]), "hdist": float(h[i])}))
            taken[i] = True
        elif d[i] >= 0.09 and ratio >= 2.5 and p[i] >= 0.02 and peaky:
            changes.append(Change("change?", i, i, float(min(0.6, 0.2 + 0.05 * ratio)),
                                  {"d": float(d[i]), "ratio": float(ratio), "tracked": bool(tracked)}))
            taken[i] = True

    # 4) gradual changes: dissolves, wipes, whips, continuous reveals ---------
    # Pixel change (camera undone) leads; the colour histogram is noisy on flat graphics.
    k = max(4, int(round(fps / 5)))
    g = (p + 0.25 * h).astype(np.float32)
    local = uniform_filter1d(g, 2 * k + 1, mode="nearest")
    half = max(3, int(2 * fps))
    med = median_filter(g, size=half | 1, mode="nearest")
    idx = np.arange(n)
    left = med[np.clip(idx - half // 2 - k, 0, n - 1)]
    right = med[np.clip(idx + half // 2 + k, 0, n - 1)]
    broad = np.minimum(left, right)            # the quieter side of a possible transition
    excess = local / np.maximum(broad, 0.004)
    # how much the picture changes across the window, frame i-k against frame i+k
    span = np.zeros(n, np.float32)
    for i in range(k, n - k):
        span[i] = f.hist_distance(i - k, i + k) + f.thumb_distance(i - k, i + k)
    span_base = median_filter(span, size=max(3, int(4 * fps)) | 1, mode="nearest")
    cand = ((excess >= 2.5) & (local >= 0.012)) | ((span >= 0.6) & (span >= 2.0 * span_base) & (local >= 0.02))
    score = np.where(cand, excess + span, 0.0)
    wide = score
    sharp_s = uniform_filter1d(f.sharp, 5)
    i = k
    while i < n - k:
        if not cand[i] or taken[max(0, i - 2):i + 3].any() or score[i] < score[max(0, i - 2):i + 3].max():
            i += 1
            continue
        # grow the run of changing frames around i, bridging dips of up to 2 frames
        # each side stops at its own shot's noise level, so a run cannot spill into a busy neighbour
        floor = max(0.006, 0.25 * float(np.median(g[max(1, i - k):i + k + 1])))

        def side(lo, hi):
            vals = [g[j] for j in range(max(1, lo), min(n, hi)) if not taken[j]]
            return float(np.median(vals)) if vals else 0.0

        thr_l = max(floor, 1.5 * side(i - k - half, i - k))
        thr_r = max(floor, 1.5 * side(i + k + 1, i + k + 1 + half))
        s = i
        while s > 1 and not taken[s - 1] and i - s < 3 * fps and (
                g[s - 1] > thr_l or (s > 2 and not taken[s - 2] and g[s - 2] > thr_l)
                or (s > 3 and not taken[s - 3] and g[s - 3] > thr_l)):
            s -= 1
        while s < i and g[s] <= thr_l:
            s += 1
        e = i
        while e < n - 1 and not taken[e + 1] and e - i < 3 * fps and (
                g[e + 1] > thr_r or (e + 2 < n and not taken[e + 2] and g[e + 2] > thr_r)
                or (e + 3 < n and not taken[e + 3] and g[e + 3] > thr_r)):
            e += 1
        while e > i and g[e] <= thr_r:
            e -= 1
        if e - s < 2:
            i += 1
            continue
        a_idx, b_idx = max(0, s - 1), min(n - 1, e + 1)
        total = f.hist_distance(a_idx, b_idx) + f.thumb_distance(a_idx, b_idx)
        if total < 0.30:
            i = e + 1
            continue
        inner = list(range(s, e + 1))
        if len(inner) > 24:
            inner = list(np.linspace(s, e, 24).astype(int))
        res, mono, wres = _blend_fit(f, a_idx, b_idx, inner)
        inl = np.nanmedian(f.motion[s:e + 1, M_INLIERS]) if np.isfinite(f.motion[s:e + 1, M_INLIERS]).any() else np.nan
        flow = np.nanmedian(f.motion[s:e + 1, M_FLOW]) if np.isfinite(f.motion[s:e + 1, M_FLOW]).any() else np.nan
        blur = sharp_s[s:e + 1].min() < 0.45 * min(sharp_s[a_idx], sharp_s[b_idx])
        detail = {"blend_residual": round(res, 3), "alpha_trend": round(mono, 3), "wipe_residual": round(wres, 3),
                  "inliers": None if np.isnan(inl) else round(float(inl), 3),
                  "flow": None if np.isnan(flow) else round(float(flow), 4), "blur": bool(blur),
                  "change": round(total, 3)}
        same_picture = _structure_similarity(f, a_idx, b_idx) > 0.85
        detail["structure_kept"] = bool(same_picture)
        if total < 0.45 and not same_picture:
            changes.append(Change("change?", s, e, 0.35, detail))   # too little change to call a transition
        elif same_picture:
            changes.append(Change("colour/light change", s, e, 0.5, detail))
        elif wres < 0.10 and wres < 0.6 * res:
            s2, e2 = _trim(f, s, e, "wipe")
            bounds.append(Boundary("wipe/mask", s2, e2, 0.65, detail))
            taken[s:e + 1] = True
            i = e + 1
            continue
        elif res < 0.30 and mono < -0.6:
            s, e = _trim(f, s, e, "dissolve")
            kind, conf = "dissolve", float(min(0.95, 0.6 + (0.3 - res)))
            if luma[a_idx] < DARK + 6:
                kind = "fade in from black"
            elif luma[b_idx] < DARK + 6:
                kind = "fade out to black"
            bounds.append(Boundary(kind, s, e, conf, detail))
        elif wres < 0.28 and res >= 0.30:
            bounds.append(Boundary("wipe/mask", s, e, 0.6, detail))
        elif not np.isnan(inl) and inl > 0.6 and (np.isnan(flow) or flow < 0.06):
            changes.append(Change("continuous", s, e, 0.55, detail))
        elif blur and (np.isnan(flow) or flow > 0.02):
            bounds.append(Boundary("whip/blur", s, e, 0.55, detail))
        elif total > 0.6:
            bounds.append(Boundary("gradual (morph/other)", s, e, 0.4, detail))
        else:
            changes.append(Change("change?", s, e, 0.35, detail))
        taken[s:e + 1] = True
        i = e + 1

    # 5) brightness steps not explained above --------------------------------
    step = 4
    for i in range(step, n):
        if taken[i - step:i + 1].any():
            continue
        delta = float(luma[i] - luma[i - step])
        if abs(delta) > 28 and abs(delta) >= abs(float(luma[min(n - 1, i + 1)] - luma[i - step])) - 1:
            j = i
            changes.append(Change("brightness step", i - step + 1, j, 0.6,
                                  {"from": round(float(luma[i - step]), 1), "to": round(float(luma[j]), 1)}))
            taken[i - step:j + 1] = True

    bounds.sort(key=lambda b: b.start)
    bounds = _dedupe(bounds, min_gap=3)
    changes.sort(key=lambda c: c.frame)
    signals = {"d": d, "base": base, "wide": wide}
    return bounds, changes, signals


def _dedupe(bounds: list[Boundary], min_gap: int) -> list[Boundary]:
    out: list[Boundary] = []
    for b in bounds:
        if out and b.start - out[-1].end < min_gap and b.kind in ("cut", "jump cut") \
                and out[-1].kind in ("cut", "jump cut"):
            if b.confidence > out[-1].confidence:
                out[-1] = b
            continue
        out.append(b)
    return out


def build_shots(f: Features, bounds: list[Boundary], changes: list[Change]) -> list[Shot]:
    """Shots run from one boundary pivot to the next. Head/tail fades stay inside the first/last shot."""
    n = f.n
    inner = [b for b in bounds if not (b.start == 0 or b.end == n - 1)]
    pivots = [0] + [b.pivot for b in inner] + [n]
    shots: list[Shot] = []
    for idx in range(len(pivots) - 1):
        s, e = pivots[idx], pivots[idx + 1] - 1
        if e < s:
            continue
        shot = Shot(n=len(shots) + 1, start=s, end=e, fps=f.fps)
        b_in = inner[idx - 1] if idx > 0 else None
        b_out = inner[idx] if idx < len(inner) else None
        shot.t_in = b_in.kind if b_in else ("open" if not bounds or bounds[0].start != 0 else bounds[0].kind)
        shot.t_out = b_out.kind if b_out else ("end" if not bounds or bounds[-1].end != n - 1 else bounds[-1].kind)
        cs = max(s, b_in.end + 1) if b_in and b_in.length > 1 else s
        ce = min(e, b_out.start - 1) if b_out and b_out.length > 1 else e
        for b in bounds:  # head / tail fades
            if b.start == 0 and b.end >= s and idx == 0:
                cs = max(cs, min(b.end + 1, e))
            if b.end == n - 1 and b.start <= e and idx == len(pivots) - 2:
                ce = min(ce, max(b.start - 1, cs))
        if ce < cs:
            cs = ce = (s + e) // 2
        shot.clean_start, shot.clean_end = cs, ce
        shot.changes = [c for c in changes if s <= c.frame <= e]
        shots.append(shot)
    return shots
