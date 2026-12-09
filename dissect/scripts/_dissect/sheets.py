"""Labelled contact sheets. Every tile carries its shot, time and frame: S3 0:04.2 f126."""
from __future__ import annotations

import io
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

BG = (16, 16, 18)
FG = (235, 235, 235)
ACCENT = (255, 64, 64)
FONT_PATHS = (
    "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
    "/usr/share/fonts/dejavu/DejaVuSans-Bold.ttf",
    "/System/Library/Fonts/Supplemental/Arial Bold.ttf",
    "/Library/Fonts/Arial Bold.ttf",
    "/System/Library/Fonts/Helvetica.ttc",
    "C:/Windows/Fonts/arialbd.ttf",
)


def font(size: int):
    for p in FONT_PATHS:
        if Path(p).exists():
            try:
                return ImageFont.truetype(p, size)
            except OSError:
                continue
    try:
        return ImageFont.load_default(size=size)
    except TypeError:  # Pillow < 10.1
        return ImageFont.load_default()


def tile(jpeg: bytes, width: int, label: str, *, outline: bool = False, dim: bool = False) -> Image.Image:
    img = Image.open(io.BytesIO(jpeg)).convert("RGB")
    h = round(img.height * width / img.width)
    img = img.resize((width, h), Image.LANCZOS)
    if dim:
        img = Image.blend(img, Image.new("RGB", img.size, BG), 0.35)
    bar = max(16, width // 11)
    canvas = Image.new("RGB", (width, h + bar), BG)
    canvas.paste(img, (0, 0))
    d = ImageDraw.Draw(canvas)
    d.text((4, h + 1), label, fill=ACCENT if outline else FG, font=font(bar - 4))
    if outline:
        t = max(3, width // 60)
        for k in range(t):
            d.rectangle([k, k, width - 1 - k, h - 1 - k], outline=ACCENT)
    return canvas


def grid(tiles: list[Image.Image], cols: int, title: str | None = None, gap: int = 4) -> Image.Image:
    if not tiles:
        return Image.new("RGB", (64, 64), BG)
    tw, th = tiles[0].size
    rows = (len(tiles) + cols - 1) // cols
    title_h = max(24, tw // 9) if title else 0
    W = cols * tw + (cols + 1) * gap
    H = title_h + rows * th + (rows + 1) * gap
    sheet = Image.new("RGB", (W, H), BG)
    if title:
        ImageDraw.Draw(sheet).text((gap + 2, 3), title, fill=FG, font=font(title_h - 8))
    for i, t in enumerate(tiles):
        r, c = divmod(i, cols)
        sheet.paste(t, (gap + c * (tw + gap), title_h + gap + r * (th + gap)))
    return sheet


def stack(sheets: list[Image.Image], gap: int = 8) -> Image.Image:
    W = max(s.width for s in sheets)
    H = sum(s.height for s in sheets) + gap * (len(sheets) - 1)
    out = Image.new("RGB", (W, H), BG)
    y = 0
    for s in sheets:
        out.paste(s, (0, y))
        y += s.height + gap
    return out


def save(img: Image.Image, path: Path, max_side: int = 2400) -> Path:
    path.parent.mkdir(parents=True, exist_ok=True)
    if max(img.size) > max_side:
        s = max_side / max(img.size)
        img = img.resize((round(img.width * s), round(img.height * s)), Image.LANCZOS)
    img.save(path, "JPEG", quality=86, optimize=True)
    return path
