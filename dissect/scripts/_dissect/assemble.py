"""assemble: draft + plan.json + measured.md -> <slug>.blueprint.md and <slug>.timeline.json, with checks.

Warnings come in three kinds:
  MISSING        a part of the blueprint is absent
  FIX            a rule from the template or SKILL.md is broken
  CONTRADICTION  the prose disagrees with a measurement
"""
from __future__ import annotations

import json
import re
from pathlib import Path

from .common import md_table

PRODUCT_SLOTS = ("{{PRODUCT}}", "{{BRAND_FONT}}", "{{BRAND_BG}}", "{{BRAND_ACCENTS}}", "{{LOGO}}", "{{CTA_URL}}")
CREATOR_SLOTS = ("{{TOPIC}}", "{{HOST}}", "{{CHANNEL_LOOK}}", "{{CTA}}")
NOTE_RE = re.compile(r"<!--✎.*?-->\s*", re.S)
FILL_RE = re.compile(r"\[\[fill[^\]]*\]\]")
MEASURED_RE = re.compile(r"\{\{measured:([a-z]+)\}\}")
SAFE_ZONES = {  # share of frame kept clear of platform UI
    "9:16": "top 14%, bottom 20%, right 12% (TikTok / Reels / Shorts buttons and captions)",
    "4:5": "bottom 10% (feed caption overlay)",
    "1:1": "none needed beyond a 5% margin",
    "16:9": "bottom 12% when shown with a progress bar; 5% margin elsewhere",
}
SIZES = {"9:16": "1080x1920", "4:5": "1080x1350", "1:1": "1080x1080", "16:9": "1920x1080"}


def _blocks(measured: str) -> dict[str, str]:
    return {m.group(1): m.group(2).strip() for m in
            re.finditer(r"<!-- measured:([a-z]+) -->\n(.*?)\n<!-- /measured:\1 -->", measured, re.S)}


def _words(s: str) -> int:
    return len(re.findall(r"\S+", s))


def scales_table(tl: dict, plan: dict, warn: list) -> str:
    shots = tl["shots"]
    sc = {int(x.get("shot", 0)): x for x in plan.get("scales") or []}
    rows = []
    for s in shots:
        x = sc.get(s["n"])
        if not x:
            warn.append(f"MISSING plan.json scales has no entry for shot {s['n']}.")
            rows.append([f"S{s['n']}", f"{s['seconds']:.2f}", "?", ""])
            continue
        if x.get("scales") not in ("fixed", "scales", "optional"):
            warn.append(f"FIX plan.json scales for shot {s['n']} must be fixed, scales or optional "
                        f"(got {x.get('scales')!r}).")
        if len(str(x.get("why", "")).split()) > 8:
            warn.append(f"FIX plan.json scales 'why' for shot {s['n']} is over 8 words.")
        rows.append([f"S{s['n']}", f"{s['seconds']:.2f}", x.get("scales"), x.get("why", "")])
    extra = set(sc) - {s["n"] for s in shots}
    if extra:
        warn.append(f"FIX plan.json scales names shots that do not exist: {sorted(extra)}.")
    fixed = sum(s["seconds"] for s in shots if sc.get(s["n"], {}).get("scales") == "fixed")
    if fixed >= 12:
        warn.append(f"FIX the fixed shots add up to {fixed:.1f} s; they must stay well under 15 s.")
    sig = plan.get("signature_shot")
    if sig and sc.get(int(sig), {}).get("scales") == "optional":
        warn.append(f"FIX the signature move (shot {sig}) is marked optional; it is never optional.")
    return "### Which shots scale\n\n" + md_table(["shot", "reference s", "at other lengths", "why"], rows)


def length_cuts(tl: dict, plan: dict, warn: list) -> str:
    shots = tl["shots"]
    fps = tl["video"]["fps"]
    sc = {int(x.get("shot", 0)): x.get("scales") for x in plan.get("scales") or []}
    total = sum(s["seconds"] for s in shots)
    targets = [t for t in (15, 30, 60) if abs(t - total) > 2 and t <= max(2.5 * total, 15)]
    cols = ["shot", f"reference {total:.1f} s"] + [f"{t} s cut" for t in targets]
    per_target = {}
    for t in targets:
        keep = [s for s in shots if not (t <= 15 and t < total and sc.get(s["n"]) == "optional")]
        fixed = sum(s["seconds"] for s in keep if sc.get(s["n"]) == "fixed")
        flex = sum(s["seconds"] for s in keep if sc.get(s["n"]) != "fixed")
        k = (t - fixed) / flex if flex else 0
        per_target[t] = (keep, k)
        if flex and k < 0.4:
            warn.append(f"FIX the {t} s cut squeezes the scaling shots to {k:.0%}: mark more shots optional.")
        if t > total and k > 2.0:
            warn.append(f"NOTE the {t} s version stretches the scaling shots {k:.1f}x: say in plate 15 which "
                        "beats to add instead.")
    rows = []
    for s in shots:
        row = [f"S{s['n']}", f"{s['seconds']:.2f} s ({s['frames']} f)"]
        for t in targets:
            keep, k = per_target[t]
            if s not in keep:
                row.append("cut")
            else:
                sec = s["seconds"] if sc.get(s["n"]) == "fixed" else s["seconds"] * k
                row.append(f"{sec:.2f} s ({round(sec * fps)} f)")
        rows.append(row)
    return ("### Length cuts\n\nFixed shots keep their length, scaling shots stretch evenly, optional shots "
            "leave the 15 s cut.\n\n" + md_table(cols, rows))


