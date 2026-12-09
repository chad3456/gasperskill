"""Write facts.md, measured.md (blocks the blueprint template pastes in) and data/timeline.json."""
from __future__ import annotations

import math
from dataclasses import dataclass, field
from datetime import date, datetime
from pathlib import Path

import numpy as np

from .common import md_table, r, tc, write_json

MEASURED_KEYS = ("timing", "aspect", "shots", "sheets", "camera", "transitions", "type", "palette",
                 "brightness", "speech", "sound")

# Smallest comfortable cap height on a phone, as a share of frame height (see references/field-guide.md).
PHONE_MIN_CAP = {"portrait": 0.021, "square": 0.030, "landscape": 0.033}
LOUDNESS_TARGETS = {"youtube": -14.0, "tiktok": -14.0, "instagram": -14.0, "x": -14.0, "web": -16.0,
                    "broadcast": -23.0}
SPARK = "▁▂▃▄▅▆▇█"


@dataclass
class Context:
    src: object
    probe: object
    feats: object
    shots: list
    bounds: list
    changes: list
    cams: dict
    palette: dict
    text: list
    ocr_engine: str | None
    loud: dict
    sound: dict
    speech: dict
    sheets: list
    strips: list
    notes: list
    depth: str
    analysed_s: float
    timeline_s: float | None
    out_wh: tuple
    folder: Path
    _words_cache: list = field(default=None)

    @property
    def fps(self):
        return self.feats.fps

    @property
    def orientation(self):
        w, h = self.probe.width, self.probe.height
        return "portrait" if h > w * 1.05 else ("landscape" if w > h * 1.05 else "square")

    @property
    def words(self):
        return self.speech.get("words") or []


def f2(k: int, fps: float) -> str:
    return f"f{k} ({tc(k / fps)})"


def said_between(words, t0: float, t1: float) -> str:
    return " ".join(w["w"] for w in words if t0 <= (w["start"] + w["end"]) / 2 < t1).strip()


def clip_words(s: str, n: int = 12) -> str:
    parts = s.split()
    return s if len(parts) <= n else " ".join(parts[:n]) + " ..."


def sparkline(values, width: int = 60) -> str:
    v = np.asarray(values, float)
    if len(v) == 0:
        return ""
    idx = np.linspace(0, len(v) - 1, min(width, len(v))).astype(int)
    v = v[idx]
    lo, hi = float(v.min()), float(v.max())
    if hi - lo < 1e-6:
        return SPARK[3] * len(v)
    return "".join(SPARK[int((x - lo) / (hi - lo) * (len(SPARK) - 1))] for x in v)


def drive(ctx: Context) -> tuple[str, str]:
    cov = (ctx.speech.get("pace") or {}).get("speech_coverage") or 0
    ob = (ctx.sound or {}).get("cuts_on_beat") or {}
    if cov >= 0.45:
        return "narration-led", f"speech covers {cov:.0%} of the film"
    if (ctx.sound or {}).get("steady") and ob.get("follows_beat"):
        return "music-led", (f"steady {ctx.sound['tempo']} BPM pulse and {ob['on_beat']}/{ob['cuts']} cuts "
                             f"within {ob['tolerance_frames']} f of a beat (chance {ob['chance']:.0%})")
    why = []
    if cov:
        why.append(f"speech covers only {cov:.0%}")
    if ctx.sound and not ctx.sound.get("steady"):
        why.append("no steady pulse")
    elif ob and not ob.get("follows_beat"):
        why.append(f"cuts do not follow the beat ({ob.get('on_beat')}/{ob.get('cuts')} on beat)")
    return "picture-led", "; ".join(why) or "moves and cues set the timing"


