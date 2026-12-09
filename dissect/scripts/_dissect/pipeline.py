"""The measure command: source -> folder with facts.md, measured.md, data/timeline.json and sheets."""
from __future__ import annotations

import json
import shutil
from dataclasses import dataclass
from pathlib import Path

import numpy as np

from . import audio, color, cuts, fetch, frames, motion, ocr, report, sheets, speech
from .common import log, slugify, tc

DEPTH = {
    "quick": {"shot_tiles": 36, "timeline_tiles": 48, "transitions": 12, "ocr_step": 1.0,
              "hook_s": 3.0, "hook_step": 0.25},
    "standard": {"shot_tiles": 72, "timeline_tiles": 72, "transitions": 30, "ocr_step": 0.5,
                 "hook_s": 3.0, "hook_step": 0.25},
    "deep": {"shot_tiles": 150, "timeline_tiles": 120, "transitions": 60, "ocr_step": 0.25,
             "hook_s": 5.0, "hook_step": 1 / 6},
}
OCR_MAX_SAMPLES = 360
STRIP = 14


@dataclass
class Opts:
    depth: str = "standard"
    out: Path | None = None
    max_minutes: float | None = None
    timeline_minutes: float = 10.0
    no_timeline: bool = False
    lang: str | None = None
    cookies_from_browser: str | None = None
    keep_video: bool = False
    no_ocr: bool = False
    no_speech: bool = False


def _label(shots, k: int) -> str:
    for s in shots:
        if s.start <= k <= s.end:
            suffix = ""
            for c in s.changes:
                if k > c.end:
                    suffix = "?" if c.kind in ("change?", "flash") else "+"
            return f"S{s.n}{suffix}"
    return "S?"


