# Two `pose.orient` turns on one frame — the silent one

Ticket #1909. Probes and stills under `.scratch/root76/`. Zero GPU, zero paid
calls, no commit, no `episodes/` byte written, no `library/` byte written.

## 0. The ticket's premise was wrong, and the truth is narrower

The ticket asked me to fix "the second `pose.orient` in a scene never takes
effect". **That is not what happens.** Measured on the bytes before any change
(real `compileEpisode`, `speechTiming` fixed at 0.5 s):

| case | declared | what the renderer played | frames |
| --- | --- | --- | --- |
| two lines, **dialogue on both** | `right@0s`, `left@0.5s` | `right@f0`, `left@f12` | 24 |
| two lines, **no dialogue** | `right@0s`, `left@0s` | `left@f0` | 5 |
| three lines, no dialogue | `right@0s`, `back@0s`, `left@0s` | `left@f0` | 5 |
| one line, two orients (a-rally shape) | `right@0s`, `left@0s` | `left@f0` | 12 |
| a blocking beat between them | `right@0s`, `left@1.4s` | `right@f0`, `left@f34` | 46 |

My earlier note (`.scratch/2026-11-22-orient-twice/RESULT.md`, #1836) had already
measured eight turns all landing on screen, and had already written that a
refusal only *delays* a turn by 6 frames. The summary line I carried forward
("same-scene second orient does not take effect") overstated it.

**Real mechanism:** `pose.orient` is `nonblock` (`library/pose/orient/index.js`),
so a line with no speech starts at the group start — exactly like the line above
it. Two such lines therefore declare two orientations for the **same frame**, and
a body has one orientation per frame. The later declaration wins; the earlier one
is dropped. That is the correct semantics. The defect is that it happened
**silently**: `stderr` was `[]` for the colliding cases.

## 1. Where it was lost

Not in collection and not in the bake — both orients reach the compiled tracks
and the motor bake carries both transitions when they are on different frames
(`reachAnnulus.test.ts` already guards that). The loss is at **display
resolution**: `evaluate.ts:1006` takes the newest orientation at-or-before the
frame, `.at(-1)`, so same-frame declarations collapse to the last one.

Fix accordingly is **not** "make both apply" (impossible) and **not** "make
`pose.orient` blocking" (would re-time every shipped episode — `showcase-orientations`
chains eight turns, `qa-orientations/*` writes two per line). The fix is to say
so at compile time.

## 2. The guard

`warnOrientationCollisions` (`packages/core/src/compiler/index.ts`), called right
after a scene's tracks are built. It groups `bone` orientation events by
`(actor, frame)` using **the renderer's own index** —
`round(event.start*fps) + round(item.at*fps)`, per `evaluate.ts:1921`/`:2009` —
and warns once per colliding frame when the values differ. Repeating one
orientation is not a collision.

Message, as printed:

```
compileEpisode: warning: scene pair actor lin declares 2 different pose.orient
values on frame 12 (right then back); a body has one orientation per frame, so
only "back" takes effect. pose.orient does not advance time, so adjacent lines
without speech land on the same frame — put a blocking beat (a line of dialogue
or an action) between the turns, or the earlier one is lost.
```

## 3. The assertion, and its colours

`packages/core/test/orientCollision.test.ts`, three cases on the real compile
path:

| case | before the guard | after |
| --- | --- | --- |
| two different orientations, same frame | **FAIL** (`got 0` warnings) | PASS |
| two orientations a blocking beat apart | PASS | PASS |
| two declarations of the same orientation | PASS | PASS |

The negative cases are the anchors: a check that warned about every pair would
pass case 1 while being useless, and case 2 is what catches that.

## 4. What the guard does and does not change

**It changes no pixels.** Compiled manifest for the colliding arm is
byte-identical with the guard on and off:
`compiledSha256 02a6eaf2bbb94fbfa30823f05f65f0b5315fa9c3ffb937531f282eccefe211dd`,
379,173 bytes, both ways; warnings 1 vs 0. So there is no "before/after picture"
to show — and claiming one improved would be false. This is a diagnostic, not a
visual fix.

What *is* pictured is the defect the diagnostic points at: two arms, same
staging, same framing, same actor, differing only in whether a blocking beat
sits between the turns.

| still | arm A (no blocking beat, 0.7 s / 17 frames) | arm B (dialogue between, 1.5 s / 36 frames) |
| --- | --- | --- |
| `f12` | **back of the head** — `right` never played | **profile, facing right** |
| `f16` | back of the head, byte-identical to `f12` (`fb347c36…`) | — |
| `f24` | *frame does not exist in this arm* | **back of the head** — the third turn |

Arm A's on-screen sequence reads `front@f0 → back@f12`: one turn of three.
Arm B reads `front@f0 → right@f12 → back@f24`: all three.

Opened at full size: at f12 the two arms differ by a whole body view — profile
with the face in three-quarter versus a bare back of the head — and that is
legible without zooming. That is the difference between a writer's "look at A,
then at B" being visible and not.

## 5. Blast radius

All 19 episodes on disk compiled: 16 orientation declarations total, **zero
same-frame collisions**, and no new warning on any of them. (Same sweep before
and after the guard; `ai-work-adventure` fails to compile for an unrelated
pre-existing reason — a missing alignment marker for `action.slam` — and is
reported, not hidden.)

Core suite: 279/279 pass. Typecheck: no error in the files I touched (the one
compiler error at `index.ts:931` is in pre-existing `resolveGazeGeometry` code,
present in `git diff` as context, not as my line).

Studio suite: 132/134. The two failures are `views45` (renderer components); I
re-ran that file with my compiler edit stashed and **both failed identically**, so
they pre-date this change and belong to the renderer, not here.

## 6. Reproducing it

Episode sources are `.scratch/root76/arm_a_colliding/` and
`arm_b_separated/` (each `episode.yml` + `performance.json`); renderer driver is
`.scratch/root76/stills.ts`. The four stills I opened are kept here as
`orient-same-frame-stills/`:

| file | what it is |
| --- | --- |
| `A-no-blocking-f12.png` | arm A, f12 — back of the head |
| `A-no-blocking-f16.png` | arm A, f16 — byte-identical to f12 (`fb347c36…`) |
| `B-dialogue-between-f12.png` | arm B, f12 — profile, facing right |
| `B-dialogue-between-f24.png` | arm B, f24 — back of the head |

Re-run the guard's own test with:

```
node --import tsx --test packages/core/test/orientCollision.test.ts
```

## 7. Answer to the question this ticket was asked

*"Can an audience see that a character looks at A and then at B?"*

**Not when the two turns are written as adjacent silent lines — and until now
nothing said so.** Two turns on separate beats are plainly visible (f12 profile
versus f24 back of the head is a whole-body change at normal size). The three
candidate explanations are now separable:

- the *action* works — `pose.orient` draws, measured;
- the *framing* works — floor `z = 1.000`, measured (#1895);
- the *authoring* was the remaining silent trap — adjacent silent turns collapse
  onto one frame, and that is now a compile warning instead of a dropped turn.
