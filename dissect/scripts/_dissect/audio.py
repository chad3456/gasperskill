"""Sound: loudness (EBU R128), the beat grid and whether it is steady, sound cues, silences."""
from __future__ import annotations

import re
import subprocess
from pathlib import Path

import numpy as np

from .common import log, run


def extract_wav(path: Path, out: Path, sr: int, max_seconds: float | None) -> Path | None:
    cmd = ["ffmpeg", "-v", "error", "-nostdin", "-y", "-i", str(path)]
    if max_seconds:
        cmd += ["-t", f"{max_seconds:.3f}"]
    cmd += ["-vn", "-ac", "1", "-ar", str(sr), "-c:a", "pcm_s16le", str(out)]
    res = run(cmd, check=False)
    return out if res.returncode == 0 and out.exists() and out.stat().st_size > 1000 else None


_SUMMARY = {
    "integrated_lufs": r"I:\s+(-?[\d.]+|-inf)\s+LUFS",
    "lra_lu": r"LRA:\s+(-?[\d.]+)\s+LU",
    "true_peak_dbtp": r"Peak:\s+(-?[\d.]+|-inf)\s+dBFS",
}


def loudness(path: Path, max_seconds: float | None) -> dict:
    """Integrated loudness, range, true peak, and the short-term curve (every 0.1 s)."""
    cmd = ["ffmpeg", "-nostats", "-hide_banner", "-nostdin", "-i", str(path)]
    if max_seconds:
        cmd += ["-t", f"{max_seconds:.3f}"]
    cmd += ["-vn", "-af", "ebur128=peak=true:framelog=verbose", "-f", "null", "-"]
    res = subprocess.run(cmd, capture_output=True, text=True)
    err = res.stderr
    out: dict = {}
    summary = err[err.rfind("Summary:"):] if "Summary:" in err else ""
    for key, pat in _SUMMARY.items():
        m = re.search(pat, summary)
        if m:
            v = m.group(1)
            out[key] = None if "inf" in v else float(v)
    curve_t, curve_m, curve_s = [], [], []
    for m in re.finditer(r"t:\s*([\d.]+)\s+TARGET:.*?M:\s*(-?[\d.]+|-inf)\s+S:\s*(-?[\d.]+|-inf)", err):
        curve_t.append(float(m.group(1)))
        curve_m.append(-70.0 if "inf" in m.group(2) else max(-70.0, float(m.group(2))))
        curve_s.append(-70.0 if "inf" in m.group(3) else max(-70.0, float(m.group(3))))
    out["momentary"] = {"t": curve_t, "lufs": curve_m}
    out["short_term"] = {"t": curve_t, "lufs": curve_s}
    return out


