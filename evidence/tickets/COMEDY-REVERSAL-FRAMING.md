# Comedy pilot — the reversal is framed away from its own cause

Ticket: the comedy pilot's next craft step (ROADMAP: "develop stronger acted
keyframes and visible causes for the narrative reversal"). CPU only. No delivered
byte moved, no commit.

## State of the pilot (read from the tree)

`episodes/comedy-checkin/` is **built and shipped and not good enough** — not
missing, not waiting for assets. `dist/comedy-checkin.mp4` 306468 B
`f15d14ac6af0226c`, 10.743 s, voiced (SAPI). ROADMAP's verdict stands: body
acting weak, no hand touches the page, no taste acceptance.

## The finding

The reversal line `那……教为师一下。` is staged under
`camera.cut(master, {shot:"close", zoom:2.7})` while also asking for
`action.point(master, apprentice)`. At 2.7x on the master the apprentice is not
in frame, so **the gesture that causes the turn aims at nothing visible** and the
arm is cut by the frame edge. The turn is carried by the subtitle alone.

That is a framing defect, and it is cheap to test.

## The test (isolated root, CPU)

Two camera calls changed, nothing else: the reversal becomes a two-shot
(`camera.cut()`), the reaction widens 2.5 → 2.0. A control baked from the
**shipped** `episode.yml` with **today's** code isolates the edit from compiler
drift; the full manifest diff between control and draft is **42 differences, all
inside those two `camera.*` calls and their event recipes** — no motor track, no
pose, no dialogue, no timeline change.

Baseline sanity: the control's f221 still is byte-identical to the delivered
frame (`c8ef13bf05879790`), so today's tree reproduces the shipped shot.

## Verdict, read off the matched A/B (`ab-reversal.png`)

- **f221, before:** master fills frame, pointing arm clipped by the left edge,
  apprentice absent. Nothing visible explains the change of mind.
- **f221, after:** both figures in frame, arm points **at** the apprentice, ledger
  between them. The cause is now a visible action aimed at a visible person.
- **f247, before → after:** **almost no gain.** A taller crop of a neutral face;
  the apprentice's reaction still does not read. Framing cannot fix this.

So the framing change is correct, cheap, and **half** a fix. The other half is
reaction acting on the apprentice.

## Second half: the reaction, measured

The reaction shot is **not broken** — six consecutive frames hash to 4 distinct
images, so the rig animates. It is starved: `emotion.shocked` runs 0.5 s and the
shot opens at 10.193 s of a 10.743 s film, so the actor gets 0.55 s and the film
ends mid-expression.

Draft v2 keeps the two-shot and stages `shocked` → `embarrassed` (blush,
downcast gaze — the loser's emotion, not a bystander's) → one silent beat.
Film 10.743 → 11.843 s. `ab-reaction.png` 72394 B `66286ff33be4d5b8`:
impact lines fire at 10.42 s, cheeks are flushed and the gaze drops by 11.58 s.
Read at full size, the reaction carries meaning without the subtitle — for the
first time in this pilot.

Still a draft, and the open decision is the person's: the reversal now costs
~1.1 s of extra screen time, a change to the accepted rhythm.

## Not done, on purpose

No delivered byte touched (`episode.yml` `e4ed7afc7c56602d`, `performance.json`
`af5566cceccf3f64`, mp4 `f15d14ac6af0226c` — identical before and after). No
engine, asset, or motor change. No GPU, no paid call, no re-render of the whole
film.

## The durable, reusable lesson

`make` needs the repo's `.tools/ffmpeg` on PATH (ffprobe is not installed
system-wide) and **`cwd` = the episode's root**, because `loadConfig()` resolves
`library/` from `process.cwd()`. Baking several isolated roots from one cwd
silently uses the wrong library — this bit the R8 staging A/B the same day.

Full working record: `.scratch/2026-11-21-comedy-acting/` (`CRITERIA.md`
`bb2f9965f9a69d54`, `RESULT.md` `24690762195be788`, contact sheet `sheet.png`
`b300d24e27f48f4f`, A/B `a93c6f1ac728e599`).

## The two drafts now coexist as real episodes

Both halves are staged as first-class episodes beside the shipped pilot, not as a
scratch root, so either can be re-rendered alone and the shipped bytes never move:

| film | slug | yml | mp4 | length |
| --- | --- | --- | --- | --- |
| shipped | `comedy-checkin` | 3581 `e4ed7afc7c56602d` | 306468 `f15d14ac6af0226c` | 10.750 s |
| draft A (two-shot + shock→embarrassed) | `comedy-checkin-2shot` | 4114 `b369c51e31f86f6b` | 321506 `edeb15bfaa7fc51b` | 11.833 s |
| draft B (A + `action.scratch_head`) | `comedy-checkin-2shot-b` | 4139 `e60299b625db9402` | 337554 `f0d1208ec1e7b1f6` | 12.958 s |

Each differs from the shipped `episode.yml` in exactly 14 lines (id/title, the two
camera calls, the added reaction beats) and reuses the delivered SAPI takes
unchanged. Re-rendering one was measured to leave the other two films
byte-identical, and the `actingInvariants` suite still passes 4/4 with both new
slugs compiled.

**Two facts worth carrying forward:**

1. `PINNED_TTS_PROVIDER` is keyed by *slug*, so a new draft slug silently falls
   back to the configured provider and refuses to bake ("takes have no exact
   source audio"). Copy the delivered `audio/` in and pass `--provider sapi`.
2. `performance.json` embeds a synthesis timestamp, so its hash is a per-bake
   fingerprint, not an identity. The mp4 hash is the reproducible one.

**Strength of the embarrassment beat:** I tried the stronger version (draft B).
The added `scratch_head` lifts the hand near head height but **away** from the
head — it reads as a wave — and the shoulders never rise, so it is longer and
more visible without being more legible. Recommendation: keep draft A's
restrained beat; a genuinely stronger version needs a new authored action whose
hand target is the head.

Evidence: `reaction-three-way.png` 131506 `c076aa4e6cc44776`; working record
`.scratch/2026-11-21-comedy-draft2/` (`CRITERIA.md` 2000 `33a2588d6d143a5a`).
