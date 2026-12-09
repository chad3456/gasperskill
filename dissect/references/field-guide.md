# Field guide

Words and rules of thumb for writing a blueprint. Skim before Step 4. The numbers here are working
defaults, not laws: when the measured film disagrees, the film wins, and you say so.

## Hooks (first 1-3 s)

| Hook | What happens | Tell-tale numbers |
|---|---|---|
| Cold open | Starts mid-action, no set-up | first cut before 1.0 s, words from f0 |
| Promise | Says or shows the payoff up front ("by the end you'll...") | promise line inside 3 s |
| Pattern break | An image or sound that should not be there | brightness or sound step in the first 1 s |
| Question / gap | Opens a question the film closes later | question mark in text or words, answer after 60%+ |
| Result first | Shows the end state, then rewinds | last shot's picture appears in the first 2 s |
| Direct address | Face to camera, eye contact, first word fast | first word < 0.5 s, close-up |
| Text slam | Big type alone on screen | text read starting at f0-f10, cap height > 6% of H |
| Visual question | Something unexplained moves | element motion with a locked-off camera |

What to measure: time to first word, time to first cut, shots and words in the first 3 s, the first
text read and its size, the first sound cue.

## Beats and structure

- **Hook** → **set-up / context** → **build** (steps, list items, escalation) → **payoff** → **call to action** → (loop).
- **Re-hook**: a new question, a pattern break or a "but" line that resets attention, typically every
  20-40% of the running time in short films. Look for brightness steps, cue clusters and pace changes.
- **Payoff**: the moment the promise is kept. Often the longest shot or the biggest move.
- **Loop**: the last frame leads back into the first (same framing, sentence that completes the opening
  line, matching motion). Check the last tile of the timeline sheet against the first.
- **Call to action**: what the viewer is asked to do, when, and how long it holds (frames).

## Shots and camera

- Framing: extreme wide, wide, medium, medium close-up, close-up, extreme close-up, insert / macro,
  over-the-shoulder, top-down, screen recording, full-frame graphic.
- Moves (as measured in plate 5): push in / pull out (zoom factor), pan / tilt (travel), roll, handheld
  (shake px), locked off. Element moves inside a still frame (graphics sliding, product rotating) are
  not camera moves: the "elements px/f" column catches them.
- Easing words to cubic-bezier: linear `(0,0,1,1)`, ease-in-out `(.42,0,.58,1)`, expo-out
  `(.16,1,.3,1)` (fast start, long settle: most UI-style motion), back-out `(.34,1.56,.64,1)`
  (overshoot).
- Motion blur: a whip pan usually spends 3-8 frames in blur. Synthetic moves without blur look
  "digital": say whether the reference has blur (look at the transition strips).

## Transitions

| Kind | Build | Typical length |
|---|---|---|
| Hard cut | none | 1 f |
| Jump cut | same set-up, time skipped | 1 f |
| J / L cut | sound leads / trails the picture | audio offset 4-15 f |
| Dissolve | opacity ramp A→B | 8-30 f |
| Dip to black / white | fade out, hold, fade in | 6-30 f total |
| Whip / blur | directional blur bridging two shots | 3-8 f |
| Wipe / mask | an edge or shape reveals B over A | 8-20 f |
| Match cut | shape, motion or colour carries across the cut | 1 f |
| Morph | content warps from A into B | 10-30 f |
| Flash | 1-4 blown-out frames | 1-4 f |

## Captions and type

- Styles: word by word (one word at a time, big), karaoke (phrase on screen, current word highlighted),
  phrase (2-6 words), full subtitle line, kinetic (words move independently), label (names, numbers).
- Placement: lower third (16:9), centre or upper-middle (9:16, to clear the platform buttons).
- **Phone minimum cap height** (used by `measured.md` and `assemble`):

| Frame | Minimum cap height | At 1080p |
|---|---|---|
| 9:16 full screen | 2.1% of frame height | 41 px of 1920 |
| 1:1 / 4:5 | 3.0% of frame height | 33 px of 1080 |
| 16:9 (watched on a phone) | 3.3% of frame height | 36 px of 1080 |

- Contrast: text on moving footage needs a stroke, shadow, plate or a dark grade behind it.
- Line length: 9:16 captions rarely exceed ~22 characters per line.

## Platform safe zones (9:16)

Keep text and faces out of the top ~14%, bottom ~20% and right ~12%: that is where the platform puts
its buttons, captions and handles. `assemble` adds this to plate 15.

## Retention devices

Open loops ("in a second I'll show..."), numbered lists ("3 of 5"), progress bars or counters,
countdowns, before/after splits, reveals behind a mask, sound stings on key words, pattern breaks
(colour, scale, speed), direct questions to the viewer, cliff-hangers into the next part.

## Sound

- **Drive**: narration-led (words cover most of the film; cuts on phrase ends), music-led (only when
  the pulse is steady *and* cuts follow the beat, plate 8), picture-led (moves and cues set the timing).
- **Cues**: low hit / boom (impact, reveal), whoosh / swell (rise into a transition, 0.2-1 s),
  tick / click (UI, counters), riser (builds tension over seconds), stinger (short musical accent),
  silence (the strongest cue of all when everything else is loud).
- **Loudness targets** (integrated, used by `check`): YouTube, TikTok, Instagram, X: about -14 LUFS;
  web players: -16 LUFS; broadcast: -23 LUFS. True peak at or below -1 dBTP.
- Music bed: always original. Describe tempo, key, instruments and sections; write a one-line prompt for
  a music generator; never name or reuse the reference's track.

## Voice

Describe delivery as an archetype: pitch level (low / mid / high), movement (flat / moderate /
animated), pace (words per minute: ~130 calm explainer, ~160 conversational, 190+ fast short-form),
energy, pauses. Never instruct anyone to imitate or clone a real person's voice, face or name.

## Benchmarks (rules of thumb, not data)

- Short-form average shot length: often 1-3 s; under 1 s reads as frantic, over 4 s needs motion or
  words to hold.
- Likes per 1,000 views: compare within one creator or one niche; across niches it means little.
- Views per follower above ~1 suggests the platform pushed it beyond the existing audience.
- Most-replayed peaks (YouTube) mark the moments that matter: say what is on screen there.