# --------------------------------------------------------------------------- measured blocks
def block_timing(ctx: Context) -> str:
    fps, n = ctx.fps, ctx.feats.n
    shots = ctx.shots
    lens = [s.frames for s in shots]
    out = ["### Timing facts", "",
           "Frame numbers count from 0 at the reference's own rate. A cut at fN means frame N is the first "
           "frame of the new shot. Every timing claim in the blueprint must agree with this block.", ""]
    out.append(f"- Film: {n} frames at {fps:.3f} fps = {n / fps:.2f} s, {ctx.probe.width}x{ctx.probe.height} "
               f"({ctx.probe.aspect_label}). Analysed: {'all' if ctx.analysed_s >= ctx.probe.duration - 0.1 else f'first {ctx.analysed_s:.0f} s'}.")
    if shots:
        i_short = int(np.argmin(lens))
        i_long = int(np.argmax(lens))
        out.append(f"- Shots: {len(shots)}. Average {np.mean(lens):.1f} f ({np.mean(lens) / fps:.2f} s), median "
                   f"{np.median(lens):.0f} f, shortest S{shots[i_short].n} {lens[i_short]} f, longest "
                   f"S{shots[i_long].n} {lens[i_long]} f. Cuts per minute: {max(0, len(shots) - 1) / (n / fps) * 60:.1f}.")
    hard = [b for b in ctx.bounds if b.kind in ("cut", "jump cut")]
    grad = [b for b in ctx.bounds if b.kind not in ("cut", "jump cut") and "black" not in b.kind
            and "white" not in b.kind]
    fades = [b for b in ctx.bounds if "black" in b.kind or "white" in b.kind]
    out.append(f"- Hard cuts ({len(hard)}): " + (", ".join(
        f"f{b.start}{' jump' if b.kind == 'jump cut' else ''}" for b in hard) or "none") + ".")
    out.append(f"- Transitions over several frames ({len(grad)}): " + ("; ".join(
        f"{b.kind} f{b.start}-f{b.end} ({b.length} f)" for b in grad) or "none") + ".")
    out.append(f"- Fades and dips ({len(fades)}): " + ("; ".join(
        f"{b.kind} f{b.start}-f{b.end} (out {b.detail.get('fade_out', 0)} f, hold {b.detail.get('hold', 0)} f, "
        f"in {b.detail.get('fade_in', 0)} f)" for b in fades) or "none") + ".")
    cont = [c for c in ctx.changes if c.kind == "continuous"]
    out.append(f"- Continuous boundaries (new content without a cut) ({len(cont)}): " + ("; ".join(
        f"f{c.frame}-f{c.end}" for c in cont) or "none") + ".")
    inside = [c for c in ctx.changes if c.kind != "continuous"]
    def shot_of(k):
        return next((s.n for s in shots if s.start <= k <= s.end), "?")
    out.append(f"- Changes inside a shot ({len(inside)}): " + ("; ".join(
        f"S{shot_of(c.frame)} {c.kind} f{c.frame}{'' if c.end == c.frame else f'-f{c.end}'}"
        for c in inside) or "none") + ".")
    if ctx.words:
        out.append(f"- First word at {ctx.words[0]['start']:.2f} s (f{int(ctx.words[0]['start'] * fps)}).")
    return "\n".join(out)


def block_aspect(ctx: Context) -> str:
    a = ctx.probe.width / ctx.probe.height
    rows = []
    for name, t in (("9:16", 9 / 16), ("4:5", 0.8), ("1:1", 1.0), ("16:9", 16 / 9)):
        keep_w = min(1.0, t / a)
        keep_h = min(1.0, a / t)
        lost = []
        x0, x1 = (1 - keep_w) / 2, 1 - (1 - keep_w) / 2
        y0, y1 = (1 - keep_h) / 2, 1 - (1 - keep_h) / 2
        for rd in ctx.text:
            bx = rd["box"]
            if bx[0] < x0 - 0.01 or bx[0] + bx[2] > x1 + 0.01 or bx[1] < y0 - 0.01 or bx[1] + bx[3] > y1 + 0.01:
                lost.append(rd["text"][:24])
        pans = [f"S{n}" for n, c in ctx.cams.items() if "pan" in str(c.get("kind", "")) and keep_w < 1]
        rows.append([name, f"{keep_w:.0%} of width, {keep_h:.0%} of height",
                     (f"{len(lost)} text reads cut: " + ", ".join(lost[:4])) if lost else "all text kept",
                     ", ".join(pans) or "-"])
    return "### Aspect conversions\n\nA centre crop of the reference to other shapes keeps:\n\n" + md_table(
        ["to", "centre crop keeps", "on-screen text", "pans to re-frame"], rows)


