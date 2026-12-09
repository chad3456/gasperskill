"""check: score a rebuild against the reference's timeline and print fixes in the render's own frames.

Points: cuts 35, brightness curve 20, motion 15, pace 10, loudness 10, format 10 (total 100).
"""
from __future__ import annotations

import json
from pathlib import Path

import numpy as np

from . import audio, cuts, fetch, frames, motion
from .common import log, tc
from .report import LOUDNESS_TARGETS

TOL_S = 0.2  # a cut further than this from the reference is a miss


def _resample(v, n=240):
    v = np.asarray(v, float)
    if len(v) < 2:
        return np.zeros(n)
    return np.interp(np.linspace(0, len(v) - 1, n), np.arange(len(v)), v)


def _corr(a, b) -> float:
    if np.std(a) < 1e-6 or np.std(b) < 1e-6:
        return 1.0 if np.allclose(a, b, atol=2) else 0.0
    return float(np.corrcoef(a, b)[0, 1])


def _boundaries(tl_bounds, n_frames):
    """Inner boundaries as (time-anchor frame, kind, length); head/tail fades excluded."""
    out = []
    for b in tl_bounds:
        if b["start"] == 0 or b["end"] >= n_frames - 1:
            continue
        out.append((b["pivot"] if b["kind"] not in ("cut", "jump cut") else b["start"], b["kind"], b["length"]))
    return out


