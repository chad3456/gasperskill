"""Speech: transcript with word timings (faster-whisper) and a voice profile (Praat via parselmouth)."""
from __future__ import annotations

import math
import os
from pathlib import Path

import numpy as np

from .common import log

MODELS = {"quick": "base", "standard": "small", "deep": "medium"}


def transcribe(wav16: Path, depth: str, lang: str | None) -> dict:
    """Return {language, words:[{w,start,end}], segments:[{start,end,text}]} or {error}."""
    model_name = os.environ.get("DISSECT_WHISPER_MODEL") or MODELS.get(depth, "small")
    try:
        from faster_whisper import WhisperModel
    except Exception as e:  # noqa: BLE001
        return {"error": f"faster-whisper not importable: {e}"}
    log(f"transcribing with Whisper '{model_name}' (first use downloads the model) ...")
    try:
        threads = max(1, (os.cpu_count() or 4) - 1)
        model = WhisperModel(model_name, device="cpu", compute_type="int8", cpu_threads=threads)
    except Exception as e:  # noqa: BLE001 - usually a blocked or failed model download
        return {"error": f"could not load Whisper model '{model_name}': {str(e).splitlines()[0][:300]}",
                "fix": "Check internet access to huggingface.co, or set DISSECT_WHISPER_MODEL to a local "
                       "CTranslate2 model folder."}
    try:
        segs, info = model.transcribe(str(wav16), language=lang, word_timestamps=True, vad_filter=True,
                                      condition_on_previous_text=False, beam_size=5)
        words, segments = [], []
        for s in segs:
            segments.append({"start": round(s.start, 3), "end": round(s.end, 3), "text": s.text.strip()})
            for w in s.words or []:
                words.append({"w": w.word.strip(), "start": round(w.start, 3), "end": round(w.end, 3),
                              "p": round(w.probability, 2)})
    except Exception as e:  # noqa: BLE001
        return {"error": f"transcription failed: {str(e)[:300]}"}
    log(f"  {len(words)} words, language {info.language} ({info.language_probability:.2f})")
    return {"model": model_name, "language": info.language,
            "language_probability": round(info.language_probability, 2), "words": words, "segments": segments}


def pace(words: list[dict], duration: float) -> dict:
    if not words:
        return {"words": 0}
    first, last = words[0]["start"], words[-1]["end"]
    span = max(0.1, last - first)
    gaps = [(words[i]["start"] - words[i - 1]["end"], words[i - 1]["end"]) for i in range(1, len(words))]
    pauses = [(g, t) for g, t in gaps if g >= 0.35]
    spoken = sum(w["end"] - w["start"] for w in words)
    return {
        "words": len(words),
        "wpm_speaking": round(len(words) / span * 60, 1),
        "wpm_film": round(len(words) / max(duration, 0.1) * 60, 1),
        "first_word_s": round(first, 2),
        "words_first_3s": sum(1 for w in words if w["start"] < 3.0),
        "speech_coverage": round(min(1.0, spoken / max(duration, 0.1)), 2),
        "pauses_over_350ms": len(pauses),
        "longest_pause": {"s": round(max(pauses)[0], 2), "at": round(max(pauses)[1], 2)} if pauses else None,
    }


def voice(wav: Path, words: list[dict] | None) -> dict:
    """Pitch level and movement, loudness dynamics. Described as an archetype, never an identity."""
    try:
        import parselmouth
    except Exception as e:  # noqa: BLE001
        return {"error": f"parselmouth not importable: {e}"}
    snd = parselmouth.Sound(str(wav))
    pitch = snd.to_pitch(time_step=0.01, pitch_floor=65, pitch_ceiling=500)
    f0 = pitch.selected_array["frequency"]
    t = pitch.xs()
    if words:
        mask = np.zeros_like(t, bool)
        for w in words:
            mask |= (t >= w["start"]) & (t <= w["end"])
        f0 = f0[mask]
    f0 = f0[f0 > 0]
    if len(f0) < 30:
        return {"voiced": False, "note": "little or no voiced speech found"}
    med = float(np.median(f0))
    p10, p90 = float(np.percentile(f0, 10)), float(np.percentile(f0, 90))
    st = 12 * np.log2(f0 / med)
    inten = snd.to_intensity(minimum_pitch=75)
    iv = inten.values[0]
    iv = iv[np.isfinite(iv) & (iv > 30)]
    level = "low" if med < 125 else ("high" if med > 210 else "mid")
    movement = "flat" if st.std() < 2.0 else ("animated" if st.std() > 4.0 else "moderate")
    return {
        "voiced": True,
        "median_hz": round(med, 1),
        "range_hz": [round(p10, 1), round(p90, 1)],
        "range_semitones": round(12 * math.log2(p90 / p10), 1) if p10 > 0 else None,
        "movement_st_sd": round(float(st.std()), 2),
        "dynamics_db": round(float(np.percentile(iv, 90) - np.percentile(iv, 10)), 1) if len(iv) else None,
        "archetype": f"{level} pitch, {movement} delivery",
    }