def block_shots(ctx: Context) -> str:
    fps = ctx.fps
    rows = []
    for s in ctx.shots:
        cam = ctx.cams.get(s.n, {})
        said = said_between(ctx.words, s.start / fps, (s.end + 1) / fps)
        texts = [rd["text"] for rd in ctx.text if rd["in"] <= s.end and rd["out"] >= s.start]
        ch = ", ".join(f"{c.kind} f{c.frame}" for c in s.changes)
        rows.append([f"S{s.n}", f"f{s.start}-f{s.end}", s.frames, f"{s.seconds:.2f}", s.t_in, s.t_out,
                     cam.get("kind", "?"), ch or "-", clip_words(said, 12) or "-",
                     clip_words(" / ".join(dict.fromkeys(texts)), 10) or "-"])
    return "### Shots\n\n" + md_table(["shot", "frames", "f", "s", "in", "out", "camera", "changes inside",
                                       "said (first 12 words)", "text on screen"], rows)


def block_sheets(ctx: Context) -> str:
    desc = {"hook": "first seconds at fixed steps: what the viewer sees before deciding to stay",
            "shots": "one frame per shot from its middle: the picture vocabulary",
            "transitions": "14 frames around each transition / change, change frames outlined",
            "timeline": "the whole film at fixed steps: text animation and moves between cuts",
            "most-replayed": "YouTube's most replayed moments", "cover": "the cover / thumbnail"}
    rows = []
    for i, p in enumerate(ctx.sheets, 1):
        key = next((k for k in desc if Path(p).name.startswith(k)), "")
        rows.append([i, f"`{p}`", desc.get(key, "")])
    return "### Sheets (read in this order)\n\n" + md_table(["#", "file", "what it shows"], rows)


def block_camera(ctx: Context) -> str:
    rows, still = [], []
    for s in ctx.shots:
        c = ctx.cams.get(s.n, {})
        kind = c.get("kind", "?")
        if kind.startswith("locked off") or kind.startswith("unknown"):
            still.append(f"S{s.n} {kind}")
            continue
        e = c.get("easing") or {}
        keys = c.get("keyframes") or []
        kf = " → ".join(f"f{k['frame']} x{k['scale']:.3f} ({k['x_pct']:+.1f}%, {k['y_pct']:+.1f}%)"
                        for k in keys[::2]) if keys else "-"
        mv = c.get("move_frames")
        rows.append([f"S{s.n}", kind, f"f{mv[0]}-f{mv[1]} ({c.get('move_length')} f)" if mv else "-",
                     f"{e.get('name', '-')} {e.get('bezier') or ''}".strip(), kf,
                     f"{c.get('travel_px', ['-', '-'])[0]}, {c.get('travel_px', ['-', '-'])[1]}",
                     c.get("shake_px", "-"), c.get("element_motion_px_per_frame", "-"),
                     "yes" if c.get("checked_end_to_end") else "no"])
    w, h = ctx.out_wh
    out = ["### Camera", "",
           f"Moves measured from tracked points, px at {w}x{h} output. Zoom is the scale of the picture at the end "
           "of the move relative to its start (x1.39 = push in by 39%). Travel is how far the picture content moves; "
           "the camera moves the other way. Easing is the closest standard curve to the measured progress. "
           "'Checked' means the total was confirmed by matching the shot's first and last frames directly.", ""]
    if rows:
        out.append(md_table(["shot", "move", "frames", "easing", "keyframes (0, 50, 100%)", "travel px (x, y)",
                             "shake px", "elements px/f", "checked"], rows))
    else:
        out.append("No camera moves found.")
    if still:
        out += ["", "Static or untracked: " + "; ".join(still) + "."]
    return "\n".join(out)


