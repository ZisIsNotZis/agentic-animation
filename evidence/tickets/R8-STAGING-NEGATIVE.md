# R8 addendum — is staging a way out? (negative)

Criteria pinned first: `CRITERIA-STAGING.md`.
Question from the person: "改站位/改动作能不能同时保住发球节拍与球轨迹" — recorded as a
tryable direction, not a conclusion. This answers the **staging** half of it.

## Setup defect I caught in my own first attempt

Four isolated roots, 2x2 over {accepted, draft-honest} x {flat, `entrance: background`}.
My first bake ran all four from the repo root; `loadConfig()` resolves the library
from `process.cwd()`, so **every root silently baked the accepted figure**. The tell
was that the "draft" bake's resolved side chain was byte-identical to the control's
(`fore 78.7718`) while the real draft shows `78.0608`. Re-baked with `cwd` = each root.
Criterion S1 now requires that check explicitly.

## Result (corrected bake, CPU, `cwd` per root)

| root | figure | receiver staging | strikes | diagnostics |
| --- | --- | --- | --- | --- |
| `stage-control-flat` | accepted | `at [0.35,0.602]` s 0.88 | 2.207, 2.682 | none |
| `stage-control-bg` | accepted | `at [0.35,0.57]` s 0.722 | 2.207, 2.691 | `receiver at 2.725s; joint-rate/elbow_r 6.823 > 6.000` |
| `stage-draft-flat` | honest | flat | **none** | `server at 2.217s; segment-angle-rate/hand_r 35.972 > 7.000` |
| `stage-draft-bg` | honest | background | **none** | same as above |

Repo bytes before and after, unchanged: accepted artwork `c5b9773f640f8dd7`,
`episodes/a-rally/episode.yml` `e2627215828ac3f1`.

## What this establishes

1. **Staging cannot be the fix.** With the honest figure the bake fails at the
   **serve**, 2.217 s, before any receiver geometry is consulted. The receiver's
   distance is irrelevant to a failure that happens upstream of it.
2. **`entrance: background` is not a free authoring move either.** On the accepted
   figure it moves the receiver to scale 0.722 and introduces its own diagnostic
   (`elbow_r 6.823 > 6.000`) on the return. So adding that line to `a-rally` would
   trade one defect for another.
3. Therefore the outstanding R8 decision is unchanged and remains the person's:
   either the accepted serve's 2.207 s is allowed to move, or the motor must aim
   against the painted shoulder. Staging and "改动作" at the receiver do not
   substitute for that choice.

Not established: whether a *different serve action* (not just staging) could keep
both the beat and the trajectory. Untested, and it belongs to the same decision.

## Reproduce (all CPU)

```
python .scratch/2026-11-21-r8-painted/setup_stage.py     # 4 roots + immutability guard
python .scratch/2026-11-21-r8-painted/stage_ab.py       # bake each root with cwd=root
```

Criteria, pinned before the corrected bake: `.scratch/2026-11-21-r8-painted/CRITERIA-STAGING.md`.

This closes the direction the person recorded as *tryable* on 2026-11-21. It does
not touch their R8(c) choice: whether the accepted serve's 2.207 s may move, or the
motor must aim at the painted shoulder, is still theirs.
