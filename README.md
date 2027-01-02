# gasperskill

Claude skills. Each folder with a `SKILL.md` is one skill.

## dissect

Reverse-engineers a video (YouTube, TikTok, Instagram, X, Vimeo, Reddit, or a local file) into a
frame-accurate blueprint for making new videos in the same format, then scores a rebuild against it.
See [`dissect/SKILL.md`](dissect/SKILL.md).

```
dissect/
  SKILL.md                     instructions Claude follows
  scripts/dissect.py           measure | assemble | check   (run with uv)
  scripts/doctor.py            checks requirements, prints install commands
  scripts/_dissect/            the measuring code (cuts, motion, sound, speech, text, sheets, reports)
  assets/blueprint-template.md the blueprint Claude fills in
  references/                  field guide and download notes
tests/
  make_test_video.py           synthetic film with known cuts, transitions and moves
  test_end_to_end.py           runs the whole pipeline on it and checks the numbers
```

### Install the skill

- **Claude Code**: copy (or symlink) the `dissect/` folder into `~/.claude/skills/` (all projects) or
  `.claude/skills/` (one project).
- **claude.ai**: zip the `dissect/` folder and upload it under Settings → Capabilities → Skills.

Then share a video link and ask for a breakdown ("dissect this", "make a video like this").

### Requirements

ffmpeg and [uv](https://docs.astral.sh/uv/). `uv run` installs the Python packages on first use
(about 600 MB). Whisper speech models download on first transcription (140 MB to 1.5 GB). On-screen text
is read with Apple Vision on macOS or tesseract elsewhere (optional). Check with:

```bash
python3 dissect/scripts/doctor.py --net
```

### Run it by hand

```bash
uv run dissect/scripts/dissect.py "https://www.youtube.com/shorts/..." --depth standard
uv run dissect/scripts/dissect.py assemble dissections/<folder>
uv run dissect/scripts/dissect.py check my_render.mp4 --ref dissections/<folder>
```

### Test

```bash
python3 tests/test_end_to_end.py
```

Builds two synthetic films (16:9 and 9:16) with a known cut, dissolve, dip to black, flash, wipe,
fade-out, camera push and pan and a 120 BPM click track, measures them and checks every number.
No network needed beyond PyPI (speech is skipped).

## diary

An interactive notebook website: the diary of a student everybody forgot, who stays away from people
because the lights go out around him. Fourteen story pages, each with something to do, then pages that never run out. Original character and drawings, plain HTML, CSS and JavaScript, no build step. Open
`diary/index.html`. Story words are in `diary/diary.js`, drawings in `diary/art.js`, the endless
pages in `diary/endless.js`. Test with `node tests/test_diary.js`.

Readers can write their own dated pages and put stickers on any page (`diary/stickers.js`), including photos
and short clips redrawn as pencil lines. That all stays in the reader's browser; the contents list can save
and restore a copy.

The owner can sign in (contents list, "I own this diary") and choose which written pages everyone sees. Those
live in a private `diary` schema in Supabase, reached only through `api/pages.js` and the `diary_*` functions.

The pens tool has glitter gel pens, for drawing or for your own words. Your pages can use 1990s margin papers.
`diary/cards.js` holds "Nobodies, series one": nine original trading cards in three packs, and a maker for your own.

Real Substack notes become pages straight after the story, newest first. Put the handle in
`diary/substack.json`; `api/notes.js` reads the notes on Vercel, and `diary/notes.json` is the copy used
when Substack can't be reached (`node diary/save-notes.js` refreshes it). Shares with no words of your own
are skipped; to drop a note, add its number to `hide` in `diary/substack.json`.

## emperor

A strategy board game of Indian politics and mythology for 3 to 5 players, playable in a browser
against bots or around one screen. Built from [`dissect/strategy-game.md`](dissect/strategy-game.md).
Open `emperor/index.html`, or print the PDFs in `emperor/print/`. See [`emperor/README.md`](emperor/README.md).