def block_transitions(ctx: Context) -> str:
    fps = ctx.fps
    rows = []
    sheet_of = {}
    for i, (kind, ev, a, b) in enumerate(ctx.strips):
        sheet_of[id(ev)] = f"transitions-{i // 6 + 1}.jpg row {i % 6 + 1}"
    for i, b in enumerate(ctx.bounds, 1):
        frm = next((s.n for s in ctx.shots if s.start <= max(0, b.pivot - 1) <= s.end), "?")
        to = next((s.n for s in ctx.shots if s.start <= b.pivot <= s.end), "?")
        rows.append([f"T{i}", f"f{b.start}-f{b.end}", tc(b.start / fps), b.kind, b.length,
                     f"S{frm}→S{to}" if frm != to else f"S{frm}", f"{b.confidence:.2f}", sheet_of.get(id(b), "-")])
    out = ["### Transitions", ""]
    out.append(md_table(["#", "frames", "time", "type", "length f", "shots", "conf", "strip"], rows) if rows
               else "No transitions (one continuous shot).")
    if ctx.changes:
        crow = [[c.kind, f"f{c.frame}-f{c.end}", tc(c.frame / fps), c.end - c.frame + 1, f"{c.confidence:.2f}",
                 sheet_of.get(id(c), "-")] for c in ctx.changes]
        out += ["", "Changes inside shots (no new shot):", "",
                md_table(["kind", "frames", "time", "length f", "conf", "strip"], crow)]
    out += ["", "Low confidence (< 0.6) means: look at the strip and trust what you see over the label."]
    return "\n".join(out)


def block_type(ctx: Context) -> str:
    out = ["### Type on screen", ""]
    minimum = PHONE_MIN_CAP[ctx.orientation]
    w, h = ctx.out_wh
    out.append(f"Phone minimum for this {ctx.orientation} frame: cap height >= {minimum:.1%} of frame height "
               f"({math.ceil(minimum * h)} px at {w}x{h}).")
    if not ctx.ocr_engine:
        out += ["", "Not measured: no text reader was available. Read type from the sheets and estimate cap "
                    "heights against the frame height."]
        return "\n".join(out)
    if not ctx.text:
        out += ["", f"No on-screen text found ({ctx.ocr_engine})."]
        return "\n".join(out)
    rows = []
    for rd in ctx.text[:60]:
        bx = rd["box"]
        cap = rd["cap_est"]
        rows.append([f"f{rd['in']}-f{rd['out']}", f"{rd['in_t']:.1f}-{rd['out_t']:.1f}", clip_words(rd["text"], 8),
                     f"{bx[0]:.0%} {bx[1]:.0%} {bx[2]:.0%} {bx[3]:.0%}", f"{cap:.1%}", round(cap * h),
                     "ok" if cap >= minimum else "below"])
    durs = [rd["out_t"] - rd["in_t"] for rd in ctx.text]
    out += ["", f"Read with {ctx.ocr_engine}. Boxes are x y w h as % of frame (from the top-left). Cap height is "
                "estimated from the line box, so treat it as +-15%.", "",
            md_table(["frames", "s", "text", "box x y w h", "cap/H", f"cap px @{h}", "phone"], rows)]
    out += ["", f"{len(ctx.text)} reads; median time on screen {np.median(durs):.2f} s."]
    if len(ctx.text) >= 6 and np.median(durs) < 0.8:
        out.append("Text changes faster than every 0.8 s: likely word-by-word or phrase captions (check the "
                   "timeline sheet).")
    return "\n".join(out)


