# Where the two-head framing actually floors — and what it costs

Ticket #1895. Criteria pinned at **2026-11-22T12:4x** in
`.scratch/2026-11-22-framing-floor/CRITERIA.md`, before any compile or render.
CPU only, zero GPU, zero paid calls, no commit, no `episodes/` byte written.
Working record and addendum beside the criteria.

## 1. The previous floor was wrong, and this is the correction

`COMEDY-REACTION-TARGET.md` reported `z ≈ 1.05` as the tightest frame holding
both actors. That number only ever measured the **y** band. Measured in **x**:

`camera.cut(undefined, {zoom: 1.05})` gives viewport `x 0–1219`, while the
master's drawn head reaches world `x 1302` — **83 world px outside the frame**.
So 1.05 did not hold both heads, and the sentence built on it ("too wide for
either face to act") was resting on an unmeasured axis.

## 2. The measured floor

Two channels anchor differently: `camera.cut()` pins x at the stage's left edge
(x=0); `camera.cut(actor, {shot:"medium"})` centres on the target. Apprentice
centre 672, master's head right edge 1302.

| arm | requested | granted z | viewport x | apprentice head | master head | head height on screen |
| --- | --- | --- | --- | --- | --- | --- |
| `H_pair_0.95` | pair 0.95 | 0.950 | 0–1347 | in | **in** | 142 / 166 px |
| `G_pair_1.05` | pair 1.05 | 1.050 | 0–1219 | in | **out 83** | 157 / — |
| `H_pair_1.31` | pair 1.31 | 1.310 | 0–977 | in | **out 325** | — |
| `T_med_1.00` | med 1.00 | 1.000 | 32–1312 | in | **in** | 150 / 174 px |
| `T_med_1.02` | med 1.02 | 1.020 | 45–1299 | in | **out 2** | 153 / — |
| `G_med_1.25` | med 1.25 | 1.250 | 160–1184 | in | **out 118** | — |

**Floor: `z = 1.000` on the medium channel**, with `1.02` — two thousandths
higher — already losing the master. The failure arm was registered in the
criteria before it was run, and it failed, so the boundary is a boundary and not
a gap in the sampling.

## 3. What that framing actually shows

Opened whole frames at 1280×720 (`stills/`): the apprentice sits centre,
facing the lens; the master stands at the right edge, also facing the lens. It
reads as **two people each facing the camera**, not as a reaction.

- `gaze.at(apprentice, master)` resolves to `targetX = +34` (the engine's own
  `gazeOwner.test.ts:107` pins +x as stage-right) and moves the pupils
  **+6.72 px** measured by centroid. At this framing that is not readable — I
  read the direction backwards from a 3× crop and had to measure to settle it.
- `pose.orient(apprentice, "right")` in the same framing turns the body plainly:
  profile, facing the master's side. That is the one authorable action that reads
  at this size.
- The master sits **10 screen px** from the right edge at `z = 1.00`, which reads
  as a crop, not a composition. Getting him off the edge means moving the staging
  (his `x = 1248`), and staging is shared with every other shot in the scene.

## 4. The off-screen-target convention already ships here

Three shipped instances, each opened at full frame:

1. **`episodes/comedy-checkin` at 9.0 s** — the master in close-up, arm aimed
   **off-frame left** at the apprentice he has just been talking to, on the line
   `那……教为师一下`. Carried by the **pointing arm** plus the cut back to the
   apprentice's reaction one beat later. This film already uses the convention.
2. **`episodes/liu-secret`, canteen** — three figures held in one wide (heads
   ~110 px), the two gossips and the subject all on screen; carried by **everyone
   in frame plus the line naming her**.
3. **`episodes/liu-secret`, first scene** — `facing` set at each other plus
   `gaze.at`; carried by **bodies facing each other**, not by the pupils.

There is no shipped instance of "single close-up, eyes toward an off-frame
target" doing the work. That form would be a new convention and would pay the
audience's learning cost.

## 5. Recommendation, and its price

**A two-head shot (`camera.cut(apprentice, {shot:"medium", zoom:1.00})`) plus one
`pose.orient` toward the master.** Tested, not assumed
(`stills/U_med_1.00_orient/f250.png`): the body reads as turned toward him.

Why it is the cheapest of the three:

- **A body recipe alone** — the close-up holds 82 of 185 world px of torso
  (previous ticket, C3), so driving the torso cannot show more than the head
  already shows. Most expensive, least visible.
- **The off-screen convention alone** — this beat has nothing for the apprentice
  to point at (he has just been caught), so it would rest on eyes alone, and
  §3 shows a 6.72 px eye move is not readable. New convention, weakest channel.
- **Framing plus a turn** — two authored lines, no rig change, and both halves
  are measured to draw.

**Its real price, stated rather than hidden:** a re-render, and possibly a
staging change to get the master off the right edge. If the staging must not
move, the honest alternative is to accept the off-screen convention and give the
apprentice something the frame can show — which is a script change, not a camera
one.

## Criteria outcome

- **D1 delivered bytes** — PASS, read at both ends: `episode.yml` 3977
  `977be67a22f41fa7`, `performance.json` 1347198 `f9da4be5195e9613`,
  `dist/comedy-checkin.mp4` 306468 `f15d14ac6af0226c`, `audio/yaml-mix.wav`
  947624 `22d103c60434aea3`. Nothing written to `comedy-checkin-2shot*`.
- **D2 head floor** — PASS: six z points, each with granted z, viewport, both
  head bands and an in/out verdict on both axes.
- **D3 blind read** — **NOT MET** at z=1.00: no arm reads as "reacting to
  someone"; the best reads as "he turned toward the right".
- **D4 precedent** — PASS: three shipped instances, each opened at full frame.
- **D5 red control** — PASS: `T_med_1.02` (2 world px over) and `H_pair_1.05`
  (83 over) both flip to out.
- **D6 scope** — CPU, 1280×720, stills only (three to five frames per arm), no
  clip rendered.

## Scope

No `episodes/` write, no engine change, no commit, no GPU, no paid call, no
holdout, no re-render of the delivered mp4. Every arm lives under
`.scratch/2026-11-22-framing-floor/`.
