"""Get the video: download a link with yt-dlp, or take a local file. Also ffprobe."""
from __future__ import annotations

import json
import re
import shutil
import subprocess
import sys
from dataclasses import dataclass, field
from datetime import date
from fractions import Fraction
from pathlib import Path
from urllib.parse import urlparse

from .common import log, parse_rate, run, which

LOGIN_HINTS = (
    "login", "log in", "sign in", "cookies", "private", "confirm your age", "age-restricted",
    "age restricted", "members-only", "requires authentication", "not available without",
    "rate-limit reached or login required", "inappropriate for some users",
)

PLATFORMS = {
    "youtube": "youtube", "youtu": "youtube", "tiktok": "tiktok", "instagram": "instagram",
    "twitter": "x", "x": "x", "vimeo": "vimeo", "reddit": "reddit", "facebook": "facebook",
    "fb": "facebook", "twitch": "twitch", "linkedin": "linkedin", "dailymotion": "dailymotion",
    "bilibili": "bilibili", "snapchat": "snapchat", "pinterest": "pinterest", "threads": "threads",
}


class DownloadError(Exception):
    def __init__(self, status: str, reason: str, fix: str, exit_code: int):
        super().__init__(reason)
        self.status, self.reason, self.fix, self.exit_code = status, reason, fix, exit_code


@dataclass
class Source:
    path: Path                      # local video file
    url: str | None
    platform: str
    title: str
    info: dict = field(default_factory=dict)   # yt-dlp info (trimmed)
    thumbnail: Path | None = None
    downloaded: bool = False


def is_url(s: str) -> bool:
    return bool(re.match(r"^[a-z][a-z0-9+.-]*://", s, re.I))


def platform_of(url: str, extractor: str | None = None) -> str:
    if extractor:
        e = extractor.lower()
        for k, v in PLATFORMS.items():
            if e.startswith(k):
                return v
        return re.sub(r"[^a-z0-9]+", "", e)[:16] or "web"
    host = (urlparse(url).hostname or "").lower().removeprefix("www.").removeprefix("m.")
    first = host.split(".")[0]
    return PLATFORMS.get(first, first or "web")


def local_source(path: str) -> Source:
    p = Path(path).expanduser().resolve()
    if not p.exists():
        raise DownloadError("not_found", f"no such file: {p}", "Check the path and try again.", 2)
    return Source(path=p, url=None, platform="local", title=p.stem)


# --------------------------------------------------------------------------- yt-dlp
def _ydl_opts(workdir: Path, cookies_browser: str | None, impersonate: bool) -> dict:
    opts = {
        "outtmpl": str(workdir / "video.%(ext)s"),
        "format": "bv*[height<=1080]+ba/b[height<=1080]/bv*+ba/b",
        "merge_output_format": "mp4",
        "writethumbnail": True,
        "noplaylist": True,
        "quiet": True,
        "no_warnings": True,
        "noprogress": True,
        "retries": 3,
        "socket_timeout": 30,
        "postprocessors": [{"key": "FFmpegThumbnailsConvertor", "format": "jpg"}],
        "logger": _QuietLogger(),
    }
    if cookies_browser:
        opts["cookiesfrombrowser"] = (cookies_browser,)
    if impersonate:
        try:
            from yt_dlp.networking.impersonate import ImpersonateTarget
            opts["impersonate"] = ImpersonateTarget()  # any available target
        except Exception:  # older yt-dlp or no curl_cffi
            pass
    return opts


class _QuietLogger:
    def debug(self, msg):
        pass

    def info(self, msg):
        pass

    def warning(self, msg):
        pass

    def error(self, msg):
        log(f"yt-dlp: {msg[:300]}")


def _looks_like_login(msg: str) -> bool:
    m = msg.lower()
    return any(h in m for h in LOGIN_HINTS)


def _try_module(url: str, workdir: Path, cookies: str | None, impersonate: bool) -> dict:
    import yt_dlp
    with yt_dlp.YoutubeDL(_ydl_opts(workdir, cookies, impersonate)) as ydl:
        info = ydl.extract_info(url, download=True)
        if info and info.get("_type") == "playlist" and info.get("entries"):
            info = next(e for e in info["entries"] if e)
        return ydl.sanitize_info(info)