def block_palette(ctx: Context) -> str:
    pal = ctx.palette or {}
    if not pal:
        return "### Palette and light\n\nNot measured."
    g = pal.get("grade", {})
    rows = [[p["hex"], f"{p['share']:.0%}", p["lightness"], p["chroma"]] for p in pal.get("film", [])]
    out = ["### Palette and light", "",
           "Measured from the middle frame of every shot. These are the reference's colours: evidence for "
           "the light and contrast, not colours to reuse.", "",
           md_table(["colour", "share", "lightness 0-100", "chroma"], rows), "",
           f"Grade: black point {g.get('black_point')}, white point {g.get('white_point')}, median lightness "
           f"{g.get('median_lightness')}, contrast (p5-p95) {g.get('contrast')}, saturation {g.get('saturation')}%, "
           f"{g.get('temperature')} (b* {g.get('warmth_b')})."]
    bgs = [f"S{n} {d['background']}" for n, d in sorted(pal.get("per_shot", {}).items())][:24]
    if bgs:
        out += ["", "Background (frame border) per shot: " + ", ".join(bgs) + "."]
    return "\n".join(out)


def block_brightness(ctx: Context) -> str:
    luma = ctx.feats.luma / 2.55
    out = ["### Brightness", "",
           f"Mean frame brightness 0-100 over the film: min {luma.min():.0f}, max {luma.max():.0f}, "
           f"mean {luma.mean():.0f}.", "", f"`{sparkline(luma, 72)}`", ""]
    rows = [[f"S{s.n}", f"{luma[s.start:s.end + 1].mean():.0f}", f"{luma[s.start:s.end + 1].min():.0f}",
             f"{luma[s.start:s.end + 1].max():.0f}"] for s in ctx.shots]
    out.append(md_table(["shot", "mean", "min", "max"], rows))
    steps = [c for c in ctx.changes if c.kind == "brightness step"]
    if steps:
        out += ["", "Brightness steps: " + "; ".join(
            f"f{c.frame}-f{c.end} {c.detail.get('from', 0) / 2.55:.0f} → {c.detail.get('to', 0) / 2.55:.0f}"
            for c in steps) + "."]
    return "\n".join(out)


def block_speech(ctx: Context) -> str:
    sp = ctx.speech or {}
    out = ["### Speech", ""]
    if not sp:
        return "### Speech\n\nNot measured (no audio, or --no-speech)."
    if sp.get("error"):
        out.append(f"Transcript missing: {sp['error']}")
    pace = sp.get("pace") or {}
    if pace.get("words"):
        out.append(f"- Language {sp.get('language')} ({sp.get('language_probability')}), Whisper {sp.get('model')}.")
        out.append(f"- {pace['words']} words; {pace['wpm_speaking']} words/min while speaking, "
                   f"{pace['wpm_film']} over the film; speech covers {pace['speech_coverage']:.0%}.")
        out.append(f"- First word at {pace['first_word_s']} s; {pace['words_first_3s']} words in the first 3 s; "
                   f"{pace['pauses_over_350ms']} pauses over 0.35 s"
                   + (f", longest {pace['longest_pause']['s']} s at {pace['longest_pause']['at']} s." if pace.get('longest_pause') else "."))
    v = sp.get("voice") or {}
    if v.get("voiced"):
        out.append(f"- Voice: {v['archetype']}; median {v['median_hz']} Hz, p10-p90 {v['range_hz'][0]}-"
                   f"{v['range_hz'][1]} Hz ({v['range_semitones']} st), movement {v['movement_st_sd']} st SD, "
                   f"dynamics {v['dynamics_db']} dB.")
    if ctx.words:
        rows = []
        for s in ctx.shots:
            seg = [w for w in ctx.words if s.start / ctx.fps <= (w["start"] + w["end"]) / 2 < (s.end + 1) / ctx.fps]
            if seg:
                rows.append([f"S{s.n}", f"{seg[0]['start']:.2f}-{seg[-1]['end']:.2f}", len(seg),
                             clip_words(" ".join(w["w"] for w in seg), 14)])
        out += ["", "Speech timing per shot (what is said while the shot is on screen):", "",
                md_table(["shot", "s", "words", "words (first 14)"], rows)]
    return "\n".join(out)


