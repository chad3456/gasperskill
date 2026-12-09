# Blueprint: [[fill: format name, e.g. "Three-beat product reveal"]]

<!--✎ Writer notes look like this and are removed by `dissect.py assemble`.
Rules for the whole blueprint:
- Keep every {{measured:KEY}} line exactly once, where it stands. Do not retype measured tables: cite them
  ("the x1.39 push in S4, plate 5").
- Numbers for every move: start and end frames, scale and travel, keyframes for big moves, easing as a
  cubic-bezier, cadence, blur. Frames are at the reference fps, counted from 0.
- Mark readings that are judgement, not measurement, with "(inferred)". When a heuristic disagrees with the
  frames, trust the frames, keep the number, and say both.
- Brand: the reference's colours, fonts, logo and copy are evidence, not the format. Write slots:
  product film: {{PRODUCT}} {{BRAND_FONT}} {{BRAND_BG}} {{BRAND_ACCENTS}} {{LOGO}} {{CTA_URL}};
  creator video: {{TOPIC}} {{HOST}} {{CHANNEL_LOOK}} {{CTA}}. Match the reference's light, not its hues.
- Quotes from the video: at most ~15 words each. Describe voices and looks as archetypes; never name a
  real person to imitate.
- Replace every [[fill: ...]]; assemble reports any that are left. -->

Reference: [[fill: title, creator, platform, link]] · Dissected [[fill: date]] · Timeline: `{{SLUG}}.timeline.json`

---

## Plate 1 · Format card

<!--✎ 6-8 lines someone could build from if they read nothing else. -->

| | |
|---|---|
| Format | [[fill: one line]] |
| Length · aspect · fps | [[fill: e.g. 38.2 s · 9:16 · 30 fps]] |
| Shots · pace | [[fill: from Timing facts, e.g. 14 shots, average 2.7 s]] |
| Drive | [[fill: narration-led / music-led / picture-led, with the measured reason]] |
| Hook (0-3 s) | [[fill: what happens, with frames]] |
| Signature move | [[fill: one line with its numbers]] |
| Ending | [[fill: payoff, call to action, loop?]] |

## Plate 2 · Why it works

<!--✎ Answer from evidence (times, frames, numbers): what the video promises and when; how the first
1-3 s hold attention (picture, words, text, sound); what drives it. Three reasons, strongest first. -->

1. [[fill: reason, evidence]]
2. [[fill: reason, evidence]]
3. [[fill: reason, evidence]]

Promise: [[fill: what the viewer is promised, at which frame/second]]

## Plate 3 · Structure and beats

<!--✎ Beats with times, frames and shot numbers; re-hooks; payoff; call to action; whether it loops
(does the last frame lead back into the first?). "What's on screen while it's said" is the heart of
the format: pair each beat's words with its picture. -->

| beat | time | frames | shots | job | words (paraphrase) | picture |
|---|---|---|---|---|---|---|
| Hook | [[fill]] | | | | | |
| [[fill]] | | | | | | |
| Payoff / CTA | | | | | | |

## Plate 4 · Timing

{{measured:timing}}

{{measured:shots}}

{{scales_table}}

<!--✎ assemble fills the scales table from plan.json: which shots keep their length (fixed), stretch
(scales) or drop out of the 15 s cut (optional). -->

## Plate 5 · Camera and motion

{{measured:camera}}

<!--✎ For each move worth copying: start and end frames, scale/travel, keyframes at 0/25/50/75/100%,
easing as cubic-bezier, motion blur (shutter angle or px), and whether elements move inside the frame
independently of the camera (element moves between cuts: from the timeline sheets). -->

[[fill: build notes per move]]

## Plate 6 · Type, layout and look

{{measured:type}}

<!--✎ Type spec: font role (not the reference's font: {{BRAND_FONT}} or a named free alternative of the
same class), weight, case, tracking, cap height in px at 1080p output at or above the phone minimum in
the block above, line length, colour roles, stroke/shadow, how it animates in and out (frames).
Layout boxes: x y w h in % of frame for each recurring element (caption, title, logo, product), with the
source (OCR / sheet) and a confidence. Keep clear of platform UI (see the aspect table). -->

**Type spec**

[[fill: type spec]]

**Layout boxes**

| element | x y w h (% of frame) | source | confidence |
|---|---|---|---|
| [[fill]] | | | |

{{measured:palette}}

{{measured:brightness}}

