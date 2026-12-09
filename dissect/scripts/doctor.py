#!/usr/bin/env python3
"""Check everything dissect needs and print install commands for what is missing.

    python3 doctor.py [--net] [--json]

Runs on plain Python (no packages needed). Installs nothing: it only tells you what to run.
--net also checks that the model and video hosts can be reached.
"""
from __future__ import annotations

import importlib.util
import json
import platform
import shutil
import subprocess
import sys
import urllib.request

OS = platform.system()  # Darwin, Linux, Windows
PKGS = {  # import name -> pip name
    "numpy": "numpy", "PIL": "pillow", "cv2": "opencv-python-headless", "scipy": "scipy",
    "soundfile": "soundfile", "librosa": "librosa", "faster_whisper": "faster-whisper",
    "parselmouth": "praat-parselmouth", "yt_dlp": "yt-dlp[default,curl-cffi]",
}


def install_hint(tool: str) -> str:
    linux_pm = "sudo apt install -y" if shutil.which("apt") else ("sudo dnf install -y" if shutil.which("dnf") else "sudo <your package manager> install")
    hints = {
        "ffmpeg": {"Darwin": "brew install ffmpeg", "Linux": f"{linux_pm} ffmpeg", "Windows": "winget install Gyan.FFmpeg"},
        "uv": {"Darwin": "brew install uv   (or: curl -LsSf https://astral.sh/uv/install.sh | sh)",
               "Linux": "curl -LsSf https://astral.sh/uv/install.sh | sh",
               "Windows": 'powershell -c "irm https://astral.sh/uv/install.ps1 | iex"'},
        "tesseract": {"Darwin": "brew install tesseract   (optional: Apple Vision is used on macOS)",
                      "Linux": f"{linux_pm} tesseract-ocr", "Windows": "winget install UB-Mannheim.TesseractOCR"},
    }
    return hints[tool].get(OS, hints[tool]["Linux"])


def version(cmd: list[str]) -> str | None:
    try:
        out = subprocess.run(cmd, capture_output=True, text=True, timeout=20)
        line = (out.stdout or out.stderr).strip().splitlines()
        return line[0][:80] if line else "?"
    except (OSError, subprocess.TimeoutExpired):
        return None


def reach(url: str) -> bool:
    try:
        req = urllib.request.Request(url, method="HEAD", headers={"User-Agent": "dissect-doctor"})
        with urllib.request.urlopen(req, timeout=8):
            return True
    except Exception as e:  # noqa: BLE001
        code = getattr(e, "code", None)
        return code is not None and code < 500 and code not in (403, 407)


def main() -> int:
    want_net = "--net" in sys.argv
    as_json = "--json" in sys.argv
    checks = []

    def add(name, ok, detail, fix=None, required=True):
        checks.append({"name": name, "ok": bool(ok), "detail": detail, "fix": fix, "required": required})

    py_ok = sys.version_info >= (3, 10)
    add("python >= 3.10", py_ok, platform.python_version(), None if py_ok else "Install Python 3.10+ (uv can provide one).")
    for tool in ("ffmpeg", "ffprobe"):
        v = version([tool, "-version"]) if shutil.which(tool) else None
        add(tool, v, v or "not found", None if v else install_hint("ffmpeg"))
    uv = shutil.which("uv")
    add("uv", uv, version(["uv", "--version"]) if uv else "not found",
        None if uv else install_hint("uv") + "\n    (without uv: install the Python packages below with pip)")
    if not uv:
        missing = [pip for mod, pip in PKGS.items() if importlib.util.find_spec(mod) is None]
        add("python packages", not missing, "all importable" if not missing else "missing: " + ", ".join(missing),
            None if not missing else f"{sys.executable} -m pip install " + " ".join(f'"{m}"' for m in missing))
    else:
        add("python packages", True, "uv installs them on first run (about 600 MB, one time)", required=False)
    if OS == "Darwin":
        add("text reader", True, "Apple Vision (installed with the packages on first run)", required=False)
    else:
        t = shutil.which("tesseract")
        add("text reader (tesseract)", t, version(["tesseract", "--version"]) if t else "not found: on-screen "
            "text will be read from the sheets by eye instead", None if t else install_hint("tesseract"), required=False)
    du = shutil.disk_usage(".")
    add("disk space", du.free > 3e9, f"{du.free / 1e9:.1f} GB free (models need up to 2 GB)",
        None if du.free > 3e9 else "Free some space: Whisper models need 0.15-1.5 GB.", required=False)
    if want_net:
        for name, url in (("huggingface.co (speech models)", "https://huggingface.co"),
                          ("pypi.org (packages)", "https://pypi.org/simple/"),
                          ("youtube.com (downloads)", "https://www.youtube.com")):
            ok = reach(url)
            add(name, ok, "reachable" if ok else "not reachable",
                None if ok else "Check the network / proxy. Without it that step is skipped.", required=False)

    ready = all(c["ok"] for c in checks if c["required"])
    if as_json:
        print(json.dumps({"ready": ready, "os": OS, "checks": checks}, indent=1))
        return 0 if ready else 1
    for c in checks:
        mark = "ok " if c["ok"] else ("MISSING" if c["required"] else "optional")
        print(f"[{mark:>8}] {c['name']}: {c['detail']}")
        if c["fix"] and not c["ok"]:
            print(f"           fix: {c['fix']}")
    print()
    print("Ready: run  uv run scripts/dissect.py <link or file>" if ready else
          "Not ready: run the fixes above (ask the user before installing anything), then run doctor again.")
    return 0 if ready else 1


if __name__ == "__main__":
    sys.exit(main())