def block_sound(ctx: Context) -> str:
    L = ctx.loud or {}
    snd = ctx.sound or {}
    out = ["### Sound", ""]
    if not L and not snd:
        return "### Sound\n\nNo audio track."
    out.append(f"- Loudness: integrated {L.get('integrated_lufs')} LUFS, range {L.get('lra_lu')} LU, true peak "
               f"{L.get('true_peak_dbtp')} dBTP.")
    if snd.get("tempo"):
        out.append(f"- Pulse: {snd['tempo']} BPM, {'steady' if snd.get('steady') else 'not steady'} (beat interval "
                   f"variation {snd['ibi_cv']:.1%}, pulse clarity {snd['pulse_clarity']}). "
                   + ("Use the beat grid." if snd.get("steady") else "Do not build to a beat grid."))
    ob = snd.get("cuts_on_beat")
    if ob:
        out.append(f"- Cuts on the beat: {ob['on_beat']} of {ob['cuts']} within {ob['tolerance_frames']} f "
                   f"(chance would give {ob['chance']:.0%}); {'cuts follow the beat' if ob['follows_beat'] else 'cuts do not follow the beat'}.")
    d, why = drive(ctx)
    out.append(f"- Drive (inferred): **{d}**: {why}.")
    cues = snd.get("cues") or []
    if cues:
        top = sorted(cues, key=lambda c: -c["strength"])[:20]
        top.sort(key=lambda c: c["t"])
        out += ["", f"Strongest sound cues ({len(cues)} in all; all in data/timeline.json):", "",
                md_table(["frame", "time", "kind", "band", "strength", "rise s", "decay s", "on a cut"],
                         [[f"f{c['frame']}", tc(c["t"]), c["kind"], c["band"], c["strength"], c["rise_s"],
                           c["decay_s"], "yes" if c["on_cut"] else "-"] for c in top])]
    sil = snd.get("silences") or []
    if sil:
        out += ["", "Silences over 0.3 s: " + ", ".join(f"{s['start']:.2f}-{s['end']:.2f} s" for s in sil[:12]) + "."]
    return "\n".join(out)


BLOCKS = {"timing": block_timing, "aspect": block_aspect, "shots": block_shots, "sheets": block_sheets,
          "camera": block_camera, "transitions": block_transitions, "type": block_type,
          "palette": block_palette, "brightness": block_brightness, "speech": block_speech, "sound": block_sound}


def measured_md(ctx: Context) -> str:
    parts = [f"# Measured: {ctx.src.title}", "",
             "Generated by dissect.py. Each block sits between `<!-- measured:KEY -->` markers; the blueprint "
             "template pulls them in with `{{measured:KEY}}`. Do not edit numbers here; argue with them in the "
             "blueprint and say why.", ""]
    for key in MEASURED_KEYS:
        try:
            body = BLOCKS[key](ctx)
        except Exception as e:  # noqa: BLE001 - one bad block must not lose the rest
            body = f"### {key}\n\nCould not build this block: {e}"
        parts += [f"<!-- measured:{key} -->", body, f"<!-- /measured:{key} -->", ""]
    if ctx.notes:
        parts += ["## Notes", ""] + [f"- {n}" for n in ctx.notes]
    return "\n".join(parts) + "\n"


# --------------------------------------------------------------------------- facts.md
def _num(x):
    if x is None:
        return "-"
    if isinstance(x, (int, float)) and abs(x) >= 1000:
        return f"{x:,.0f}"
    return str(x)


