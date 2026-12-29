# R8 painted-joint repair — the mismatch is real and fixable; the fix is not enough

Date: 2026-11-21. Render path: CPU only (`ANIM_RENDER_DEVICE=cpu`, swangle).
No GPU, no paid call, no commit. Criteria were frozen before any run:
`.scratch/2026-11-21-r8-painted/CRITERIA.md` 3469 B `13440de4d2aef4c9`.

## Verdict

The native side-view declared-versus-painted joint mismatch is **reproduced on a
single frame and repaired to 0.00 px in an isolated draft**. The repaired figure
still **cannot bake the accepted serve**, and the corrected `a-rally` still has
no visible contact. So the defect named as R8's next step is closed as
*diagnosed and repaired*; R8 as a rally is **not** advanced.

The blocker moved: it is no longer the artwork. The accepted serve reaches its
target only because its declared shoulder is displaced about 51 px from the
painted one. This evidence says ROADMAP R8(c) ("the accepted episode's shuttle
numbers do not move") and an honest skeleton cannot both hold. That is the
person's call, not mine.

## 1. The defect, on one frame, both readings

`episodes/a-rally/performance.json` frame 64 (2.667 s, inside the 2.682 s
return), receiver, `orientation: right` => `ArtFigure` draws the side view. Both
readings come from **that one manifest frame**, not two experiments:

| reading | side.r hand, stage px |
| --- | --- |
| declared (skeleton `hand_r` through pose -> waist -> div) | `[762.910, 323.478]` |
| painted (`hands.r.rest` through `ArtFigure`'s real nested FK) | `[703.255, 330.363]` |
| **gap** | **60.051 stage px = 40.03 screen px** (68.24 design px) |

Same frame, other views in design px: front 2.0, back 2.0, quarter 27.6,
quarter_back 27.6. The side view is the outlier by an order of magnitude, which
matches the independent reviewer's ~40 screen px.

Root cause at the generator: `Frame(view, side)` applies `SIDE_PROJECTION` when
painting arms/hands, while `skeleton(view)` copied unprojected `JOINTS`.
Declared forearm 78.772 px vs painted 96.749 px (right) / 90.220 px (left).

`joint-compare.png` 67940 B `6d2f78d821fa73d0` — same pose, same projection, real
SVG parts. **My read, opened:** panel A puts the red declared cross about 60 px
right of the green painted ring, in empty space beside the body; panel B puts
the cross on the wrist inside the ring.

## 2. The repair works, on the anchor only

`tools/art-direction-study/athlete_parts.py --draft <dir>` writes a disposable
candidate and refuses the accepted path; 3 CPU tests pass. Same-frame probe on
the draft: side.r gap **0.000 design px / 0.000 stage px**.

Accepted asset unchanged throughout: `library/figure/athlete_a/artwork.json`
206221 B `c5b9773f640f8dd7` (re-hashed 2026-11-21, same as the 2026-11-12 value).
Episode inputs, re-hashed after all runs:

| file | size | sha16 |
| --- | --- | --- |
| `episodes/a-rally/episode.yml` | 854 | `e2627215828ac3f1` |
| `episodes/a-rally/performance.json` | 950562 | `2ee43032b69f4c27` |
| `episodes/a-badminton/episode.yml` | 3745 | `ef3a688de5850047` |
| `episodes/a-badminton/performance.json` | 925313 | `50cbfb8b1291d73f` |
| `tools/art-direction-study/athlete_parts.py` | 41112 | `78760263dc74fc6c` |

## 3. But the repaired figure cannot bake the accepted serve

Three isolated roots, identical except for the figure, each running the real
`anim make` on `episodes/a-badminton`:

| root | figure | serve strike | diagnostics |
| --- | --- | --- | --- |
| control | accepted | **2.207 s `[-533,-447]`** | none |
| arms-only | side arm joints and lengths corrected | **none** | `whole-body proposal exhausted: server at 2.217s; segment-angle-rate/hand_r 35.876 > 7.000` |
| full draft | whole side projection corrected | **none** | same, `35.972 > 7.000` |

Control reproduces the accepted record, so the A/B is sound. Correcting the arms
alone loses the serve; the legs are irrelevant here.

Why, numerically. At the serve the motor asks the arm for
`[1172.400478, 529.969375]`, 155.375 px from the declared shoulder with a
155.876 px chain — slack **+0.501 px**, swing 0.166 deg/px (near-singular):

| figure | declared shoulder_r | shoulder->target | chain | slack |
| --- | --- | --- | --- | --- |
| accepted | `[248, 202]` | 155.375 | 155.876 | **+0.501** |
| corrected | `[197.04, 202]` | 178.704 | 154.148 | **-24.556** |

Honest geometry puts the target 24.556 design px (21.61 world px) beyond the
arm; IK saturates and the rate gate refuses. **The accepted serve is reachable
because its declaration was wrong.** This rejection was first seen on 2026-11-12
in [R8-PAINTED-CONTACT](R8-PAINTED-CONTACT.md); this ticket reproduces it inside
the real episode bake, which that one had not.

## 4. The rally's own failure is staging, not artwork

The R8 fixed grid (same scene, same 11 cues, same assertions as
`packages/core/test/nativePair.test.ts`):

| artwork | successes | window |
| --- | --- | --- |
| accepted | 7/11 (1.90-2.16) | 0.26 s |
| arms-only | 8/11 (1.90-2.20) | 0.30 s |
| legs-only | 8/11 (1.90-2.20) | 0.30 s |
| full draft | 8/11 (1.90-2.20) | 0.30 s |

So the repair does not cost the interception; it gains a cue, with zero
exhaustions and the serve pinned at 1.407 s `[1000,-839]`. On that fixture the
honest skeleton is *better*.

`a-rally` fails for a second reason. Receiver staged at `x = 675.802`; baked
reach at frame 64 `[762.910, 334.038]`. With the honest shoulder the target is
again out of range — corrected 178.704 vs chain 154.148, **24.556 design px
short**. The receiver must stand **~50 stage px (~33 screen px) closer**
(slack +0.596 at +50, -3.120 at +40). `episodes/a-rally/episode.yml` also never
declares `entrance`, so both figures are staged at the same depth and lane gap.
The ~60 px hand gap the reviewer saw was the artwork defect and this staging gap
compounding.

## 5. What the pictures show

| file | size | sha16 |
| --- | --- | --- |
| `crop-before.png` | 178868 | `9bccc53953f67e45` |
| `crop-after.png` | 176637 | `29ae0ccb99c68a45` |
| `before-frame64.png` | 1020273 | `4738f9bcfc340b3b` |
| `after-frame64.png` | 1021109 | `1c07759ccb997fbf` |

Both stills 1280x720, frame 64, same fixed camera `{x:0,y:0,z:2/3}`, through
`renderPerformanceStill` on the CPU path.

**My read, full resolution and matched 480x420 crops:**

- `crop-before`: receiver upright, arms at his sides, shuttle well to his right.
  No contact — as reviewed on 2026-11-12.
- `crop-after`: the receiver is **not standing** — torso horizontal, head at the
  far side, one leg crossing, racket beside the head, shuttle below and separate.
  Not a contact pose, not a plausible figure.

Because the repaired bake loses the serve, the motor keeps its original
controllers and leaves a degenerate posture (`waistPitch -83 deg`,
`torsoY 158.06`, `armLeft` upper `-252.3 deg`). A numeric anchor pass with this
picture is not a pass, and none is claimed.

## 6. Criteria as frozen

| id | threshold | result |
| --- | --- | --- |
| C1 | design gap <= 1.0 px over a pose grid | **PASS** — 0.00 on the draft (68.24 on accepted) |
| C2 | stage gap <= 3.0 screen px at the return beat | **PASS** — 0.00 on the draft (40.03 before) |
| C3 | accepted asset and delivered episodes byte-identical | **PASS** — hashes above |
| C4 | the draft still bakes the shot | **FAIL** — no serve strike; `35.972 > 7.000` |
| C5 | matched before/after, my own read | **FAIL** — figure horizontal, no contact |

## 7. Can R8 carry a rally now?

**No, and the blocker has moved.** Two things stand between this and one
bake-level rally:

1. **A judgement for the person.** An honest skeleton breaks the accepted serve,
   because R8(c) pins that serve's numbers while the serve itself is only
   reachable through the displaced declaration. Either the 2.207 s serve is
   allowed to move, or the motor must aim against the *painted* shoulder. I did
   not choose between them and did not edit the accepted serve.
2. **A second authored change.** `a-rally`'s receiver stands ~50 stage px too
   far for any correct arm. The gap is bounded and authorable, but separate.

Not done, deliberately: no tolerance widened, no accepted asset or episode byte
changed, no GPU render, no full-episode re-render, no commit.

## 8. Reproduce (all CPU)

```
python tools/art-direction-study/athlete_parts.py --draft .scratch/2026-11-21-r8-painted/draft-athlete_a
python tools/art-direction-study/test_athlete_projection.py          # 3 tests, OK
python .scratch/2026-11-21-r8-painted/setup.py                       # draft root + immutability guard
python .scratch/2026-11-21-r8-painted/setup_serve.py                 # serve A/B roots
node --import tsx .scratch/2026-11-21-r8-painted/probe.ts episodes/a-rally/performance.json 64 receiver
node --import tsx .scratch/2026-11-21-r8-painted/grid.ts library/figure/athlete_a/artwork.json
python .scratch/2026-11-21-r8-painted/envelope.py                    # the 24.556 px shortfall
python .scratch/2026-11-21-r8-painted/strikes.py                    # serve strike A/B
```

Full narrative and intermediate scripts: `.scratch/2026-11-21-r8-painted/`
(`REPORT.md` 9993 B `7b422794b2e3856f`, untracked).
