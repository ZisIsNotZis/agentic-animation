# Does the reaction have a target? — `pose.orient` / `gaze.at` inside the reaction close-up

Ticket #1859. Criteria written and pinned at **2026-11-22T11:22** before any
compile or render: `.scratch/2026-11-22-reaction-target/CRITERIA.md`. CPU only,
zero GPU, zero paid calls, no commit. Working record beside the criteria.

## What this answers

The reversal's reaction beat was carried as "give the reaction a target", offered
to the person as a three-way choice whose first option read *"an authorable
orientation action … which does not exist today"*. Two questions follow: was that
premise true, and if the action does exist, does using it fix the beat?

## 1. The premise was false, and it is corrected

`pose.orient(subject, view)` has always been authorable:

- `library/pose/orient/index.js` exports the factory, one of eight views;
- `packages/core/src/invocation/runner.ts:88` puts every `library/<category>/`
  namespace into episode scope, which is what makes `pose.orient(...)` callable
  from `episode.yml`;
- shipped authored input calls it: `showcase-actions/episode.yml:36,43`,
  `showcase-orientations:51-58`, `qa-orientations/*:36`, `a-badminton:78`,
  `a-rally:36`, `b-bar-swing:63`.

`docs/0_ROADMAP.md` and `COMEDY-REVERSAL-COMBINED.md` are corrected in place;
the options put to the person are now the real ones. Nothing was built.

## 2. What the shot can hold (measured, not inferred)

Read from the renderer's own evaluated state on the reaction frames
(`measure.ts`, `extent.ts`):

| quantity | value |
| --- | --- |
| camera | `z 2.500`, viewport `x 416-928`, `y 22-310` world |
| apprentice | `x 672` — inside the viewport |
| head band | `y 91-241` — **fully inside** |
| torso band | `y 228-413` — **top only**: 82 of 185 world px visible |
| master | `x 1248` — **outside** the viewport `x 416-928` |

So the frame holds the head and the top of the shoulders. A body turn here can
only ever be read as the drawn head/face changing view. That is a fact about the
shot, and it decides the rest.

## 3. Four actions on the same beat, compared to the shipped frame

Every arm is the shipped episode with **one line changed**; `A0` is byte-identical
to `episodes/comedy-checkin/episode.yml` (`977be67a22f41fa7`), and each arm
differs from it only on line 54. Stills through the real renderer, 1280×720.

| arm | declaration on the reaction line | distinct pictures in f245-257 | changed vs A0 | diagnostics |
| --- | --- | --- | --- | --- |
| `A0` shipped | `emotion.shocked` only | **8** | — | 0 |
| `A1` | `+ gaze.at(apprentice, master)` | **12** | 2.49 % | 0 |
| `A2` | `+ pose.orient(apprentice, "right")` | **8** | 8.30 % | 0 |
| `A3` | `+ pose.orient` + `gaze.at` | **12** | 9.15 % | 0 |
| `A4` red control | `pose.orient(…, "back-right")` | 8 | 5.63 % | 0 |

`A2` changes 8.30 % of the frame with its bounding box spanning the entire
visible figure (x 475-804, y 170-719) — this is not a small facial decal, it is
the drawn body swapping view, and it reads as a genuine profile facing the
master's side. But it adds **no** pictures over the shipped arm: the view swaps
once at f245 and is then held for the whole beat. More picture-count is not the
goal; the point is that orientation buys motion the same way the shipped beat
already had it, and nothing more.

**The control that made this readable at all:** `A2`(right) vs `A4`(back-right)
differ on 7.75 % of the frame, and `A4` renders the back of the head. So the
readout does separate two orientations — it is not measuring noise. Re-rendering
`A0` f250 twice gave the identical PNG (`6fd0c48087fcb575`).

## 4. Judged at full size, by opening the frames

- `A0` (shipped): a face looking at the lens, blushing. No target anywhere. **Reads as no one.**
- `A1` (gaze only): the eyes shift toward the master's side; the head tilts 5.99°
  at peak and returns to 0 by f255. **Reads as a glance, not as "at him".**
- `A2` (orientation): full profile, facing the master's side. **Reads as "he looks off-screen right"** — a real change of facing, and still no visible reason for it.
- `A3` (both): profile plus eyes, marginally more specific; same verdict as `A2`.
- Red control `A4`: back of the head — obviously a different orientation, which is what confirms the instrument.