def facts_md(ctx: Context) -> str:
    info = ctx.src.info or {}
    fps = ctx.fps
    out = [f"# Facts: {ctx.src.title}", ""]
    out.append("## Source and platform stats")
    rows = [["platform", ctx.src.platform], ["link", ctx.src.url or "(local file)"],
            ["creator", info.get("uploader") or info.get("channel") or "-"],
            ["followers", _num(info.get("channel_follower_count"))]]
    up = info.get("upload_date")
    days = None
    if up:
        try:
            d0 = datetime.strptime(up, "%Y%m%d").date()
            days = max(1, (date.today() - d0).days)
            rows.append(["uploaded", f"{d0.isoformat()} ({days} days ago)"])
        except ValueError:
            pass
    views, likes, comments = info.get("view_count"), info.get("like_count"), info.get("comment_count")
    rows += [["views", _num(views)], ["likes", _num(likes)], ["comments", _num(comments)],
             ["reposts", _num(info.get("repost_count"))]]
    if views:
        if likes is not None:
            rows.append(["likes per 1,000 views", f"{likes / views * 1000:.1f}"])
        if comments is not None:
            rows.append(["comments per 1,000 views", f"{comments / views * 1000:.2f}"])
        if info.get("channel_follower_count"):
            rows.append(["views per follower", f"{views / info['channel_follower_count']:.2f}"])
        if days:
            rows.append(["views per day", _num(round(views / days))])
    p = ctx.probe
    rows += [["format", f"{p.width}x{p.height} {p.aspect_label}, {p.fps:.3f} fps, {p.vcodec}/{p.acodec or 'no audio'}"],
             ["length", f"{p.duration:.2f} s"]]
    out += [md_table(["", ""], rows), ""]
    lens = [s.frames for s in ctx.shots]
    out += ["## Pace", ""]
    if ctx.shots:
        hook_shots = sum(1 for s in ctx.shots if s.start / fps < 3.0)
        out.append(f"- {len(ctx.shots)} shots; average shot {np.mean(lens) / fps:.2f} s; "
                   f"{max(0, len(ctx.shots) - 1) / (ctx.feats.n / fps) * 60:.1f} cuts per minute.")
        if len(ctx.shots) > 1:
            out.append(f"- First change of shot at {ctx.shots[1].start / fps:.2f} s (f{ctx.shots[1].start}); "
                       f"{hook_shots} shots start in the first 3 s.")
    d, why = drive(ctx)
    out.append(f"- Drive (inferred): {d}: {why}.")
    out.append("")
    out += ["## Speech and voice", "", block_speech(ctx).split("\n", 2)[-1], ""]
    out += ["## Sound", "", block_sound(ctx).split("\n", 2)[-1], ""]
    out += ["## Audience signals", ""]
    if info.get("tags"):
        out.append("- Tags: " + ", ".join(info["tags"][:20]))
    if info.get("description"):
        first = " ".join(info["description"].split())[:300]
        out.append(f"- Description opens: {first}")
    if info.get("chapters"):
        out.append("- Chapters: " + "; ".join(f"{tc(c['start_time'])} {c.get('title', '')}" for c in info["chapters"][:15]))
    heat = info.get("heatmap") or []
    if heat:
        top = sorted(heat, key=lambda h: -h.get("value", 0))[:5]
        out.append("- Most replayed: " + ", ".join(f"{tc(h['start_time'])}-{tc(h['end_time'])} ({h['value']:.2f})"
                                                     for h in sorted(top, key=lambda h: h["start_time"])))
    if not (info.get("tags") or info.get("description") or heat):
        out.append("- None available (local file or the platform gives none).")
    out += ["", "## Shot list", "", block_shots(ctx).split("\n", 2)[-1], ""]
    out += ["## Transcript", ""]
    segs = (ctx.speech or {}).get("segments") or []
    if segs:
        out += [f"- {tc(s['start'])}-{tc(s['end'])} {s['text']}" for s in segs]
        out += ["", "(For the user's own reference. Quote at most ~15 words at a time in the blueprint.)"]
    else:
        out.append((ctx.speech or {}).get("error") or "No speech found.")
    out += ["", "## Timeline", ""]
    snd = ctx.sound or {}
    out.append(f"- data/timeline.json: {len(ctx.shots)} shots, {len(ctx.bounds)} transitions, {len(ctx.changes)} "
               f"changes inside shots, {len(ctx.text)} text reads, {len(snd.get('beats') or [])} beats, "
               f"{len(snd.get('cues') or [])} sound cues, {len(ctx.words)} words.")
    if ctx.timeline_s:
        out.append(f"- Frame-level detail covers the first {ctx.timeline_s:.0f} s.")
    if ctx.notes:
        out += ["", "## Notes", ""] + [f"- {n}" for n in ctx.notes]
    return "\n".join(out) + "\n"