def measure(target: str, opts: Opts, base_out: Path) -> dict:
    cfg = DEPTH[opts.depth]
    # 1) source ---------------------------------------------------------------
    if fetch.is_url(target):
        work = base_out / ".download-tmp"
        if work.exists():
            shutil.rmtree(work, ignore_errors=True)
        src = fetch.download(target, work, opts.cookies_from_browser)
    else:
        src = fetch.local_source(target)
    folder = opts.out or fetch.out_folder(base_out, src)
    folder.mkdir(parents=True, exist_ok=True)
    (folder / "sheets").mkdir(exist_ok=True)
    (folder / "data").mkdir(exist_ok=True)
    log(f"output folder: {folder}")

    pr = fetch.probe(src.path)
    max_s = opts.max_minutes * 60 if opts.max_minutes else None
    dur = min(pr.duration, max_s) if max_s else pr.duration
    tl_s = None if opts.no_timeline else min(dur, opts.timeline_minutes * 60)
    log(f"video {pr.width}x{pr.height} {pr.fps:.3f} fps {dur:.1f} s ({pr.aspect_label}); depth {opts.depth}")
    notes: list[str] = []
    if max_s and pr.duration > max_s:
        notes.append(f"Only the first {opts.max_minutes:g} min of {pr.duration / 60:.1f} min were analysed.")

    # 2) pass 1 ---------------------------------------------------------------
    log("pass 1: measuring every frame ...")
    feats = frames.analyse(src.path, pr, max_seconds=max_s, motion_seconds=tl_s or dur)
    fps = feats.fps
    n = feats.n
    bounds, changes, _sig = cuts.detect(feats)
    shots = cuts.build_shots(feats, bounds, changes)
    log(f"  {len(shots)} shots, {len(bounds)} boundaries, {len(changes)} changes inside shots")

    # 3) frames to grab ---------------------------------------------------------
    want: set[int] = set()
    hook = [min(n - 1, int(round(t * fps))) for t in np.arange(0, min(cfg["hook_s"], dur) + 1e-6, cfg["hook_step"])]
    want.update(hook)
    shot_tiles: list[tuple[int, str]] = []
    for s in shots:
        shot_tiles.append((s.mid, f"S{s.n}"))
        for c in s.changes:
            k = min(s.end, c.end + 2)
            shot_tiles.append((k, f"S{s.n}{'?' if c.kind in ('change?', 'flash') else '+'}"))
    shot_tiles.sort()
    if len(shot_tiles) > cfg["shot_tiles"]:
        keep = np.linspace(0, len(shot_tiles) - 1, cfg["shot_tiles"]).astype(int)
        notes.append(f"Shot sheet shows {cfg['shot_tiles']} of {len(shot_tiles)} shot frames (evenly spread); "
                     "rerun with --depth deep for more.")
        shot_tiles = [shot_tiles[i] for i in sorted(set(keep))]
    want.update(k for k, _ in shot_tiles)
    for s in shots:
        want.update((s.clean_start, s.clean_end))
    events = [("T", b) for b in bounds] + [("C", c) for c in changes]
    events.sort(key=lambda e: (e[1].start if e[0] == "T" else e[1].frame))
    if len(events) > cfg["transitions"]:
        ranked = sorted(events, key=lambda e: (e[0] == "T" and e[1].kind == "cut", -(e[1].confidence)))
        events = sorted(ranked[:cfg["transitions"]], key=lambda e: (e[1].start if e[0] == "T" else e[1].frame))
        notes.append(f"Transition strips cover {cfg['transitions']} of {len(bounds) + len(changes)} boundaries and "
                     "changes (gradual ones first); --depth deep shows more.")
    strips = []
    for kind, ev in events:
        a, b = (ev.start, ev.end) if kind == "T" else (ev.frame, ev.end)
        length = b - a + 1
        if length <= STRIP - 4:
            first = max(0, a - (STRIP - length) // 2)
            fr = list(range(first, min(n, first + STRIP)))
        else:
            fr = sorted(set(np.linspace(max(0, a - 2), min(n - 1, b + 2), STRIP).astype(int).tolist()))
        strips.append((kind, ev, fr, a, b))
        want.update(fr)
    timeline_frames = []
    if tl_s:
        tl_n = min(int(tl_s * fps), n)
        timeline_frames = sorted(set(np.linspace(0, tl_n - 1, cfg["timeline_tiles"]).astype(int).tolist()))
        want.update(timeline_frames)
    ocr_frames = []
    if not opts.no_ocr and ocr.engine():
        span = tl_s or dur
        step = cfg["ocr_step"]
        if span / step > OCR_MAX_SAMPLES:
            step = span / OCR_MAX_SAMPLES
            notes.append(f"Text was read every {step:.2f} s (long film).")
        ocr_frames = sorted({min(n - 1, int(round(t * fps))) for t in np.arange(0, span, step)})
        want.update(ocr_frames)
    heat_frames = []
    heat = src.info.get("heatmap") or []
    if heat:
        peaks = sorted(heat, key=lambda h: -h.get("value", 0))
        chosen = []
        for h in peaks:
            mid = (h["start_time"] + h["end_time"]) / 2
            if all(abs(mid - c) > 0.06 * dur for c in chosen):
                chosen.append(mid)
            if len(chosen) == 4:
                break
        for mid in sorted(chosen):
            for dt in (-1.5, -0.5, 0.5, 1.5):
                k = int(round((mid + dt) * fps))
                if 0 <= k < n:
                    heat_frames.append(k)
        want.update(heat_frames)

    # 4) pass 2 -----------------------------------------------------------------
    log(f"pass 2: grabbing {len(want)} frames for sheets ...")
    imgs = frames.grab(src.path, pr, sorted(want), max_seconds=max_s)

    # 5) camera -----------------------------------------------------------------
    out_wh = motion.output_size(pr.width, pr.height)
    cams = {}
    for s in shots:
        skip = [(c.frame, c.end) for c in s.changes]
        direct = None
        if not skip and s.clean_end - s.clean_start >= 4 and s.clean_start in imgs and s.clean_end in imgs:
            direct = motion.register(imgs[s.clean_start], imgs[s.clean_end])
        cams[s.n] = motion.camera(feats, s.clean_start, s.clean_end, skip, out_wh, direct)

    # 6) palette ----------------------------------------------------------------
    pal = color.analyse({s.n: imgs[s.mid] for s in shots if s.mid in imgs})

    # 7) text -------------------------------------------------------------------
    text_reads, ocr_engine = [], None
    if ocr_frames:
        ocr_engine, results = ocr.read_frames({k: imgs[k] for k in ocr_frames if k in imgs}, opts.lang)
        step_f = max(1, int(round(cfg["ocr_step"] * fps)))
        text_reads = ocr.track(results, fps, step_f)
        log(f"  {len(text_reads)} text reads")
    elif not opts.no_ocr:
        notes.append("No text reader found (Apple Vision on macOS or tesseract): on-screen text was not read. "
                     "Read it from the sheets.")

    # 8) sound ------------------------------------------------------------------
    sound, loud = {}, {}
    wav = folder / "data" / ".audio22k.wav"
    wav16 = folder / "data" / ".audio16k.wav"
    if pr.has_audio:
        log("measuring sound ...")
        if audio.extract_wav(src.path, wav, 22050, max_s):
            loud = audio.loudness(src.path, max_s)
            cut_frames = [b.pivot for b in bounds if 0 < b.pivot < n - 1]
            try:
                sound = audio.analyse(wav, fps, cut_frames)
            except Exception as e:  # noqa: BLE001
                sound = {"error": f"sound analysis failed: {e}"}
                notes.append(sound["error"])
    else:
        notes.append("The video has no audio track.")

    # 9) speech -----------------------------------------------------------------
    sp = {}
    if pr.has_audio and not opts.no_speech and audio.extract_wav(src.path, wav16, 16000, max_s):
        sp = speech.transcribe(wav16, opts.depth, opts.lang)
        if sp.get("error"):
            notes.append(f"Transcript missing: {sp['error']}")
        words = sp.get("words") or []
        sp["pace"] = speech.pace(words, dur)
        try:
            sp["voice"] = speech.voice(wav, words) if words else {"note": "no words, voice not profiled"}
        except Exception as e:  # noqa: BLE001
            sp["voice"] = {"error": str(e)[:200]}
    for p in (wav, wav16):
        p.unlink(missing_ok=True)

    # 10) sheets ----------------------------------------------------------------
    log("drawing sheets ...")
    portrait = pr.height > pr.width
    sheet_paths: list[Path] = []

    def lab(k):
        return f"{_label(shots, k)} {tc(k / fps)} f{k}"

    tw = 220 if portrait else 360
    tiles = [sheets.tile(imgs[k], tw, lab(k)) for k in hook if k in imgs]
    sheet_paths.append(sheets.save(sheets.grid(tiles, 7 if portrait else 5,
                                               f"Hook: first {min(cfg['hook_s'], dur):g} s every "
                                               f"{cfg['hook_step']:.2f} s"), folder / "sheets" / "hook.jpg"))
    per = 24
    for i in range(0, len(shot_tiles), per):
        chunk = shot_tiles[i:i + per]
        tiles = [sheets.tile(imgs[k], tw, f"{name} {tc(k / fps)} f{k}") for k, name in chunk if k in imgs]
        name = "shots.jpg" if len(shot_tiles) <= per else f"shots-{i // per + 1}.jpg"
        sheet_paths.append(sheets.save(sheets.grid(tiles, 6 if portrait else 4,
                                                   "One frame per shot. S7+ after a change in S7, S7? uncertain"),
                                       folder / "sheets" / name))
    rows = []
    stw = 110 if portrait else 150
    t_index = {id(b): i + 1 for i, b in enumerate(bounds)}
    for kind, ev, fr, a, b in strips:
        if kind == "T":
            i = t_index[id(ev)]
            s_from = _label(shots, max(0, ev.pivot - 1)).rstrip("+?")
            s_to = _label(shots, ev.pivot).rstrip("+?")
            title = (f"T{i} {s_from}->{s_to} {ev.kind} {ev.length} f (f{a}-f{b}, {tc(a / fps)}) "
                     f"conf {ev.confidence:.2f}")
        else:
            title = f"{_label(shots, a)} change inside shot: {ev.kind} f{a}-f{b} ({tc(a / fps)}) conf {ev.confidence:.2f}"
        if len(fr) == STRIP and fr[-1] - fr[0] + 1 > STRIP:
            title += f"  [every {(fr[-1] - fr[0]) / (STRIP - 1):.1f} f]"
        tl = [sheets.tile(imgs[k], stw, f"f{k}", outline=(a <= k <= b)) for k in fr if k in imgs]
        rows.append(sheets.grid(tl, STRIP, title, gap=2))
    for i in range(0, len(rows), 6):
        sheet_paths.append(sheets.save(sheets.stack(rows[i:i + 6]),
                                       folder / "sheets" / f"transitions-{i // 6 + 1}.jpg", max_side=2800))
    if timeline_frames:
        for i in range(0, len(timeline_frames), 24):
            chunk = timeline_frames[i:i + 24]
            tiles = [sheets.tile(imgs[k], tw, lab(k)) for k in chunk if k in imgs]
            step_s = (timeline_frames[1] - timeline_frames[0]) / fps if len(timeline_frames) > 1 else 0
            sheet_paths.append(sheets.save(sheets.grid(tiles, 8 if portrait else 6,
                                                       f"Timeline every {step_s:.2f} s"),
                                           folder / "sheets" / f"timeline-{i // 24 + 1}.jpg"))
    if heat_frames:
        tiles = [sheets.tile(imgs[k], tw, lab(k)) for k in heat_frames if k in imgs]
        sheet_paths.append(sheets.save(sheets.grid(tiles, 4, "Most replayed moments (YouTube heatmap peaks)"),
                                       folder / "sheets" / "most-replayed.jpg"))
    cover = folder / "sheets" / "cover.jpg"
    if src.thumbnail and src.thumbnail.exists():
        from PIL import Image
        Image.open(src.thumbnail).convert("RGB").save(cover, "JPEG", quality=88)
    elif shots and shots[0].mid in imgs:
        cover.write_bytes(imgs[shots[0].mid])
    if cover.exists():
        sheet_paths.append(cover)

    # 11) reports ---------------------------------------------------------------
    ctx = report.Context(src=src, probe=pr, feats=feats, shots=shots, bounds=bounds, changes=changes,
                         cams=cams, palette=pal, text=text_reads, ocr_engine=ocr_engine, loud=loud,
                         sound=sound, speech=sp, sheets=[p.relative_to(folder) for p in sheet_paths],
                         strips=[(k, e, a, b) for k, e, _fr, a, b in strips], notes=notes, depth=opts.depth,
                         analysed_s=dur, timeline_s=tl_s, out_wh=out_wh, folder=folder)
    facts_path, measured_path, tl_path = report.write_all(ctx)
    slug = slugify(src.title, 40)
    draft = folder / f"{slug}.blueprint.draft.md"
    (folder / "data" / "source.json").write_text(json.dumps(
        {"url": src.url, "platform": src.platform, "title": src.title, "slug": slug, "depth": opts.depth,
         "probe": pr.as_dict(), "info": src.info}, indent=1, ensure_ascii=False))

    if src.downloaded:
        if opts.keep_video:
            dest = folder / f"video{src.path.suffix}"
            shutil.move(str(src.path), dest)
            log(f"kept the video at {dest}")
        fetch.cleanup_download(src)
    log("done")
    return {
        "status": "ok",
        "folder": str(folder),
        "facts": str(facts_path),
        "measured": str(measured_path),
        "timeline": str(tl_path) if tl_path else None,
        "sheets_in_reading_order": [str(folder / p) for p in ctx.sheets],
        "draft": str(draft),
        "template": str(Path(__file__).resolve().parents[2] / "assets" / "blueprint-template.md"),
        "shots": len(shots),
        "boundaries": len(bounds),
        "notes": notes,
    }
