#!/usr/bin/env python3
# /// script
# requires-python = ">=3.10"
# dependencies = [
#   "numpy>=1.24",
#   "pillow>=10.1",
#   "opencv-python-headless>=4.8",
#   "scipy>=1.10",
#   "soundfile>=0.12",
#   "librosa>=0.10",
#   "faster-whisper>=1.0",
#   "praat-parselmouth>=0.4.3",
#   "yt-dlp[default,curl-cffi]",
#   "pyobjc-framework-Vision; sys_platform == 'darwin'",
# ]
# ///
"""dissect: measure a reference video, assemble a blueprint, check a rebuild.

  uv run dissect.py <link or file> [--depth quick|standard|deep] [--out DIR] [...]
  uv run dissect.py assemble <dissection folder>
  uv run dissect.py check <render.mp4> --ref <dissection folder> [--target x|youtube|tiktok|web] [--json]

stdout carries one JSON summary; progress goes to stderr.
Exit codes: 0 ok, 1 error, 2 download failed, 3 login needed.
"""
from __future__ import annotations

import argparse
import json
import os
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))


def _print(obj) -> None:
    print(json.dumps(obj, indent=1, ensure_ascii=False))


def cmd_measure(argv: list[str]) -> int:
    from _dissect import fetch, pipeline

    ap = argparse.ArgumentParser(prog="dissect.py", description="Measure a reference video frame by frame.")
    ap.add_argument("target", help="link (YouTube, TikTok, Instagram, X, Vimeo, Reddit, ...) or local file")
    ap.add_argument("--depth", choices=("quick", "standard", "deep"), default="standard")
    ap.add_argument("--out", type=Path, help="output folder (default ./dissections/<date>-<platform>-<title>/)")
    ap.add_argument("--max-minutes", type=float, help="analyse only the first N minutes")
    ap.add_argument("--timeline-minutes", type=float, default=10.0,
                    help="frame-level timeline, camera tracking and timeline sheets cover the first N minutes")
    ap.add_argument("--no-timeline", action="store_true",
                    help="skip frame-level timeline detail and timeline sheets (faster)")
    ap.add_argument("--lang", help="speech language code, e.g. en, hi, es, pt (default: detect)")
    ap.add_argument("--cookies-from-browser", metavar="BROWSER",
                    help="let yt-dlp read this browser's cookies (only after the user agrees)")
    ap.add_argument("--keep-video", action="store_true", help="keep the downloaded video in the folder")
    ap.add_argument("--no-ocr", action="store_true", help="skip reading on-screen text")
    ap.add_argument("--no-speech", action="store_true", help="skip transcription")
    a = ap.parse_args(argv)
    opts = pipeline.Opts(depth=a.depth, out=a.out.resolve() if a.out else None, max_minutes=a.max_minutes,
                         timeline_minutes=a.timeline_minutes, no_timeline=a.no_timeline, lang=a.lang,
                         cookies_from_browser=a.cookies_from_browser, keep_video=a.keep_video,
                         no_ocr=a.no_ocr, no_speech=a.no_speech)
    base = Path(os.environ.get("DISSECT_OUT") or "dissections").resolve()
    try:
        summary = pipeline.measure(a.target, opts, base)
    except fetch.DownloadError as e:
        _print({"status": e.status, "reason": e.reason, "fix": e.fix})
        return e.exit_code
    _print(summary)
    return 0


def cmd_assemble(argv: list[str]) -> int:
    from _dissect import assemble

    ap = argparse.ArgumentParser(prog="dissect.py assemble",
                                 description="Paste measured blocks into the blueprint draft and check it.")
    ap.add_argument("folder", type=Path)
    a = ap.parse_args(argv)
    result = assemble.run(a.folder.resolve())
    _print(result)
    return 0 if result.get("status") == "ok" else 1


def cmd_check(argv: list[str]) -> int:
    from _dissect import check

    ap = argparse.ArgumentParser(prog="dissect.py check", description="Score a rebuild against the reference.")
    ap.add_argument("render", type=Path)
    ap.add_argument("--ref", type=Path, required=True, help="the reference's dissection folder")
    ap.add_argument("--target", choices=("x", "youtube", "tiktok", "instagram", "web"), default=None,
                    help="platform loudness target (default: the reference's platform)")
    ap.add_argument("--json", action="store_true", help="print the full result as JSON")
    a = ap.parse_args(argv)
    result = check.run(a.render.resolve(), a.ref.resolve(), a.target)
    if a.json:
        _print(result)
    else:
        print(check.text_report(result))
    return 0 if result.get("status") == "ok" else 1


def main(argv: list[str] | None = None) -> int:
    argv = list(sys.argv[1:] if argv is None else argv)
    if not argv or argv[0] in ("-h", "--help"):
        print(__doc__)
        return 0 if argv else 1
    cmd = {"assemble": cmd_assemble, "check": cmd_check}.get(argv[0])
    try:
        if cmd:
            return cmd(argv[1:])
        return cmd_measure(argv)
    except KeyboardInterrupt:
        return 130
    except Exception as e:  # noqa: BLE001 - one JSON error line beats a traceback for the caller
        import traceback
        traceback.print_exc(file=sys.stderr)
        _print({"status": "error", "reason": f"{type(e).__name__}: {e}"})
        return 1


if __name__ == "__main__":
    sys.exit(main())