# --------------------------------------------------------------------------- timeline.json
def timeline(ctx: Context) -> dict:
    fps = ctx.fps
    n_tl = int(ctx.timeline_s * fps) if ctx.timeline_s else 0
    shots = []
    for s in ctx.shots:
        d = s.as_dict()
        d["camera"] = ctx.cams.get(s.n, {})
        d["said"] = said_between(ctx.words, s.start / fps, (s.end + 1) / fps)
        ps = (ctx.palette or {}).get("per_shot", {}).get(s.n)
        if ps:
            d["palette"] = ps["palette"]
            d["background"] = ps["background"]
        d["brightness"] = round(float(ctx.feats.luma[s.start:s.end + 1].mean() / 2.55), 1)
        shots.append(d)
    snd = dict(ctx.sound or {})
    notes = list(ctx.notes) + [
        "Frame numbers are at the reference fps, counted from 0.",
        "Transition types with confidence below 0.6 are guesses: check the transition strips.",
        "Camera numbers come from tracked points; 'checked_end_to_end' false means the total may drift.",
        "Cap heights are estimated from text boxes (+-15%).",
    ]
    if snd and not snd.get("steady"):
        notes.append("The pulse is not steady: do not build to the beat grid.")
    w, h = ctx.out_wh
    tl = {
        "version": 2,
        "source": {"title": ctx.src.title, "url": ctx.src.url, "platform": ctx.src.platform},
        "video": {**ctx.probe.as_dict(), "frames": ctx.feats.n, "output_1080p": [w, h],
                  "orientation": ctx.orientation},
        "drive": dict(zip(("kind", "why"), drive(ctx))),
        "shots": shots,
        "transitions": [b.as_dict() for b in ctx.bounds],
        "changes": [c.as_dict() for c in ctx.changes],
        "text": ctx.text,
        "type": {"phone_min_cap": PHONE_MIN_CAP[ctx.orientation], "engine": ctx.ocr_engine},
        "palette": (ctx.palette or {}).get("film"),
        "grade": (ctx.palette or {}).get("grade"),
        "audio": {"loudness": {k: v for k, v in (ctx.loud or {}).items() if k not in ("momentary", "short_term")},
                  "short_term_lufs": (ctx.loud or {}).get("short_term"),
                  **{k: snd.get(k) for k in ("tempo", "steady", "ibi_cv", "pulse_clarity", "beats", "beat_frames",
                                            "cuts_on_beat", "cues", "silences")}},
        "speech": {k: (ctx.speech or {}).get(k) for k in ("language", "model", "pace", "voice", "words", "segments",
                                                          "error")},
        "notes": notes,
    }
    if n_tl:
        f = ctx.feats
        m = f.motion[:n_tl]
        tl["frames"] = {
            "count": n_tl,
            "brightness": [round(float(v) / 2.55, 1) for v in f.luma[:n_tl]],
            "saturation": [round(float(v) / 2.55, 1) for v in f.sat[:n_tl]],
            "change": [round(float(v), 4) for v in (0.5 * f.hdist[:n_tl] + f.mdist[:n_tl])],
            "motion": {"scale": [r(v, 5) for v in m[:, 0]], "tx": [r(v, 5) for v in m[:, 2]],
                       "ty": [r(v, 5) for v in m[:, 3]], "flow": [r(v, 5) for v in m[:, 6]],
                       "elements": [r(v, 5) for v in m[:, 5]]},
        }
    return tl


def write_all(ctx: Context):
    folder = ctx.folder
    measured = folder / "measured.md"
    measured.write_text(measured_md(ctx))
    facts = folder / "facts.md"
    facts.write_text(facts_md(ctx))
    tl_path = folder / "data" / "timeline.json"
    write_json(tl_path, timeline(ctx))
    if ctx.speech and ctx.speech.get("segments"):
        (folder / "data" / "transcript.txt").write_text(
            "\n".join(f"[{tc(s['start'])}] {s['text']}" for s in ctx.speech["segments"]) + "\n")
    return facts, measured, tl_path
