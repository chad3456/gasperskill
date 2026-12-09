#!/usr/bin/env python3
"""End-to-end regression test: synthetic films with known answers -> dissect.py -> check the numbers.

    python3 tests/test_end_to_end.py [--keep]

Needs ffmpeg and uv. Uses no network except PyPI on first run (speech is skipped).
Checks: every planned transition is found with the right type and length (within 1-2 frames),
the camera push and pan, the tempo, the sheets, assemble's contradiction finder, and check's score.
"""
from __future__ import annotations

import json
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DISSECT = ROOT / "dissect" / "scripts" / "dissect.py"
MAKE = ROOT / "tests" / "make_test_video.py"
FAILS: list[str] = []


def ok(cond: bool, msg: str) -> None:
    print(("  pass  " if cond else "  FAIL  ") + msg)
    if not cond:
        FAILS.append(msg)


def run_json(cmd: list[str]) -> dict:
    res = subprocess.run(cmd, capture_output=True, text=True)
    try:
        return json.loads(res.stdout)
    except json.JSONDecodeError:
        print(res.stderr[-3000:])
        raise


def film_case(work: Path, size: str) -> Path:
    fx = work / f"fx-{size}"
    subprocess.run([sys.executable, str(MAKE), str(fx), "--size", size], check=True, capture_output=True)
    exp = json.loads((fx / "expected.json").read_text())
    out = work / f"out-{size}"
    summ = run_json(["uv", "run", "-q", str(DISSECT), str(fx / "test_film.mp4"), "--out", str(out), "--no-speech"])
    print(f"\n[{size}] {summ.get('status')} -> {out}")
    ok(summ.get("status") == "ok", "measure finishes")
    tl = json.loads((out / "data" / "timeline.json").read_text())
    bounds = tl["transitions"]

    def find(kind_word, start, frames, tol_start=2, tol_len=2):
        for b in bounds:
            if kind_word in b["kind"] and abs(b["start"] - start) <= tol_start and abs(b["length"] - frames) <= tol_len:
                return b
        return None

    e = {t["kind"]: t for t in exp["transitions"]}
    ok(any(b["kind"] == "cut" and b["start"] == e["cut"]["frame"] for b in bounds), f"hard cut at f{e['cut']['frame']}")
    ok(find("dissolve", e["fade"]["start"] + 1, e["fade"]["frames"]) is not None,
       f"dissolve {e['fade']['frames']} f near f{e['fade']['start']}")
    ok(find("dip to black", e["fadeblack"]["start"], e["fadeblack"]["frames"]) is not None,
       f"dip to black {e['fadeblack']['frames']} f at f{e['fadeblack']['start']}")
    ok(any("flash" in b["kind"] and abs(b["start"] - e["fadewhite"]["start"]) <= 2 for b in bounds),
       f"flash near f{e['fadewhite']['start']}")
    ok(find("wipe", e["wipeleft"]["start"] + 1, e["wipeleft"]["frames"]) is not None,
       f"wipe {e['wipeleft']['frames']} f near f{e['wipeleft']['start']}")
    ok(any("fade out" in b["kind"] and abs(b["start"] - e["fade out to black"]["start"]) <= 2 for b in bounds),
       "fade out to black at the end")
    ok(len(tl["shots"]) == 6, f"6 shots (got {len(tl['shots'])})")
    s1 = tl["shots"][0]["camera"]
    ok(abs(s1.get("zoom", 0) - exp["push_scale"]) < 0.03, f"S1 push x{exp['push_scale']} (got x{s1.get('zoom')})")
    s2 = tl["shots"][1]["camera"]
    ok("pan right" in s2.get("kind", ""), f"S2 pans right (got {s2.get('kind')})")
    tempo = tl["audio"].get("tempo") or 0
    ok(abs(tempo - exp["tempo"]) < 1.5, f"tempo {exp['tempo']} BPM (got {tempo})")
    for name in ("hook.jpg", "shots.jpg", "transitions-1.jpg", "cover.jpg"):
        ok((out / "sheets" / name).exists(), f"sheet {name}")
    import re
    blocks = len(re.findall(r"<!-- measured:[a-z]+ -->", (out / "measured.md").read_text()))
    ok(blocks == 11, f"11 measured blocks (got {blocks})")
    return out


def assemble_case(out: Path) -> None:
    tpl = (ROOT / "dissect" / "assets" / "blueprint-template.md").read_text()
    import re
    draft = re.sub(r"\[\[fill[^\]]*\]\]", "filled", tpl)
    draft = draft.replace("**Signature move**: filled", "**Signature move**: a x1.60 push, then a 9 f dissolve.")
    src = json.loads((out / "data" / "source.json").read_text())
    (out / f"{src['slug']}.blueprint.draft.md").write_text(draft)
    (out / "plan.json").write_text(json.dumps({
        "why_it_works": "test 1", "avoid": ["a", "b", "c", "d"],
        "scales": [{"shot": i, "scales": "scales", "why": "x"} for i in range(1, 7)],
        "routes": {"minimum": {"stack": ["x"]}, "full": {"stack": ["y"], "handoffs": ["z"]}},
        "recipe_prompt": "Make a short film."}))
    res = run_json(["uv", "run", "-q", str(DISSECT), "assemble", str(out)])
    w = " | ".join(res.get("warnings", []))
    print("\n[assemble]")
    ok(res.get("status") == "ok", "assemble finishes")
    ok("dissolve of 9 f" in w, "flags the wrong dissolve length")
    ok("x1.6" in w, "flags the wrong push factor")
    ok("recipe prompt is" in w, "flags a too-short recipe")
    ok(Path(res["blueprint"]).exists() and "{{measured:" not in Path(res["blueprint"]).read_text(),
       "blueprint has every measured block pasted in")


def check_case(out: Path, film: Path) -> None:
    res = run_json(["uv", "run", "-q", str(DISSECT), "check", str(film), "--ref", str(out), "--json"])
    print("\n[check]")
    ok(res.get("status") == "ok", "check finishes")
    b = res.get("breakdown", {})
    ok(b.get("cuts") == 35.0 and b.get("brightness", 0) >= 19.5, f"the film matches itself on cuts and light ({b})")


def main() -> int:
    keep = "--keep" in sys.argv
    work = Path(tempfile.mkdtemp(prefix="dissect-test-"))
    try:
        out = film_case(work, "1280x720")
        assemble_case(out)
        check_case(out, work / "fx-1280x720" / "test_film.mp4")
        film_case(work, "720x1280")
    finally:
        if keep:
            print(f"\nkept {work}")
        else:
            shutil.rmtree(work, ignore_errors=True)
    print(f"\n{'ALL PASSED' if not FAILS else f'{len(FAILS)} FAILED'}")
    return 1 if FAILS else 0


if __name__ == "__main__":
    sys.exit(main())
