# Comedy pilot — both halves of the reversal, combined and judged

Ticket #1015. Criteria written before any edit or render:
`.scratch/2026-11-21-comedy-reversal-combined/CRITERIA.md` 5848 B
`af758c76cdbc37ba`, 2026-11-21 17:06. Full working record:
`RESULT.md` 9809 B `befe48076e079bda` beside it. CPU only. No delivered byte
moved, no commit, no GPU, no paid call, no holdout.

## Question

The reversal had two half-fixes that had each been judged alone, never together:
(framing) turn the 2.7x close-up into a two-shot so `action.point` aims at
somebody in frame, and (budget) give the reaction more seconds. Do both at once
and say what the beat still lacks.

## Answer

**Framing holds. Budget does not — the diagnosis behind it is withdrawn.**

### Framing (kept, verified byte-identical upstream of the camera)

Control arm = shipped `episode.yml` on today's tree; candidate = both halves.
Matched stills at the same frame: f221 accepted 127214 `c8ef13bf05879790` (master
fills the frame, arm leaves the left edge, apprentice absent) vs candidate
125154 `681543372fbadbca` (both figures, arm points **at** the apprentice, ledger
between them). The motor is untouched: all 258 pre-existing frames of
`apprentice`, `master` and prop `ledger` are byte-identical between arms.

### Budget (withdrawn)

| window | frames | distinct images | longest hold |
| --- | --- | --- | --- |
| accepted reaction f245–f257 (0.55 s) | 13 | **9** | 4 frames |
| candidate `shocked` f245–f257 (0.5 s) | 13 | **9** | 4 frames |
| candidate `embarrassed` f258–f272 (0.6 s) | 15 | **2** | — |
| candidate added tail f258–f283 | 26 | **2** | **21 frames (0.875 s)** |

The accepted 0.55 s already carried nine distinct images. The 0.6 s added in its
place carries two, one of which is held for 0.875 s — 7.4 % of the new film is a
single frozen frame. More time made the reaction worse, not clearer.

## What the beat still lacks (named, not felt)

**Expression, but no target.** From the manifest directly: the apprentice's
`skeletonPose` is byte-identical at f221 / f247 / f250 / f263 / f278 (both arms
zero, `facing 1`, `x 672`), his last bone change is f169 = 7.000 s, and the
episode authors **no** `gaze` or `facing` event anywhere. So during the whole
reaction he faces the lens with his arms down while blushing; nothing on screen
says who he is reacting to. The reaction reads as a separate face, not as "the
beat after being pointed at".

That is a fact about the manifest, not a taste call. What is the person's to
decide is **how** to give it a target, and whether to pay the rhythm change:

1. an authorable orientation action (turn head / lift gaze / flinch back) — this
   **does exist today** and this ticket was wrong to say otherwise.
   `pose.orient(subject, view)` is a library factory (`library/pose/orient/`),
   `runner.ts:88` namespaces `library/<category>/` into every episode's scope,
   and shipped episodes already call it (`showcase-actions/episode.yml:36,43`,
   `showcase-orientations:51-58`, `a-badminton:78`). Corrected 2026-11-22. What
   it can and cannot do inside this reaction's framing is measured in
   [COMEDY-REACTION-TARGET.md](COMEDY-REACTION-TARGET.md): it draws (8.30 % of
   the frame, zero diagnostics) but cannot put the target on screen;
2. return the reaction to a two-shot so he reacts while the master is still in
   frame;
3. a recipe that drives the torso rather than only `expression`.

## Criteria outcome

- **C1 blast radius** — PASS, by assertion rather than by absence: 5 spoken lines
  keep their text and start/end, 6 shared takes keep `cacheKey`/`audioPath`/
  `durationSec`, exactly 2 camera calls differ, 9 pre-existing non-camera calls
  keep raw+start, the one added take is `silence: true` and is exactly the 1.100 s
  the film grew. 54 masked manifest diffs, all inside the three pre-registered
  classes.
- **C2 readability** — **② of three**: still does not read, and the missing half
  is named above. Not ① and not ③.
- **C3 delivered bytes** — `episode.yml` 3581 `e4ed7afc7c56602d`, `mp4` 306468
  `f15d14ac6af0226c`, `audio/yaml-mix.wav` 947624 `22d103c60434aea3`,
  `performance.json` 1347198 `f9da4be5195e9613`, `a-rally` preview 118243
  `d7f277fec29bc696`, shuttle manifest 516 `20beb17df784ecf8` — all unchanged.
- **C4 reproducibility** — the pre-registered falsifier did **not** fire: control
  f221 is byte-identical to the accepted frame `c8ef13bf05879790`. Today's tree
  does drift from the accepted manifest in 193 places, **all** on the apprentice's
  f110–f167 (arm solver, 0.36–1.77 px); the reversal frames f173/f221/f230/f247
  have **zero** differences. Frame-level determinism: 20/20 stills identical
  across two passes. Candidate identity bound to its inputs: manifest 1432535
  `17f91c82a7033812`, yaml 4235 `1608481b3b1dabe7`, `--threads 4`, code `a9b6976`.
- **C5 budget** — 22.6 s total footage, both films ≤15 s, concurrency 4, CPU.

## The comparison files

52 frames (f206–f257 inclusive), 1280×720 24 fps, CRF 12, audio dropped, no
rescale and no crop — same frames from both arms:

- `A-accepted-turn-52f.mp4` 263370 `16ce5f0dbc4c1c59`
- `B-candidate-turn-52f.mp4` 192761 `de78363aa8f7c757`
- `sheet-combined.png` 201143 `1e64792bda5d02a1` (two rows, same clock)

Cut alignment is measured, not assumed: each cut's first frame against the still
at the same frame number differs by 4.020 / 2.591 mean absolute levels (x264
re-encode), against 60.6 / 67.9 for a genuinely different shot; the two arms are
identical (0.000) at f173 and separate only from f206.

## Durable lessons

1. **Count images, not seconds.** Whether an emotion performs is answered by how
   many distinct frames it puts on screen over its window. `shocked` 9 images /
   0.5 s, `embarrassed` 2 / 0.6 s: the second is a pose, not a performance. This
   is now the first measurement to take on any reaction beat.
2. **`emotion.*` recipes do not drive the torso.** They touch `expression` plus a
   little `head`. Any "reaction" is therefore a facial decal unless an action is
   authored alongside it. That is the recipe family's ceiling, not this
   episode's bug.
3. A held pose is not evidence of a stall: the skeleton legitimately stops
   updating. Distinguish by asking what was still supposed to be moving — here
   the expression track, which had run out.