<!--✎ Material card (graphics) with CSS values: background, surfaces, radius, borders, shadows, blur,
grain, gradients, using {{BRAND_BG}} / {{BRAND_ACCENTS}} slots with the measured lightness and contrast.
Or a grade and shoot card (live action): lens feel, light direction and quality, contrast, black and
white points (from the block above), saturation, temperature, set and materials. -->

**Material / grade card**

[[fill: card]]

## Plate 7 · Transitions

{{measured:transitions}}

<!--✎ How each kind is built, in frames: a 15 f dissolve as an opacity ramp with its easing; a whip as
N f of directional blur at X px; a dip as out/hold/in frames; a mask or wipe with its edge, direction
and easing; a match cut with what matches. Use the transition strips; trust them over low-confidence
labels. -->

[[fill: build notes per transition kind]]

## Plate 8 · Sound and music

{{measured:sound}}

<!--✎ Original music bed (never the reference's track): tempo (the measured one if the film is
music-led), key, instruments, sections keyed to shot numbers and frames, cue frames for hits and
whooshes (from the cue table), the loudness target, and a one-line prompt for a music generator.
Beat grid only if the pulse is steady. Sound design: each cue, its frame, its kind. -->

**Music bed**

| | |
|---|---|
| Tempo · key | [[fill]] |
| Instruments | [[fill]] |
| Sections | [[fill: shots / frames]] |
| Cue frames | [[fill]] |
| Loudness | [[fill: integrated LUFS target and true peak]] |
| Prompt | [[fill: one line]] |

## Plate 9 · Voice and script

{{measured:speech}}

<!--✎ Script skeleton: line by line with target word counts and the shot each line lands on; pace in
words per minute; delivery as an archetype (pitch level, movement, energy); caption rule (word by
word / phrase / none, position, highlight). Quote at most ~15 words of the original. -->

[[fill: script skeleton and caption rule]]

## Plate 10 · Edit rhythm

<!--✎ The cutting rule that follows from the drive: narration-led (cut on phrase ends, captions follow
the words), music-led (cut on beats or bars: say which), picture-led (moves and cues set the timing).
Give the numbers: average and range of shot lengths, where the rhythm changes, re-hooks. -->

[[fill: cutting rules]]

## Plate 11 · Toolkit and routes

<!--✎ Two routes. Minimum: what Claude alone can build in code (e.g. Remotion, Motion Canvas, HTML/CSS
+ ffmpeg) and what it gives up. Full: the real toolkit (e.g. Blender, After Effects, a camera, a voice
actor or TTS, a music generator) with file handoffs (format, size, fps, alpha). Asset honesty: never fake
footage, screenshots, reviews or numbers; use placeholders the user swaps for real assets. -->

**Minimum route** · [[fill: stack]] · builds: [[fill]] · gives up: [[fill]]

**Full route** · [[fill: stack]] · builds: [[fill]] · handoffs: [[fill]]

**Asset honesty**: [[fill: which assets must be real and supplied by the user]]

## Plate 12 · Frames to look at

{{measured:sheets}}

<!--✎ Ship the sheets with the blueprint: builders said one frame per shot and the transition strips
mattered most. Point at the 3-5 tiles that define the look. -->

[[fill: the defining tiles and why]]

## Plate 13 · How it's built

<!--✎ The signature move first: what it does in the film (not just the biggest number) and how it is
built: layers, masks, camera trick, easing, frames. Then every change inside a shot from Timing facts,
with its method and length in frames. -->

**Signature move**: [[fill]]

[[fill: every other move and change inside a shot]]

## Plate 14 · Audience and platform

<!--✎ From facts.md: views, likes and comments per 1,000 views, views per follower, most-replayed
moments and what is on screen then, comments themes if known. Mark guesses (inferred). -->

[[fill: audience signals]]

## Plate 15 · Make your own

<!--✎ Slots (the brand placeholders above), what the film deliberately leaves out, a brand-distance
warning (what would make a new film read as a copy of this one), and how to adapt length and aspect.
assemble adds the length-cut and aspect tables below and appends the recipe prompt from plan.json. -->

**Slots**: [[fill]]

**What it avoids**: [[fill: from plan.json avoid]]

**Brand distance**: [[fill: what not to copy: colours, fonts, logo, music, catchphrases, faces]]

{{measured:aspect}}

{{aspect_table}}

{{length_cuts}}

{{recipe}}
