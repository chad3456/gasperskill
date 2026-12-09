"""Small helpers shared by every part of dissect."""
from __future__ import annotations

import json
import math
import re
import shutil
import subprocess
import sys
import time
import unicodedata
from fractions import Fraction
from pathlib import Path

_T0 = time.time()


def log(msg: str) -> None:
    """Progress goes to stderr so stdout stays a clean JSON summary."""
    print(f"[dissect {time.time() - _T0:6.1f}s] {msg}", file=sys.stderr, flush=True)


def run(cmd: list[str], *, check: bool = True, capture: bool = True, text: bool = True,
        timeout: float | None = None) -> subprocess.CompletedProcess:
    res = subprocess.run(cmd, capture_output=capture, text=text, timeout=timeout)
    if check and res.returncode != 0:
        err = (res.stderr or "")[-2000:] if capture else ""
        raise RuntimeError(f"command failed ({res.returncode}): {' '.join(cmd[:6])} ...\n{err}")
    return res


def which(name: str) -> str | None:
    return shutil.which(name)


def tc(seconds: float) -> str:
    """0:04.2 style timecode (minutes:seconds.tenths)."""
    if seconds is None or (isinstance(seconds, float) and math.isnan(seconds)):
        return "?"
    seconds = max(0.0, seconds)
    m = int(seconds // 60)
    s = seconds - 60 * m
    if round(s, 1) >= 60.0:
        m, s = m + 1, 0.0
    return f"{m}:{s:04.1f}"


def tc_frame(frame: int, fps: float) -> str:
    return f"{tc(frame / fps)} f{frame}"


def slugify(text: str, max_len: int = 48) -> str:
    text = unicodedata.normalize("NFKD", text or "").encode("ascii", "ignore").decode()
    text = re.sub(r"[^a-zA-Z0-9]+", "-", text).strip("-").lower()
    text = text[:max_len].rstrip("-")
    return text or "video"


def parse_rate(rate: str | None) -> Fraction | None:
    if not rate or rate in ("0/0", "0"):
        return None
    try:
        f = Fraction(rate)
    except (ValueError, ZeroDivisionError):
        return None
    return f if f > 0 else None


def write_json(path: Path, data) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(data, indent=1, ensure_ascii=False, default=_json_default))


def _json_default(o):
    try:
        import numpy as np
        if isinstance(o, np.integer):
            return int(o)
        if isinstance(o, np.floating):
            return None if math.isnan(float(o)) else round(float(o), 4)
        if isinstance(o, np.ndarray):
            return o.tolist()
    except ImportError:  # pragma: no cover
        pass
    if isinstance(o, Fraction):
        return f"{o.numerator}/{o.denominator}"
    if isinstance(o, Path):
        return str(o)
    raise TypeError(f"not JSON serialisable: {type(o)}")


def r(x, nd: int = 2):
    """Round floats for reports; pass other things through."""
    if x is None:
        return None
    try:
        if math.isnan(x):
            return None
    except TypeError:
        return x
    return round(float(x), nd)


def md_table(headers: list[str], rows: list[list]) -> str:
    def cell(v):
        s = "" if v is None else str(v)
        return s.replace("|", "\\|").replace("\n", " ")
    out = ["| " + " | ".join(headers) + " |", "|" + "|".join("---" for _ in headers) + "|"]
    out += ["| " + " | ".join(cell(v) for v in row) + " |" for row in rows]
    return "\n".join(out)


def nearest(sorted_vals, x):
    """Index and value in sorted_vals closest to x (None if empty)."""
    import bisect
    if not sorted_vals:
        return None, None
    i = bisect.bisect_left(sorted_vals, x)
    best = None
    for j in (i - 1, i):
        if 0 <= j < len(sorted_vals):
            if best is None or abs(sorted_vals[j] - x) < abs(sorted_vals[best] - x):
                best = j
    return best, sorted_vals[best]
