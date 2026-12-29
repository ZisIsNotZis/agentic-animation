# Backlog — renders are not byte-reproducible across sessions

Status: **cause identified 2026-11-20; delivery default changed to one worker.** The
probe below was run, and the answer is Remotion concurrency — not the
Chromium/rasterizer state the original guess pointed at. Found 2026-10-18 during the
M4 v4 fix round ([ART_MATERIALS_M4](../art/ART_MATERIALS_M4.md)).

## Cause (2026-11-20, `episodes/comedy-checkin`)

Four renders of the **same byte-identical** `episode.yml`, same machine, same CPU
rasterization path (`ANIM_RENDER_DEVICE=cpu`, swangle, hardware acceleration off):

| render | `render.concurrency` | size | sha16 | frames differing from the conc=1 pair |
|---|---|---|---|---|
| A1 | 1 | 306581 | `dbc942d2c7160f5b` | — |
| A2 | 1 | 306581 | `dbc942d2c7160f5b` | 0 / 258 (byte-identical files) |
| B1 | 4 | 306634 | `b1209f9f788f7adc` | 45 (f213–257) |
| B2 | 4 | 307393 | `34b0ca17f89a9d56` | 45 (f213–257) |

- The input was identical, proven rather than assumed: the four manifests this render
  consumed were kept (`manifest-{A1,A2,B1,B2}.json`, 1347198 B each); with only the
  volatile `at` / `inputHash` fields masked their canonical-JSON hashes are all
  `db28557bd9cd9b01`, and the decodable audio PCM of the renders is one hash
  (`70b506b2efd3fbfc`).
- ⇒ The delta is introduced after evaluation and before/inside encoding, and
  **concurrency is its only switch**: flipping nothing but that number flips the output.
- Concurrency 4 is **not continuous noise** — it lands in a small discrete set: B2 is
  byte-identical to a render made two hours earlier (`candidate2-1280x720.mp4`, same
  sha, including an extra scenecut keyframe at f245). The set size is unknown; two
  values were observed.
- Keyframe structure is **not** a usable criterion: B1 and A1 share `keyframes=[0,80,109]`
  yet differ in pixels.

### This widens the original observation

The original note said "inside one session it is byte-identical, and a repeated render
in the same run is byte-identical too." That is only true at concurrency 1. **Two
back-to-back renders in the same session at concurrency 4 differed** (B1 vs B2), so the
state does not merely flip between sessions — it flips between renders whenever more
than one worker rasterizes.

## What changed in the product

Delivery default is now **one** worker: `anim.config.json` `render.concurrency`, the
fallback in `packages/core/src/schemas/config.ts` (`RenderLimitsSchema`) and
`docs/schemas/anim.config.schema.json` are all `1`; `docs/3_REQUIREMENT.md`,
`docs/6_ARCHITECTURE.md` and `docs/9_PIPELINE.md` state it. `--threads N`
(`packages/cli/src/index.ts:52`) still raises it for previews and lab work. Cost on a
10.75 s / 258-frame episode: 50.5 s at concurrency 1 vs 51.0 s at 4.

## What this does NOT fix

- **Not localised inside the renderer.** Why the first visible difference is exactly
  f213 (8.875 s) has no mechanism; that time is not an event boundary (nearest are
  8.589 s and 10.193 s). Fixing that was explicitly out of scope — the delivery
  criterion did not need it.
- **No Chromium build / GPU driver / `gl` mode recorded.** The original probe also asked
  for those; this round pinned the renderer path (`cpu`, swangle) but did not sweep
  builds. If a future round sees concurrency-1 renders disagree across sessions, that
  sweep is the next step, and the answer is no longer "probably concurrency".
- **Existing delivered artifacts were not re-rendered.** `dist/comedy-checkin.mp4`
  (306468 `f15d14ac6af0226c`) predates the current evaluator by two hours and was left
  untouched.
- Evidence binding for **older** artifacts made before this default: those hashes were
  produced at whatever concurrency was then configured and cannot be reproduced by a
  fresh render. Bind them to manifest + revision + command, or compare pixels with a
  stated tolerance, not to a sha.

## Evidence

- `D:/vibe/agentic-animation/.scratch/2026-11-20-cut415/REPORT-474.md` — the four-render
experiment, manifests and per-frame comparison.
- `.scratch/2026-11-20-cut415/{A1,A2,B1,B2}.mp4` — all four kept on disk.
- `.scratch/2026-11-20-cut415/REPORT-487.md` — the config change and its regression render.

## Original observation (kept for history)

The same still, from the same manifest, art and renderer, differed by **1 level** in
**80988 px (8.8 % of a 1280×720 frame)** between two sessions; a render of the M4 art and
a render of the untouched M3 art in the same session were byte-identical to each other.
Whichever way the state sat, it also changed blend-layer composites: an ablation arm
that drops `material_detail` differed between frames in 4222 px at antialiased edges
(max 14 levels) in one state and in 0 px in the other. That round did no renderer,
bundler or Chrome-flag change and re-baselined its one identity check to a same-session
reference instead.