def _try_latest_cli(url: str, workdir: Path, cookies: str | None) -> dict:
    """Last resort: the newest yt-dlp release through uvx (sites change faster than pins)."""
    uvx = which("uvx")
    if not uvx:
        raise RuntimeError("uvx not available for the newest yt-dlp")
    cmd = [uvx, "--from", "yt-dlp[default,curl-cffi]@latest", "yt-dlp", "--no-playlist",
           "-f", "bv*[height<=1080]+ba/b[height<=1080]/bv*+ba/b", "--merge-output-format", "mp4",
           "--write-thumbnail", "--convert-thumbnails", "jpg", "--write-info-json",
           "--impersonate", "", "-o", str(workdir / "video.%(ext)s"), url]
    if cookies:
        cmd[4:4] = ["--cookies-from-browser", cookies]  # after the "yt-dlp" program name
    res = subprocess.run(cmd, capture_output=True, text=True)
    if res.returncode != 0:
        raise RuntimeError(res.stderr[-1500:])
    info_file = workdir / "video.info.json"
    return json.loads(info_file.read_text()) if info_file.exists() else {}


def download(url: str, workdir: Path, cookies_browser: str | None = None) -> Source:
    workdir.mkdir(parents=True, exist_ok=True)
    errors: list[str] = []
    info = None
    attempts = [("yt-dlp", lambda: _try_module(url, workdir, cookies_browser, False)),
                ("yt-dlp + browser impersonation", lambda: _try_module(url, workdir, cookies_browser, True)),
                ("newest yt-dlp", lambda: _try_latest_cli(url, workdir, cookies_browser))]
    for name, fn in attempts:
        log(f"downloading with {name} ...")
        try:
            info = fn()
            if _find_video(workdir):
                break
            errors.append(f"{name}: finished but no video file appeared")
        except Exception as e:  # noqa: BLE001 - yt-dlp raises many kinds
            msg = str(e).strip().splitlines()[-1] if str(e).strip() else type(e).__name__
            errors.append(f"{name}: {msg[:400]}")
            log(f"  failed: {msg[:200]}")
            if _looks_like_login(str(e)) and not cookies_browser:
                raise DownloadError(
                    "login_required", msg[:400],
                    "This video only downloads when logged in. Ask the user for permission, then rerun "
                    "with --cookies-from-browser chrome (or their browser: firefox, safari, edge, brave).", 3)
    video = _find_video(workdir)
    if not video:
        joined = " | ".join(errors)
        if _looks_like_login(joined):
            raise DownloadError("login_required", joined[:600],
                                "Rerun with --cookies-from-browser <browser> after the user agrees, "
                                "or have the user download the file and pass its path.", 3)
        raise DownloadError("download_failed", joined[:600],
                            "All download attempts failed. Ask the user to download the video another "
                            "way (screen recording, the site's own download button) and pass the file path. "
                            "See references/downloading.md.", 2)
    info = info or {}
    thumb = next((p for p in workdir.glob("video*.jpg")), None)
    platform = platform_of(url, info.get("extractor_key") or info.get("extractor"))
    return Source(path=video, url=url, platform=platform, title=info.get("title") or "video",
                  info=trim_info(info), thumbnail=thumb, downloaded=True)


def _find_video(workdir: Path) -> Path | None:
    vids = [p for p in workdir.glob("video.*")
            if p.suffix.lower() in (".mp4", ".mkv", ".webm", ".mov", ".m4v", ".flv")
            and not p.name.endswith(".part")]
    return max(vids, key=lambda p: p.stat().st_size) if vids else None


KEEP_KEYS = (
    "id", "title", "description", "uploader", "uploader_id", "channel", "channel_id",
    "channel_follower_count", "view_count", "like_count", "comment_count", "repost_count",
    "save_count", "upload_date", "timestamp", "duration", "tags", "categories", "webpage_url",
    "extractor_key", "heatmap", "chapters", "track", "artist", "width", "height", "fps",
    "age_limit", "live_status", "language", "concurrent_view_count", "average_rating",
)


def trim_info(info: dict) -> dict:
    out = {k: info.get(k) for k in KEEP_KEYS if info.get(k) is not None}
    if isinstance(out.get("description"), str):
        out["description"] = out["description"][:1500]
    return out


