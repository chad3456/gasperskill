#!/usr/bin/env python3
"""Make a synthetic test film with known cuts, transitions and moves, plus expected.json.

    python3 tests/make_test_video.py <out_dir> [--fps 30] [--size 1280x720]

Only needs ffmpeg. The film (about 12 s):
  S1 camera push x1.30 on a still          -> cut
  S2 pan left->right across a wide still   -> dissolve 15 f
  S3 test pattern with a big title         -> dip to black (fadeblack 18 f)
  S4 cellular pattern                      -> flash (fadewhite 4 f)
  S5 colour test source                    -> wipe left 15 f
  S6 bars with a caption, fades out to black over the last 15 f
Audio: a click every 0.5 s (120 BPM) with a low hit on the hard cut.
"""
from __future__ import annotations

import argparse
import json
import subprocess
import sys
from pathlib import Path


def sh(cmd):
    subprocess.run(cmd, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE)


def find_font() -> str | None:
    for p in ("/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
              "/System/Library/Fonts/Supplemental/Arial Bold.ttf", "/Library/Fonts/Arial Bold.ttf",
              "C:/Windows/Fonts/arialbd.ttf"):
        if Path(p).exists():
            return p
    return None


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("out", type=Path)
    ap.add_argument("--fps", type=int, default=30)
    ap.add_argument("--size", default="1280x720")
    a = ap.parse_args()
    out: Path = a.out
    out.mkdir(parents=True, exist_ok=True)
    W, H = map(int, a.size.split("x"))
    fps = a.fps
    font = find_font()
    tmp = out / "parts"
    tmp.mkdir(exist_ok=True)

    # stills
    sh(["ffmpeg", "-y", "-f", "lavfi", "-i", f"mandelbrot=s={W * 2}x{H * 2}:end_pts=1", "-frames:v", "1",
        str(tmp / "still_a.png")])
    sh(["ffmpeg", "-y", "-f", "lavfi", "-i", f"mandelbrot=s={W * 3}x{H}:end_pts=1:start_scale=1.5", "-frames:v", "1",
        str(tmp / "still_b.png")])

    def text(label, size, y):
        if not font:
            return ""
        return (f",drawtext=fontfile='{font}':text='{label}':fontsize={size}:fontcolor=white:"
                f"borderw=4:bordercolor=black:x=(w-text_w)/2:y={y}")

    shots = [  # (name, seconds, ffmpeg args)
        ("s1", 2.0, ["-loop", "1", "-i", str(tmp / "still_a.png"), "-vf",
                     f"scale={W * 4}:{H * 4},zoompan=z='1+0.30*on/{int(2 * fps) - 1}':"
                     f"x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=1:s={W}x{H}:fps={fps}"]),
        ("s2", 2.5, ["-loop", "1", "-i", str(tmp / "still_b.png"), "-vf",
                     f"fps={fps},crop={W}:{H}:x='({W * 3}-{W})*t/2.5':y=0"]),
        ("s3", 2.5, ["-f", "lavfi", "-i", f"testsrc2=s={W}x{H}:r={fps}", "-vf",
                     "null" + text("BIG TITLE", H // 7, f"{H // 6}")]),
        ("s4", 2.0, ["-f", "lavfi", "-i", f"cellauto=s={W // 4}x{H // 4}:r={fps}:rule=110:random_fill_ratio=0.5",
                     "-vf", f"scale={W}:{H}:flags=neighbor,format=yuv420p"]),
        ("s5", 2.0, ["-f", "lavfi", "-i", f"rgbtestsrc=s={W}x{H}:r={fps}", "-vf", "hue=h=t*40"]),
        ("s6", 2.0, ["-f", "lavfi", "-i", f"smptehdbars=s={W}x{H}:r={fps}", "-vf",
                     "null" + text("a small caption line", H // 16, f"h-{H // 5}")]),
    ]
    for name, secs, args in shots:
        sh(["ffmpeg", "-y", *args, "-t", str(secs), "-r", str(fps), "-pix_fmt", "yuv420p", "-an",
            "-c:v", "libx264", "-crf", "18", "-preset", "veryfast", str(tmp / f"{name}.mp4")])

    # transitions between consecutive shots: (xfade name, frames) or None for a hard cut
    trans = [None, ("fade", 15), ("fadeblack", 18), ("fadewhite", 4), ("wipeleft", 15)]
    inputs = []
    for name, _, _ in shots:
        inputs += ["-i", str(tmp / f"{name}.mp4")]
    chain = [f"[{i}:v]settb=AVTB,setpts=PTS-STARTPTS,fps={fps}[in{i}]" for i in range(len(shots))]
    cur, cur_len = "[in0]", shots[0][1]
    expected = []
    for i, tr in enumerate(trans, start=1):
        nxt = f"[in{i}]"
        label = f"[v{i}]"
        if tr is None:
            chain.append(f"{cur}{nxt}concat=n=2:v=1:a=0,settb=AVTB,fps={fps}{label}")
            expected.append({"kind": "cut", "frame": round(cur_len * fps)})
            cur_len += shots[i][1]
        else:
            kind, nf = tr
            dur = nf / fps
            off = cur_len - dur
            chain.append(f"{cur}{nxt}xfade=transition={kind}:duration={dur:.4f}:offset={off:.4f}{label}")
            expected.append({"kind": kind, "start": round(off * fps), "frames": nf})
            cur_len = cur_len + shots[i][1] - dur
        cur = label
    total_frames = round(cur_len * fps)
    fade_n = 15
    chain.append(f"{cur}fade=t=out:start_frame={total_frames - fade_n}:nb_frames={fade_n},format=yuv420p[vout]")
    expected.append({"kind": "fade out to black", "start": total_frames - fade_n, "frames": fade_n})

    # audio: 120 BPM clicks plus a low hit on the hard cut
    cut_t = shots[0][1]
    aexpr = (f"0.5*sin(2*PI*1500*t)*exp(-60*mod(t,0.5))"
             f"+0.9*sin(2*PI*55*t)*exp(-8*(t-{cut_t}))*gte(t,{cut_t})")
    film = out / "test_film.mp4"
    sh(["ffmpeg", "-y", *inputs, "-f", "lavfi", "-t", f"{cur_len:.3f}", "-i", f"aevalsrc='{aexpr}':s=48000",
        "-filter_complex", ";".join(chain), "-map", "[vout]", "-map", f"{len(shots)}:a",
        "-c:v", "libx264", "-crf", "18", "-preset", "veryfast", "-pix_fmt", "yuv420p", "-r", str(fps),
        "-c:a", "aac", "-b:a", "160k", "-shortest", str(film)])
    meta = {"fps": fps, "size": [W, H], "frames": total_frames, "seconds": round(cur_len, 3),
            "transitions": expected, "push_scale": 1.30, "pan_shot": 2, "tempo": 120,
            "text": ["BIG TITLE", "a small caption line"] if font else []}
    (out / "expected.json").write_text(json.dumps(meta, indent=1))
    print(json.dumps({"film": str(film), **meta}, indent=1))


if __name__ == "__main__":
    sys.exit(main())