def aspect_table(tl: dict) -> str:
    src = tl["video"].get("aspect")
    rows = [[a, SIZES[a], "reference" if a == src else "", SAFE_ZONES[a]] for a in SIZES]
    return "### Output sizes and safe zones\n\n" + md_table(["aspect", "1080p size", "", "keep clear"], rows)


def check_plan(plan: dict, tl: dict, warn: list) -> None:
    for key in ("why_it_works", "scales", "avoid", "routes", "recipe_prompt"):
        if not plan.get(key):
            warn.append(f"MISSING plan.json has no {key}.")
    avoid = plan.get("avoid") or []
    if avoid and not 4 <= len(avoid) <= 8:
        warn.append(f"FIX plan.json avoid should list 4-8 things (has {len(avoid)}).")
    routes = plan.get("routes") or {}
    for r in ("minimum", "full"):
        if routes and r not in routes:
            warn.append(f"MISSING plan.json routes.{r}.")
    if routes.get("full") and not routes["full"].get("handoffs"):
        warn.append("FIX plan.json routes.full needs handoffs (format, size, fps, alpha).")
    w = plan.get("why_it_works") or ""
    if w and not re.search(r"\d", w):
        warn.append("FIX why_it_works cites no measured time, frame or value.")


def check_recipe(recipe: str, tl: dict, warn: list) -> None:
    if not recipe:
        return
    n = _words(recipe)
    if not 150 <= n <= 230:
        warn.append(f"FIX recipe prompt is {n} words; keep it 150-230.")
    if not recipe.lstrip().startswith("Make a"):
        warn.append('FIX recipe prompt must open "Make a <length> s <aspect> film for ...".')
    product = all(s in recipe for s in PRODUCT_SLOTS)
    creator = all(s in recipe for s in CREATOR_SLOTS)
    if not (product or creator):
        missing = [s for s in PRODUCT_SLOTS if s not in recipe]
        warn.append(f"FIX recipe prompt is missing brand slots: {' '.join(missing)} (or the creator set "
                    f"{' '.join(CREATOR_SLOTS)}).")
    if "timeline.json" not in recipe:
        warn.append("FIX recipe prompt must tell the agent to load <slug>.timeline.json first.")
    if not re.search(r"1920\s*[x×]\s*1080|1080\s*[x×]\s*1920|1080\s*[x×]\s*1080|1080\s*[x×]\s*1350", recipe):
        warn.append("FIX recipe prompt must give the 1080p output size.")
    if not re.search(r"H\.?264|MP4", recipe, re.I):
        warn.append("FIX recipe prompt must ask for an H.264 MP4.")
    if not re.search(r"\d+(\.\d+)?\s*fps", recipe):
        warn.append("FIX recipe prompt must give the frame rate.")
    if "LUFS" not in recipe:
        warn.append("FIX recipe prompt must give the loudness target in LUFS.")
    if "dissect.py check" not in recipe:
        warn.append("FIX recipe prompt must end by running dissect.py check.")
    for m in re.finditer(r"\bQR\b|store badges?", recipe, re.I):
        before = recipe[max(0, m.start() - 25):m.start()].lower()
        if not re.search(r"\b(no|without|never|not|avoid)\b", before):
            warn.append("FIX recipe prompt asks for QR codes or store badges: leave them out unless the user asked.")
            break
    ref_hex = {p["hex"].upper() for p in tl.get("palette") or []}
    for h in re.findall(r"#[0-9A-Fa-f]{6}\b", recipe):
        if h.upper() in ref_hex:
            warn.append(f"FIX recipe prompt uses the reference's colour {h}: use {{{{BRAND_ACCENTS}}}} instead.")
    steady = (tl.get("audio") or {}).get("steady")
    if re.search(r"beat grid|on the beat|every beat", recipe, re.I) and not steady:
        warn.append("CONTRADICTION recipe prompt builds to a beat, but the measured pulse is not steady.")
    drive = (tl.get("drive") or {}).get("kind")
    if drive == "narration-led" and not re.search(r"words|wpm|words per minute", recipe, re.I):
        warn.append("FIX narration-led film: give the word count, pace and caption rule in the recipe.")