None of the four reads as "he is reacting to *someone*", because in every one of
them the person he reacts to is outside the frame.

## 5. Is a framing possible that holds both faces? (this is the crux)

`camera.cut(target, …)` frames exactly one actor; `camera.cut()` frames the pair
at the stage fit (`z 0.667`). The pair extent is fixed by the staging —
apprentice `x 672`, master `x 1248`, each `±176` world px wide — so the tightest
frame containing both is `z ≈ 1.05`, which is what these measure:

| arm | framing | both in frame | distinct pictures | verdict at full size |
| --- | --- | --- | --- | --- |
| `B0` | `camera.cut()` pair, `z 0.667` | yes | 13 | both faces small; the beat reads as a wide, not as a reaction |
| `F0` | `camera.cut(undefined, {zoom: 1.05})` | yes (viewport to x 1219) | 13 | faces still small; reaction not readable |
| `C2` | `camera.cut(master, 1.2)` | master only | 13 | the apprentice goes off-frame — not this beat |
| `E0` | `camera.cut(apprentice, {shot:"medium", zoom:1.85})` | no (to x 1018) | — | master still out of frame |

So the trade is real and both ways cost something: to have the person being
reacted to on screen at this staging you must be at `z ≤ 1.05`, and at that size
neither face carries a reaction. There is no framing that is both tight enough
for the face and wide enough for the target.

## 6. Answer

**Today's reaction reads as a face with no target.** Not because the emotion is
weak and not because the action was missing — `pose.orient` works and draws
plainly. What is missing is **framing**: the shot is built so the person being
reacted to cannot be in it, and at this staging every framing that includes him
is too wide for either face to act.

That is a creative choice, not a defect to fix silently: the off-screen-target
convention (a look, a flinch, a turn away from the lens — all authorable today)
is a legitimate way to play it, and so is paying for a wider shot. The one thing
that is no longer true is that the option needs building.

## Criteria outcome

- **C1 delivered bytes** — PASS. `episode.yml` 3977 `977be67a22f41fa7`,
  `performance.json` 1347198 `f9da4be5195e9613`, `dist/comedy-checkin.mp4`
  306468 `f15d14ac6af0226c`, `audio/yaml-mix.wav` 947624 `22d103c60434aea3`
  — read before and after, unchanged. (Note: the `episode.yml` size is 3977, not
  the 3581 recorded in older tickets; the on-disk anchor comment changed it
  before this ticket. The delivered mp4 and manifest are the ones those older
  tickets recorded.)
- **C2 one line** — PASS by diff, not by claim: every arm differs from `A0` on
  exactly line 54. `A0` is byte-identical to the shipped file.
- **C3 framing facts** — PASS: `camera.z`, viewport height, head band, torso band
  and the master's x are all reported in §2.
- **C4 four actions** — PASS with one caveat stated above: all arms render, all
  have zero diagnostics, and picture counts and pixel deltas are reported. The
  caveat is that picture count did not improve for the orientation arms, which
  is reported rather than dressed up.
- **C5 judged whole frames** — **NOT MET for all four**: none reads as "reacting
  to someone". Named missing piece: **framing**, with §5 as the evidence that the
  action is not the blocker.
- **C6 red control** — PASS. `right` vs `back-right` differ by 7.75 %; the
  back-of-head render is visually unmistakable; a repeated render is byte-identical.
- **C7 budget** — CPU, 1280×720, no clip longer than the existing 10.743 s.

## A caveat on the control, stated rather than hidden

`A0`'s rebake today is not byte-identical to the delivered `performance.json`:
the apprentice is identical on all 258 frames, the master differs on 58 frames
(f191-216, f225-256) in `armR` and `reach`. The reaction frames are unaffected —
`A0`'s f245 and f250 stills are byte-identical to the frames recorded in
`.scratch/2026-11-21-comedy-gaze-subject/` (`50129 67282469f83dd1d2`,
`57018 6fd0c48087fcb575`) — so the per-beat comparison is sound. But a full-film
claim made from today's tree would be measuring that drift, not this ticket.

## Scope

No `episodes/` byte written. All arms live under `.scratch/2026-11-22-reaction-target/`.
No engine change, no commit, no GPU, no paid call, no holdout.