def analyse(wav: Path, fps: float, cut_frames: list[int]) -> dict:
    """Beat grid, steadiness, cues and silences from a mono wav."""
    import librosa

    y, sr = librosa.load(str(wav), sr=22050, mono=True)
    if len(y) < sr // 2:
        return {"note": "audio too short"}
    hop = 512
    rms = librosa.feature.rms(y=y, hop_length=hop)[0]
    rms_db = 20 * np.log10(np.maximum(rms, 1e-6))
    times = librosa.frames_to_time(np.arange(len(rms)), sr=sr, hop_length=hop)
    onset_env = librosa.onset.onset_strength(y=y, sr=sr, hop_length=hop)

    # beat grid ---------------------------------------------------------------
    tempo, beats = librosa.beat.beat_track(onset_envelope=onset_env, sr=sr, hop_length=hop, units="time")
    tempo = float(np.atleast_1d(tempo)[0]) if np.size(tempo) else 0.0
    beats = [float(b) for b in np.atleast_1d(beats)]
    ibi = np.diff(beats) if len(beats) > 2 else np.array([])
    cv = float(ibi.std() / ibi.mean()) if len(ibi) > 2 and ibi.mean() > 0 else 1.0
    if len(beats) >= 6:
        # librosa's beats sit on its own tempo grid: snap each to the onset peak near it (sub-hop, parabolic)
        # and fit a line through them, which is far finer than the tempo bins.
        snapped = []
        w = max(1, int(0.06 * sr / hop))
        for b in beats:
            c = int(round(b * sr / hop))
            lo, hi = max(1, c - w), min(len(onset_env) - 2, c + w)
            if hi <= lo:
                continue
            k = lo + int(np.argmax(onset_env[lo:hi + 1]))
            y0, y1, y2 = onset_env[k - 1], onset_env[k], onset_env[k + 1]
            den = y0 - 2 * y1 + y2
            frac = 0.5 * (y0 - y2) / den if abs(den) > 1e-9 else 0.0
            snapped.append((k + float(np.clip(frac, -0.5, 0.5))) * hop / sr)
        if len(snapped) >= 6:
            period = float(np.polyfit(np.arange(len(snapped)), snapped, 1)[0])
            if period > 0:
                tempo = 60.0 / period
                beats = snapped
    # pulse clarity: autocorrelation of the onset envelope at the beat period
    clarity = 0.0
    if tempo > 0:
        env = onset_env - onset_env.mean()
        ac = np.correlate(env, env, mode="full")[len(env) - 1:]
        ac /= ac[0] + 1e-9
        lag = int(round(60.0 / tempo * sr / hop))
        if 1 < lag < len(ac):
            clarity = float(ac[max(1, lag - 1):lag + 2].max())
    steady = len(beats) >= 8 and cv < 0.08 and clarity > 0.25
    beat_frames = [int(round(b * fps)) for b in beats]

    # do the cuts follow the beat? ---------------------------------------------
    on_beat = None
    if beats and cut_frames and tempo > 0:
        tol = max(2, round(0.07 * fps))
        hits = sum(1 for c in cut_frames if min(abs(c - bf) for bf in beat_frames) <= tol)
        chance = min(1.0, (2 * tol + 1) / (fps * 60.0 / tempo))
        on_beat = {"cuts": len(cut_frames), "on_beat": hits, "share": round(hits / len(cut_frames), 2),
                   "chance": round(chance, 2), "tolerance_frames": tol,
                   "follows_beat": bool(steady and hits / len(cut_frames) >= max(0.5, 2 * chance))}

    # cues: strong onsets ------------------------------------------------------
    peaks = librosa.util.peak_pick(onset_env, pre_max=3, post_max=3, pre_avg=10, post_avg=10,
                                   delta=0.0, wait=int(0.12 * sr / hop))
    cues = []
    if len(peaks):
        strengths = onset_env[peaks]
        thr = max(float(np.percentile(onset_env, 97)), float(strengths.mean() + strengths.std()))
        cent = librosa.feature.spectral_centroid(y=y, sr=sr, hop_length=hop)[0]
        for pk in peaks:
            if onset_env[pk] < thr:
                continue
            t = float(times[min(pk, len(times) - 1)])
            c = float(cent[min(pk, len(cent) - 1)])
            band = "low" if c < 600 else ("high" if c > 3500 else "mid")
            # rise before the peak: a long rise reads as a swell / whoosh
            j = pk
            while j > 0 and rms_db[j - 1] < rms_db[j] - 0.3 and pk - j < int(1.0 * sr / hop):
                j -= 1
            rise = float(times[pk] - times[j])
            # decay to -12 dB
            k = pk
            while k < len(rms_db) - 1 and rms_db[k] > rms_db[pk] - 12 and k - pk < int(2 * sr / hop):
                k += 1
            decay = float(times[k] - times[pk])
            kind = "swell/whoosh" if rise > 0.18 else ({"low": "low hit", "mid": "hit", "high": "tick/click"}[band])
            cues.append({"t": round(t, 3), "frame": int(round(t * fps)), "strength": round(float(onset_env[pk] / onset_env.max()), 2),
                         "band": band, "kind": kind, "rise_s": round(rise, 2), "decay_s": round(decay, 2)})
        cues = cues[:400]
    for c in cues:
        c["on_cut"] = bool(cut_frames) and min(abs(c["frame"] - cf) for cf in cut_frames) <= 2

    # silences ----------------------------------------------------------------
    silences = []
    quiet = rms_db < -45
    i = 0
    while i < len(quiet):
        if quiet[i]:
            j = i
            while j + 1 < len(quiet) and quiet[j + 1]:
                j += 1
            if times[j] - times[i] >= 0.3:
                silences.append({"start": round(float(times[i]), 2), "end": round(float(times[j]), 2)})
            i = j + 1
        else:
            i += 1

    # coarse character ---------------------------------------------------------
    flat = float(np.median(librosa.feature.spectral_flatness(y=y, hop_length=hop)))
    log(f"  tempo {tempo:.1f} BPM, steady={steady}, cues={len(cues)}")
    return {"tempo": round(tempo, 1), "beats": [round(b, 3) for b in beats], "beat_frames": beat_frames,
            "ibi_cv": round(cv, 3), "pulse_clarity": round(clarity, 2), "steady": bool(steady),
            "cuts_on_beat": on_beat, "cues": cues, "silences": silences,
            "spectral_flatness": round(flat, 4),
            "rms_db": {"step_s": round(hop / sr, 4), "values": [round(float(v), 1) for v in rms_db[::4]],
                       "every": 4}}