def check_prose(prose: str, tl: dict, warn: list) -> None:
    """Compare timing / camera / sound claims in the writer's prose with the measurements."""
    nframes = tl["video"]["frames"]
    bounds = tl.get("transitions") or []
    pivots = sorted({b["pivot"] for b in bounds} | {b["start"] for b in bounds})
    hard = sorted(b["start"] for b in bounds if b["kind"] in ("cut", "jump cut"))
    shots = tl["shots"]
    # frame references past the end
    for m in re.finditer(r"\bf(\d{1,6})\b", prose):
        k = int(m.group(1))
        if k >= nframes:
            warn.append(f"CONTRADICTION f{k} is past the last frame (f{nframes - 1}).")
    # "cut at fN"
    for m in re.finditer(r"\bcuts?\s+(?:at|on|lands at|to)\s+f(\d+)", prose, re.I):
        k = int(m.group(1))
        if pivots and min(abs(k - p) for p in pivots) > 1:
            near = min(pivots, key=lambda p: abs(p - k))
            warn.append(f"CONTRADICTION the prose puts a cut at f{k}; the nearest measured boundary is f{near}.")
    # shot count
    for m in re.finditer(r"\b(\d+)\s+shots\s+(?:in all|in total|total)\b|\b(?:film|video)\s+(?:has|is|runs)\s+(\d+)\s+shots",
                         prose, re.I):
        k = int(m.group(1) or m.group(2))
        if k != len(shots):
            warn.append(f"CONTRADICTION the prose says {k} shots; {len(shots)} were measured.")
    # hard cut count
    for m in re.finditer(r"\b(\d+)\s+hard cuts\b", prose, re.I):
        if int(m.group(1)) != len(hard):
            warn.append(f"CONTRADICTION the prose says {m.group(1)} hard cuts; {len(hard)} were measured.")
    # transitions with a length
    kinds = {"dissolve": "dissolve", "wipe": "wipe", "dip to black": "dip to black", "dip to white": "dip to white",
             "whip": "whip", "flash": "flash"}
    for word, key in kinds.items():
        pats = (rf"\b{word}\w*\b[^.\n]{{0,30}}?\b(\d+)\s*(?:f|frames)\b",   # "dissolve of 15 f"
                rf"\b(\d+)\s*(?:f|frames?)\s+(?:\w+\s+)?{word}")             # "15 f dissolve", "15-frame soft dissolve"
        for m in (m for pat in pats for m in re.finditer(pat, prose.replace("-frame", " frame"), re.I)):
            k = int(m.group(1))
            lens = [b["length"] for b in bounds if key in b["kind"]]
            if lens and min(abs(k - x) for x in lens) > 2:
                warn.append(f"CONTRADICTION the prose gives a {word} of {k} f; measured {word} lengths: "
                            f"{sorted(set(lens))} f.")
            if not lens and k > 1:
                warn.append(f"CONTRADICTION the prose describes a {k} f {word}, but none was measured "
                            "(check the strips; if you see one, say 'measured as <type>' too).")
    # zoom factors
    zooms = [s["camera"].get("zoom") for s in shots if isinstance(s.get("camera"), dict) and s["camera"].get("zoom")]
    for m in re.finditer(r"(?:[x×]\s?(\d\.\d{1,3}))\s*(?:push|pull|zoom|scale)|(?:push|pull|zoom|scale)[^.\n]{0,20}?[x×]\s?(\d\.\d{1,3})",
                         prose, re.I):
        z = float(m.group(1) or m.group(2))
        if zooms and min(abs(z - x) for x in zooms) > 0.04:
            warn.append(f"CONTRADICTION the prose gives a x{z} move; measured zooms: "
                        f"{sorted({round(x, 2) for x in zooms if abs(x - 1) > 0.02})}.")
    # tempo
    tempo = (tl.get("audio") or {}).get("tempo")
    plate8 = re.search(r"## Plate 8.*?(?=## Plate 9|\Z)", prose, re.S)
    outside8 = prose.replace(plate8.group(0), "") if plate8 else prose
    if tempo:
        for m in re.finditer(r"(\d{2,3}(?:\.\d)?)\s*BPM", outside8):
            b = float(m.group(1))
            if all(abs(b - t) / t > 0.04 for t in (tempo, tempo * 2, tempo / 2)):
                warn.append(f"CONTRADICTION the prose says {b:g} BPM; measured {tempo} BPM.")
    steady = (tl.get("audio") or {}).get("steady")
    drive = (tl.get("drive") or {}).get("kind")
    if re.search(r"\bmusic-led\b", prose, re.I) and drive != "music-led" and not steady:
        warn.append("CONTRADICTION the prose calls the film music-led, but the pulse is not steady "
                    f"(measured drive: {drive}).")
    # type below the phone minimum
    h = tl["video"]["output_1080p"][1]
    minimum = (tl.get("type") or {}).get("phone_min_cap", 0.021) * h
    for m in re.finditer(r"cap(?:[- ]height)?\D{0,12}?(\d{2,3})\s*px", prose, re.I):
        if int(m.group(1)) < minimum - 0.5:
            warn.append(f"FIX a cap height of {m.group(1)} px is below the phone minimum ({minimum:.0f} px).")


