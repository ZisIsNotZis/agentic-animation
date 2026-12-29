# R8 — the mirror repair: align the painting to the declaration

Date: 2026-11-21. Ticket #713. CPU only (`ANIM_RENDER_DEVICE=cpu`, swangle).
No GPU, no paid call, no commit, no push, no whole-film re-render. Criteria
frozen before any run: `.scratch/2026-11-21-r8-draft2/CRITERIA.md` 4698 B
`ea7e344fad19b677`.

## Verdict

**Negative on the picture, positive on the mechanism.** The declared-versus-
painted side-view joint gap closes completely (**68.24 → 0.00 design px**) by
changing only the drawing, and the accepted serve's numbers provably do not move
(identical strikes, velocities, settle, zero diagnostics). But the aligned hand
lands **inside the shuttle's feather skirt and 73.51 stage px above the cork**,
and the arm is bolted to a shoulder drawn outside the torso silhouette. It does
not read as a badminton return.

R8 still cannot carry a rally. This direction is now excluded alongside the
earlier one.

## Both directions, side by side

| direction | joint gap | serve 2.207 s `[-533,-447]` | visual | status |
| --- | --- | --- | --- | --- |
| move the **declaration** (`R8-PAINTED-REPAIR.md`) | 68.24 → 0.00 | **lost** (`segment-angle-rate/hand_r 35.972 > 7.000`) | degenerate posture | rejected: contradicts R8(c) |
| move the **painting** (this ticket) | 68.24 → 0.00 | **identical** | hand in feathers, arm off the torso | rejected: no contact |

Both keep the 68.24 number closed. Neither produces a return.

## The hard number that closes the direction

The side view's painted arm chain is **154.148** design px
(`shoulder→elbow 76.087` + `elbow→hand 78.061`). The distance between its own
**declared** `shoulder_r (248, 202)` and **declared** `hand_r (272, 356)` is
**155.859**. The accepted artwork's painting is **1.711 px too short** to reach
its own declaration. Any reshaping must therefore re-pivot the arm outboard —
which is what puts the sleeve beside the body instead of on it: the declared
`shoulder_r` sits about **17 design px outside** the side torso's painted edge
(~231 at that row), because `SIDE_PROJECTION` had pulled the painted shoulder to
x = 197.04 (−50.96).

## Same-frame readout (one probe, one frame, both values)

`probe2.ts` prints both readings from a single `evaluatePerformance(manifest, 64)`
(a-rally `2ee43032b69f4c27`, 2.667 s, drawn view `side`, orientation `right`,
scale 0.88):

| figure | painted hand (design) | declared `hand_r` | design | stage | screen |
| --- | --- | --- | --- | --- | --- |
| accepted | (203.76, 356) | (272, 356) | 68.24 | 60.051 | 40.034 |
| aligned v1/v2/v3 | (272, 356) | (272, 356) | **0.00** | 0.000 | 0.000 |

## Contact against the shuttle's own ink

From `library/prop/shuttle/manifest.json` (`base` 142, `size` [200,160], art
240x220) and `art.svg`: skirt/cap occupy art v 12–118, cork v 112–142.

| figure | hand (stage) | on skirt | on cork | above cork centre |
| --- | --- | --- | --- | --- |
| accepted | (703.25, 330.36) | no | no | 66.63 |
| aligned | (762.91, 323.48) | **yes** | **no** | **73.51** |

The aligned hand moves into the feathers and *further from the cork*.

## Pictures

`.scratch/2026-11-21-r8-draft2/`

| file | size | sha16 |
| --- | --- | --- |
| `contact-before-after.png` | 1624258 | `164127ff9214b09f` |
| `ab-hand.png` | 877956 | `fbf29d3118276519` |
| `ab-body.png` | 842987 | `0d66680f435235e6` |
| `stills/before-f64.png` | 1020273 | `4738f9bcfc340b3b` |
| `stills/after-f64.png` | 1021795 | `7085eadaac27ba89` |

Read: before, hand hangs left of the cone with a clear gap; after, the hand
overlaps the feather cone with the wristband and fingers drawn over the
feathers, cork untouched in both. Whole-body crop: the sleeve mass reads as a
separate blob beside the torso, wristband at knee height.

## Bytes

Unchanged: `library/figure/athlete_a/artwork.json` 206221 `c5b9773f640f8dd7`,
`episodes/a-rally/episode.yml` 854 `e2627215828ac3f1`,
`episodes/a-rally/performance.json` 950562 `2ee43032b69f4c27`, and all three
delivered comedy episodes (`e4ed7afc7c56602d` / `f15d14ac6af0226c`,
`b369c51e31f86f6b` / `edeb15bfaa7fc51b`, `e60299b625db9402` /
`171c6bd5f9bbddcb`).

Drafts, isolated and never installed: `draft/v1` 207618 `09b83df93faf385e`,
`draft/v2` 207609 `3735b88d3e9f6a71`, `draft/v3` 207597 `e54b60d0355acab1`.

## What is left for R8

Both byte-preserving directions are exhausted. The remaining choice is the
person's, and the two branches are now concrete:

1. **Allow the accepted serve's 2.207 s to move** → the honest-skeleton draft
   from `R8-PAINTED-REPAIR.md` is already built and only needs a safe re-bake.
2. **Make the motor aim at the painted shoulder** → an engine change in the
   reach/aim path, not art.

Also worth recording for anyone who retries art: the receiver in `a-rally` also
stands ~50 stage px too far for any correct arm (measured in the previous
ticket), so even a perfect figure needs that second, separate authoring change.