def run(render: Path, ref: Path, target: str | None) -> dict:
    tl_path = ref / "data" / "timeline.json"
    if not tl_path.exists():
        return {"status": "error", "reason": f"{tl_path} not found: point --ref at a dissection folder"}
    tl = json.loads(tl_path.read_text())
    if not render.exists():
        return {"status": "error", "reason": f"{render} not found"}
    rv = tl["video"]
    ref_fps, ref_n = rv["fps"], rv["frames"]
    ref_dur = ref_n / ref_fps

    log(f"measuring the render {render.name} ...")
    pr = fetch.probe(render)
    feats = frames.analyse(render, pr, max_seconds=None, motion_seconds=None)
    bounds, changes, _ = cuts.detect(feats)
    shots = cuts.build_shots(feats, bounds, changes)
    fps, n = feats.fps, feats.n
    dur = n / fps
    loud = audio.loudness(render, None) if pr.has_audio else {}

    fixes: list[tuple[float, str]] = []   # (points at stake, text)
    notes: list[str] = []
    scale_t = dur / ref_dur if ref_dur else 1.0
    timing_scaled = abs(scale_t - 1) > 0.1
    if not timing_scaled:
        scale_t = 1.0
    else:
        notes.append(f"The render is {dur:.1f} s against the reference's {ref_dur:.1f} s: reference times are "
                     f"scaled x{scale_t:.2f} for the comparison. If this is a planned length cut, judge the "
                     "cut list against the blueprint's length-cut table, not this score.")

    def to_render_frame(ref_frame: float) -> int:
        return int(round(ref_frame / ref_fps * scale_t * fps))

    # ---- format (10) --------------------------------------------------------
    fmt = 0.0
    ra = rv.get("aspect")
    if pr.aspect_label == ra:
        fmt += 4
    else:
        fixes.append((4, f"Aspect is {pr.aspect_label}; the reference is {ra}. Render at "
                         f"{rv['output_1080p'][0]}x{rv['output_1080p'][1]}."))
    if abs(pr.fps - ref_fps) < 0.05:
        fmt += 2
    else:
        fixes.append((2, f"Frame rate is {pr.fps:.3f}; the reference is {ref_fps:.3f} fps."))
    if min(pr.width, pr.height) >= 1080:
        fmt += 2
    else:
        fixes.append((2, f"Resolution {pr.width}x{pr.height} is below 1080p."))
    if pr.vcodec == "h264":
        fmt += 1
    else:
        fixes.append((1, f"Codec is {pr.vcodec}; export H.264 MP4 for every platform."))
    if pr.has_audio or not rv.get("has_audio"):
        fmt += 1
    else:
        fixes.append((1, "The render has no audio track; the reference has sound."))

    # ---- cuts (35) ----------------------------------------------------------
    ref_b = _boundaries(tl.get("transitions") or [], ref_n)
    ren_b = [(b.pivot if b.kind not in ("cut", "jump cut") else b.start, b.kind, b.length)
             for b in bounds if not (b.start == 0 or b.end >= n - 1)]
    tol = max(2, int(round(TOL_S * fps)))
    used = set()
    matched = 0.0
    for i, (rf, kind, length) in enumerate(ref_b, 1):
        want = to_render_frame(rf)
        best = None
        for j, (gf, gk, gl) in enumerate(ren_b):
            if j in used:
                continue
            off = gf - want
            if abs(off) <= tol and (best is None or abs(off) < abs(best[1])):
                best = (j, off)
        if best is None:
            fixes.append((35 / max(1, len(ref_b)),
                          f"Missing {kind} T{i}: add it at f{want} ({tc(want / fps)}); reference f{rf}."))
            continue
        j, off = best
        used.add(j)
        gf, gk, gl = ren_b[j]
        w = 1.0 - 0.5 * abs(off) / (tol + 1)
        same_kind = (gk in ("cut", "jump cut")) == (kind in ("cut", "jump cut"))
        if not same_kind:
            w *= 0.7
            fixes.append((35 / max(1, len(ref_b)) * 0.3,
                          f"T{i} at f{gf} is a {gk}; the reference uses a {kind} of {length} f there."))
        elif kind not in ("cut", "jump cut") and abs(gl - length * fps / ref_fps) > 3:
            w *= 0.85
            fixes.append((35 / max(1, len(ref_b)) * 0.15,
                          f"T{i} {kind} runs {gl} f; make it {round(length * fps / ref_fps)} f."))
        if abs(off) >= 2:
            fixes.append((35 / max(1, len(ref_b)) * (1 - w),
                          f"T{i} ({kind}) lands {abs(off)} f {'late' if off > 0 else 'early'} at f{gf}; move it to f{want}."))
        matched += w
    extra = [ren_b[j] for j in range(len(ren_b)) if j not in used]
    for gf, gk, _gl in extra:
        fixes.append((35 / max(1, len(ref_b) + len(extra)),
                      f"Extra {gk} at f{gf} ({tc(gf / fps)}): the reference has no boundary near here."))
    denom = max(len(ref_b), len(ren_b), 1)
    cut_score = 35.0 * matched / denom if (ref_b or ren_b) else 35.0

    # ---- brightness (20) ----------------------------------------------------
    ref_frames = tl.get("frames") or {}
    ref_l = ref_frames.get("brightness")
    ren_l = feats.luma / 2.55
    if ref_l:
        cover = len(ref_l) / ref_n
        a = _resample(ref_l)
        b = _resample(ren_l[: max(2, int(len(ren_l) * cover))])
        c = _corr(a, b)
        mae = float(np.abs(a - b).mean())
        bright = 20 * (0.6 * max(0.0, c) + 0.4 * max(0.0, 1 - mae / 25))
        # where it differs most, per reference shot
        for s in tl["shots"]:
            if s["start"] >= len(ref_l):
                continue
            rs = np.mean(ref_l[s["start"]:min(len(ref_l), s["end"] + 1)])
            g0, g1 = to_render_frame(s["start"]), to_render_frame(s["end"] + 1)
            if g1 <= g0 or g0 >= len(ren_l):
                continue
            gs = float(ren_l[g0:min(len(ren_l), g1)].mean())
            if abs(gs - rs) >= 12:
                fixes.append((20 * abs(gs - rs) / 100 / max(1, len(tl["shots"])) * 3,
                              f"S{s['n']} (f{g0}-f{g1 - 1}) is {abs(gs - rs):.0f} points "
                              f"{'brighter' if gs > rs else 'darker'} than the reference "
                              f"({gs:.0f} vs {rs:.0f} of 100): {'darken' if gs > rs else 'lift'} it."))
    else:
        bright, c, mae = 10.0, None, None
        notes.append("The reference has no frame-level brightness (run without --no-timeline); scored 10/20.")

    # ---- motion (15) ---------------------------------------------------------
    ref_flow = (ref_frames.get("motion") or {}).get("flow")
    ren_flow = np.nan_to_num(feats.motion[:, frames.M_FLOW])
    if ref_flow:
        cover = len(ref_flow) / ref_n
        a = _resample(np.nan_to_num(np.array(ref_flow, dtype=float)))
        b = _resample(ren_flow[: max(2, int(len(ren_flow) * cover))])
        mc = _corr(a, b)
        ea, eb = float(a.mean()) + 1e-6, float(b.mean()) + 1e-6
        ratio = min(ea / eb, eb / ea)
        mot = 15 * (0.5 * max(0.0, mc) + 0.5 * ratio)
        if ratio < 0.6:
            fixes.append((15 * (1 - ratio) * 0.5,
                          f"Overall motion is {'lower' if eb < ea else 'higher'} than the reference "
                          f"({eb / ea:.1f}x): {'add camera and element moves' if eb < ea else 'calm the moves'}."))
        # camera moves that matter: compare with the render shot that overlaps most in time
        want_shots = []
        for s in tl["shots"]:
            cam = s.get("camera") or {}
            z = cam.get("zoom")
            if not z or abs(z - 1) < 0.05 or not cam.get("checked_end_to_end"):
                continue
            g0, g1 = to_render_frame(s["start"]), to_render_frame(s["end"] + 1)
            best = max(shots, key=lambda q: min(q.end + 1, g1) - max(q.start, g0), default=None)
            if best is not None and min(best.end + 1, g1) - max(best.start, g0) > 0.5 * (g1 - g0):
                want_shots.append((s, z, best))
        if want_shots:
            imgs = frames.grab(render, pr, [x for _s, _z, q in want_shots for x in (q.clean_start, q.clean_end)])
            out_wh = motion.output_size(pr.width, pr.height)
            for s, z, q in want_shots:
                direct = None
                if q.clean_start in imgs and q.clean_end in imgs and not q.changes:
                    direct = motion.register(imgs[q.clean_start], imgs[q.clean_end])
                cam = motion.camera(feats, q.clean_start, q.clean_end,
                                    [(c.frame, c.end) for c in q.changes], out_wh, direct)
                gz = cam.get("zoom")
                if gz and abs(np.log(gz / z)) > 0.04:
                    fixes.append((3, f"S{s['n']} {'push' if z > 1 else 'pull'} measures x{gz:.2f} in the render "
                                     f"(f{q.clean_start}-f{q.clean_end}); the reference is x{z:.2f}."))
    else:
        mot, mc = 7.5, None
        notes.append("The reference has no frame-level motion; scored 7.5/15.")

    # ---- pace (10) -----------------------------------------------------------
    ref_shots = len(tl["shots"])
    pace = 10 * min(len(shots), ref_shots) / max(len(shots), ref_shots, 1)
    if len(shots) != ref_shots:
        fixes.append((10 * abs(len(shots) - ref_shots) / max(len(shots), ref_shots),
                      f"{len(shots)} shots against the reference's {ref_shots}."))

    # ---- loudness (10) ---------------------------------------------------------
    plat = target or (tl.get("source") or {}).get("platform") or "web"
    tgt = LOUDNESS_TARGETS.get(plat, -14.0)
    lufs = loud.get("integrated_lufs")
    tp = loud.get("true_peak_dbtp")
    if lufs is None:
        lscore = 0.0 if rv.get("has_audio") else 10.0
        if rv.get("has_audio"):
            fixes.append((10, "No measurable sound in the render."))
    else:
        lscore = 10 * max(0.0, 1 - abs(lufs - tgt) / 6)
        if abs(lufs - tgt) > 1:
            fixes.append((10 - lscore, f"Integrated loudness {lufs} LUFS; master to {tgt} LUFS for {plat}."))
        if tp is not None and tp > -1.0:
            lscore = max(0.0, lscore - 2)
            fixes.append((2, f"True peak {tp} dBTP: limit to -1 dBTP."))

    total = cut_score + bright + mot + pace + lscore + fmt
    fixes.sort(key=lambda x: -x[0])
    return {
        "status": "ok",
        "score": round(total, 1),
        "breakdown": {"cuts": round(cut_score, 1), "brightness": round(bright, 1), "motion": round(mot, 1),
                      "pace": round(pace, 1), "loudness": round(lscore, 1), "format": round(fmt, 1)},
        "render": {"file": str(render), "frames": n, "fps": round(fps, 3), "seconds": round(dur, 2),
                   "size": f"{pr.width}x{pr.height}", "aspect": pr.aspect_label, "shots": len(shots),
                   "boundaries": len(ren_b), "lufs": lufs, "true_peak": tp},
        "reference": {"frames": ref_n, "fps": ref_fps, "seconds": round(ref_dur, 2), "shots": ref_shots,
                      "boundaries": len(ref_b), "platform": plat, "loudness_target": tgt},
        "brightness_corr": None if c is None else round(c, 3),
        "motion_corr": None if mc is None else round(mc, 3),
        "fixes": [t for _, t in fixes],
        "notes": notes,
        "guide": "The original scores about 93-95 against itself, a faithful rebuild 80+, a loose one about 60.",
    }


def text_report(res: dict) -> str:
    if res.get("status") != "ok":
        return f"check failed: {res.get('reason')}"
    b = res["breakdown"]
    lines = [f"Score {res['score']}/100  (cuts {b['cuts']}/35, brightness {b['brightness']}/20, motion "
             f"{b['motion']}/15, pace {b['pace']}/10, loudness {b['loudness']}/10, format {b['format']}/10)",
             f"Render: {res['render']['seconds']} s, {res['render']['shots']} shots, {res['render']['size']} "
             f"{res['render']['aspect']} @ {res['render']['fps']} fps, {res['render']['lufs']} LUFS",
             f"Reference: {res['reference']['seconds']} s, {res['reference']['shots']} shots, target "
             f"{res['reference']['loudness_target']} LUFS ({res['reference']['platform']})", ""]
    if res["fixes"]:
        lines.append("Top fixes:")
        lines += [f"  {i}. {f}" for i, f in enumerate(res["fixes"][:12], 1)]
    else:
        lines.append("No fixes: the render matches the reference on every measure.")
    if res["notes"]:
        lines += [""] + [f"Note: {n}" for n in res["notes"]]
    lines += ["", res["guide"]]
    return "\n".join(lines)
