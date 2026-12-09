"""On-screen text: Apple Vision on macOS, tesseract elsewhere. Lines with boxes, tracked over time."""
from __future__ import annotations

import csv
import difflib
import io
import os
import re
import subprocess
import sys
import tempfile
from concurrent.futures import ThreadPoolExecutor

from .common import log, which

DESCENDERS = set("gjpqy")


def engine() -> str | None:
    if sys.platform == "darwin":
        try:
            import Vision  # noqa: F401
            return "apple-vision"
        except Exception:  # noqa: BLE001
            pass
    if which("tesseract"):
        return "tesseract"
    return None


def _cap_estimate(text: str, box_h: float, eng: str) -> float:
    """Rough cap height from a line box height (both as fractions of frame height)."""
    if eng == "apple-vision":
        return box_h * 0.68
    has_desc = any(c in DESCENDERS for c in text)
    return box_h * (0.74 if has_desc else 0.95)


def _vision(jpeg: bytes) -> list[dict]:
    import Vision
    from Foundation import NSData

    data = NSData.dataWithBytes_length_(jpeg, len(jpeg))
    req = Vision.VNRecognizeTextRequest.alloc().init()
    req.setRecognitionLevel_(Vision.VNRequestTextRecognitionLevelAccurate)
    req.setUsesLanguageCorrection_(True)
    handler = Vision.VNImageRequestHandler.alloc().initWithData_options_(data, None)
    handler.performRequests_error_([req], None)
    out = []
    for obs in req.results() or []:
        cands = obs.topCandidates_(1)
        if not cands:
            continue
        c = cands[0]
        bb = obs.boundingBox()
        try:
            x, y, w, h = bb.origin.x, bb.origin.y, bb.size.width, bb.size.height
        except AttributeError:
            (x, y), (w, h) = bb
        out.append({"text": str(c.string()), "conf": round(float(c.confidence()), 2),
                    "box": [round(x, 4), round(1 - y - h, 4), round(w, 4), round(h, 4)]})
    return out


def _tesseract(jpeg: bytes, lang: str) -> list[dict]:
    with tempfile.NamedTemporaryFile(suffix=".jpg", delete=False) as fh:
        fh.write(jpeg)
        name = fh.name
    try:
        res = subprocess.run(["tesseract", name, "stdout", "--psm", "11", "-l", lang, "tsv"],
                             capture_output=True, text=True, timeout=60)
    finally:
        os.unlink(name)
    if res.returncode != 0:
        return []
    from PIL import Image
    W, H = Image.open(io.BytesIO(jpeg)).size
    lines: dict[tuple, list] = {}
    for row in csv.DictReader(io.StringIO(res.stdout), delimiter="\t", quoting=csv.QUOTE_NONE):
        txt = (row.get("text") or "").strip()
        try:
            conf = float(row.get("conf", -1))
        except ValueError:
            continue
        if not txt or conf < 55 or not re.search(r"[A-Za-z0-9]", txt):
            continue
        key = (row["block_num"], row["par_num"], row["line_num"])
        lines.setdefault(key, []).append((int(row["left"]), int(row["top"]), int(row["width"]),
                                          int(row["height"]), conf, txt))
    out = []
    for words in lines.values():
        x0 = min(w[0] for w in words)
        y0 = min(w[1] for w in words)
        x1 = max(w[0] + w[2] for w in words)
        y1 = max(w[1] + w[3] for w in words)
        hs = sorted(w[3] for w in words)
        text = " ".join(w[5] for w in words)
        if len(text) < 2:
            continue
        out.append({"text": text, "conf": round(sum(w[4] for w in words) / len(words) / 100, 2),
                    "box": [round(x0 / W, 4), round(y0 / H, 4), round((x1 - x0) / W, 4), round((y1 - y0) / H, 4)],
                    "word_h": round(hs[len(hs) // 2] / H, 4)})
    return out


def read_frames(frames: dict[int, bytes], lang: str | None) -> tuple[str | None, dict[int, list[dict]]]:
    eng = engine()
    if not eng:
        return None, {}
    tess_lang = {"en": "eng", "es": "spa", "pt": "por", "fr": "fra", "de": "deu", "it": "ita",
                 "hi": "hin", "ja": "jpn", "ko": "kor", "zh": "chi_sim"}.get(lang or "en", "eng")
    if eng == "tesseract":
        avail = subprocess.run(["tesseract", "--list-langs"], capture_output=True, text=True).stdout
        if tess_lang not in avail:
            tess_lang = "eng"
    log(f"reading on-screen text in {len(frames)} frames with {eng} ...")
    keys = sorted(frames)

    def work(k):
        try:
            return k, (_vision(frames[k]) if eng == "apple-vision" else _tesseract(frames[k], tess_lang))
        except Exception:  # noqa: BLE001
            return k, []

    workers = 1 if eng == "apple-vision" else max(1, (os.cpu_count() or 2))
    with ThreadPoolExecutor(workers) as ex:
        results = dict(ex.map(work, keys))
    for k, lines in results.items():
        for ln in lines:
            h = ln.get("word_h") or ln["box"][3]
            ln["cap_est"] = round(_cap_estimate(ln["text"], h, eng), 4)
    return eng, results


def _norm(s: str) -> str:
    return re.sub(r"[^a-z0-9 ]+", "", s.lower()).strip()


def track(results: dict[int, list[dict]], fps: float, step_frames: int) -> list[dict]:
    """Join the same line across consecutive samples into reads with in/out frames."""
    reads: list[dict] = []
    open_reads: list[dict] = []
    for k in sorted(results):
        next_open = []
        for ln in results[k]:
            key = _norm(ln["text"])
            if len(key) < 2:
                continue
            match = None
            for rd in open_reads:
                if rd in next_open:
                    continue
                same = difflib.SequenceMatcher(None, rd["key"], key).ratio() >= 0.8
                bx, rb = ln["box"], rd["box"]
                near = abs((bx[1] + bx[3] / 2) - (rb[1] + rb[3] / 2)) < 0.08
                if same and near:
                    match = rd
                    break
            if match:
                match["end"] = k
                match["samples"] += 1
                match["confs"].append(ln["conf"])
                if len(ln["text"]) > len(match["text"]):
                    match["text"] = ln["text"]
                next_open.append(match)
            else:
                rd = {"key": key, "text": ln["text"], "start": k, "end": k, "box": ln["box"],
                      "cap_est": ln["cap_est"], "samples": 1, "confs": [ln["conf"]]}
                reads.append(rd)
                next_open.append(rd)
        open_reads = next_open
    out = []
    for rd in reads:
        conf = sum(rd["confs"]) / len(rd["confs"])
        if rd["samples"] == 1 and conf < 0.7:
            continue  # one low-confidence glimpse: likely noise
        out.append({"text": rd["text"], "in": rd["start"], "out": rd["end"] + step_frames - 1,
                    "in_t": round(rd["start"] / fps, 2), "out_t": round((rd["end"] + step_frames) / fps, 2),
                    "box": rd["box"], "cap_est": rd["cap_est"], "conf": round(conf, 2), "samples": rd["samples"]})
    return out