# --------------------------------------------------------------------------- ffprobe
@dataclass
class Probe:
    width: int
    height: int
    fps: float
    fps_rational: str
    duration: float
    has_audio: bool
    vcodec: str
    acodec: str | None
    pix_fmt: str
    bitrate: int | None
    sample_rate: int | None
    channels: int | None
    rotation: int = 0

    @property
    def aspect(self) -> float:
        return self.width / self.height if self.height else 1.0

    @property
    def aspect_label(self) -> str:
        a = self.aspect
        for name, val in (("16:9", 16 / 9), ("9:16", 9 / 16), ("1:1", 1.0), ("4:5", 0.8), ("4:3", 4 / 3),
                          ("3:4", 0.75), ("21:9", 21 / 9), ("2.39:1", 2.39), ("1.85:1", 1.85), ("2:3", 2 / 3)):
            if abs(a - val) / val < 0.025:
                return name
        return f"{a:.3f}:1"

    def as_dict(self) -> dict:
        return {"width": self.width, "height": self.height, "fps": round(self.fps, 3),
                "fps_rational": self.fps_rational, "duration": round(self.duration, 3),
                "aspect": self.aspect_label, "has_audio": self.has_audio, "vcodec": self.vcodec,
                "acodec": self.acodec, "pix_fmt": self.pix_fmt, "bitrate": self.bitrate,
                "sample_rate": self.sample_rate, "channels": self.channels, "rotation": self.rotation}


def probe(path: Path) -> Probe:
    if not which("ffprobe"):
        raise RuntimeError("ffprobe not found: install ffmpeg (run scripts/doctor.py)")
    res = run(["ffprobe", "-v", "error", "-show_streams", "-show_format", "-of", "json", str(path)])
    data = json.loads(res.stdout)
    streams = data.get("streams", [])
    v = next((s for s in streams if s.get("codec_type") == "video"
              and not (s.get("disposition") or {}).get("attached_pic")), None)
    if v is None:
        raise RuntimeError(f"no video stream in {path.name}")
    a = next((s for s in streams if s.get("codec_type") == "audio"), None)
    rate = parse_rate(v.get("avg_frame_rate")) or parse_rate(v.get("r_frame_rate")) or Fraction(30)
    if rate > 240:  # broken metadata
        rate = parse_rate(v.get("r_frame_rate")) or Fraction(30)
    rate = rate.limit_denominator(1001)
    w, h = int(v.get("width") or 0), int(v.get("height") or 0)
    rot = 0
    for sd in v.get("side_data_list") or []:
        if "rotation" in sd:
            rot = int(sd["rotation"])
    rot = int((v.get("tags") or {}).get("rotate", rot))
    if abs(rot) % 180 == 90:
        w, h = h, w
    sar = parse_rate((v.get("sample_aspect_ratio") or "1:1").replace(":", "/"))
    if sar and sar != 1:
        w = int(round(w * sar))
    dur = float(data.get("format", {}).get("duration") or v.get("duration") or 0)
    br = data.get("format", {}).get("bit_rate")
    return Probe(width=w, height=h, fps=float(rate), fps_rational=f"{rate.numerator}/{rate.denominator}",
                 duration=dur, has_audio=a is not None, vcodec=v.get("codec_name", "?"),
                 acodec=a.get("codec_name") if a else None, pix_fmt=v.get("pix_fmt", "?"),
                 bitrate=int(br) if br else None,
                 sample_rate=int(a["sample_rate"]) if a and a.get("sample_rate") else None,
                 channels=int(a["channels"]) if a and a.get("channels") else None, rotation=rot)


def out_folder(base: Path, src: Source, today: date | None = None) -> Path:
    from .common import slugify
    today = today or date.today()
    name = f"{today.isoformat()}-{src.platform}-{slugify(src.title, 40)}"
    folder = base / name
    i = 2
    while folder.exists() and any(folder.iterdir()):
        folder = base / f"{name}-{i}"
        i += 1
    return folder


def cleanup_download(src: Source) -> None:
    if src.downloaded:
        shutil.rmtree(src.path.parent, ignore_errors=True)


if __name__ == "__main__":  # tiny manual check
    print(probe(Path(sys.argv[1])).as_dict())