def run(folder: Path) -> dict:
    warn: list[str] = []
    src = json.loads((folder / "data" / "source.json").read_text()) if (folder / "data" / "source.json").exists() else {}
    slug = src.get("slug") or folder.name
    drafts = sorted(folder.glob("*.blueprint.draft.md"))
    if not drafts:
        return {"status": "error", "reason": f"no *.blueprint.draft.md in {folder}",
                "fix": "Copy assets/blueprint-template.md to the draft path dissect.py printed and fill it."}
    draft = drafts[0].read_text()
    measured_path = folder / "measured.md"
    tl_path = folder / "data" / "timeline.json"
    if not measured_path.exists() or not tl_path.exists():
        return {"status": "error", "reason": "measured.md or data/timeline.json missing: run the measure step first"}
    blocks = _blocks(measured_path.read_text())
    tl = json.loads(tl_path.read_text())
    plan_path = folder / "plan.json"
    plan = {}
    if plan_path.exists():
        try:
            plan = json.loads(plan_path.read_text())
        except json.JSONDecodeError as e:
            warn.append(f"FIX plan.json is not valid JSON: {e}")
    else:
        warn.append("MISSING plan.json next to the draft.")

    # measured keys: each exactly once
    used = MEASURED_RE.findall(draft)
    for key in blocks:
        c = used.count(key)
        if c == 0:
            warn.append(f"MISSING {{{{measured:{key}}}}} was removed from the draft; put it back where the "
                        "template had it.")
        elif c > 1:
            warn.append(f"FIX {{{{measured:{key}}}}} appears {c} times; keep it once.")
    for key in set(used) - set(blocks):
        warn.append(f"FIX {{{{measured:{key}}}}} is not a measured block.")
    prose = NOTE_RE.sub("", draft)
    fills = FILL_RE.findall(prose)
    if fills:
        warn.append(f"MISSING {len(fills)} [[fill]] markers left, first: {fills[0]}")
    check_prose(MEASURED_RE.sub("", prose), tl, warn)
    check_plan(plan, tl, warn)
    recipe = plan.get("recipe_prompt", "")
    check_recipe(recipe, tl, warn)

    out = MEASURED_RE.sub(lambda m: blocks.get(m.group(1), f"(measured block {m.group(1)} missing)"), prose)
    out = out.replace("{{scales_table}}", scales_table(tl, plan, warn) if plan.get("scales") else "")
    out = out.replace("{{length_cuts}}", length_cuts(tl, plan, warn) if plan.get("scales") else "")
    out = out.replace("{{aspect_table}}", aspect_table(tl))
    recipe_md = ""
    if recipe:
        recipe_md = "## Recipe prompt\n\nPaste into Claude Code or any coding agent, with the slots filled:\n\n" \
                    "```text\n" + recipe.strip() + "\n```\n"
    out = out.replace("{{recipe}}", recipe_md)
    out = out.replace("{{SLUG}}", slug)
    out = re.sub(r"\n{3,}", "\n\n", out).strip() + "\n"
    bp = folder / f"{slug}.blueprint.md"
    bp.write_text(out)
    tl_out = dict(tl)
    tl_out["plan"] = plan
    tl2 = folder / f"{slug}.timeline.json"
    tl2.write_text(json.dumps(tl_out, indent=1, ensure_ascii=False))
    order = {"CONTRADICTION": 0, "FIX": 1, "MISSING": 2, "NOTE": 3}
    warn.sort(key=lambda w: order.get(w.split()[0], 3))
    return {"status": "ok", "blueprint": str(bp), "timeline": str(tl2), "warnings": warn,
            "clean": not any(w.startswith(("CONTRADICTION", "FIX")) for w in warn)}
