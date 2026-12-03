# COMEDY-CUP-HANDOVER-4622 — a cup changes hands on screen

Capture, not a contract. The finding it supports lives in
`docs/`; this tree holds the artifact and the receipts behind it.

## Open this first
## Open this first

The shortest path, no clone and no git account needed — one HTTP request:

```sh
curl -L -o cup-handover.mp4 \
  https://raw.githubusercontent.com/ZisIsNotZis/agentic-animation/evidence/4622-cup-handover/evidence/tickets/COMEDY-CUP-HANDOVER-4622/readable-clip-4622.mp4
```

Or take the whole bundle with the receipts:

```sh
git clone -b evidence/4622-cup-handover https://github.com/ZisIsNotZis/agentic-animation.git
cd agentic-animation/evidence/tickets/COMEDY-CUP-HANDOVER-4622
```

Either way, no browser, no build, no code: open the mp4 with any player. It is
f16–f150 of the `offer_gaze_3259` beat, 5.62 s at 24 fps, 1280×720, sha256
`f9fb69174c511a7d2b49f4f208118a97b4d01ced8a63b75c87b79df43dd31704`, 249 197 bytes.

What a viewer sees, in order: the cup sits on the counter; the person on the
left picks it up and holds it (about 1.3 s); the other hand arrives; the cup
ends up with the person on the right. The supervisor watched this cut and
described exactly that sequence.

## The boundary this clip does NOT clear — read before quoting it

**The cup's outline is 59 px at 1280×720, so ~29.5 px at 640 and ~15 px at
320.** Nobody has measured whether the handover is still readable at 320 px
wide. It is an open question, not a verified result. The head-tilt channel in
this beat survives downscaling because it occupies a whole head; this prop
does not.

## The two receipts, and which one is the judgment

| file | what it is | use it for |
|---|---|---|
| `receipt-cup-owner-135.json` | the instrument's raw output (`cup-owner.py`, unchanged) | nothing. It carries a **known defect** — see below |
| `receipt-states-135.json` | the same pixel numbers, re-classified after the defect was fixed (`derive-states.py`) | **the judgment**: every span and switch quoted from this slice |
| `receipt-hand-gap.json` | the baked motor's per-frame hand gap and `holds` truth | scoring only; never an input to the pixel reading |

The defect: `cup-owner.py`'s sole-hand branch named the only hand present
without any distance gate, so on f16–f22 it called the giver the owner while
his hand was 107→62 px away and the cup was still on the counter (baked
`holds` is `None` until f27). `derive-states.py` applies the gate the two-hand
branch already had (`near ≤ 55 px`) to that branch and reports both readings
side by side. The seven frames they disagree on are recorded in the receipt
(`corrects.framesWhereShippedReadingDiffers`), not silently absorbed.

## The readings

| quantity | value |
|---|---|
| derived owner spans | `none` f16–f22 · **`giver` f23–f60 (1.58 s)** · `neither` f61–f118 · `receiver` f119–f150 |
| baked holder changes | exactly **one**, `giver → receiver`, at **f119** |
| agreement with baked truth | 131 of 135 frames agree or tie; the 4-frame disagreement (f23–f26) is the rise before the pickup and is disclosed |
| control | cup centroid shifted 260 px left onto counter with no hand: **no owner named** (ratio 1.68, nearest hand 155.95 px) |

The opening stretch exists because the window starts at f16 rather than f100:
by f100 the receiver has already reached the cup, so the old window opened on
a tie. This is a framing decision, `episode.yml` is unchanged.

## Re-verifying — three tiers, and only two run from a clone

`bash verify.sh` runs tiers A and B.

**A — the artifact is the accepted one.** sha256 `f9fb6917…`, 249 197 bytes,
135/135 frames decode. Needs `sha256sum` and `ffmpeg`. Seconds.

**B — the judgment re-derives from the shipped receipts.** Needs `python3`
only — no Pillow, no node, no browser, no network. It checks: the holder
changes exactly once at f119; the giver's separable stretch covers f23–f60;
the transfer lands on f119 in the same window; the control names no owner; the
seven-frame correction is still recorded. Seconds.

**C — re-rendering and re-reading pixels does NOT run from a clone, and is not
offered as reproducible.** It needs the render tree (`node_modules`), a local
Chromium binary, a free exclusive render slot, and — decisively — the
uncommitted change to `packages/studio/src/performance/evaluate.ts` that puts
the offer projection in the performance at all. On the authoring machine: 135
stills, cpu rasterisation, **331.6 s wall**, then Pillow for `cup-owner.py`.

**Measured trap, worth knowing before you try to shortcut it.** Decoding this
delivered mp4 back to PNG and re-running `cup-owner.py` does **not** reproduce
the certified numbers: the cup outline is a 1-px antialiased stroke, and lossy
encoding erases it — detection drops from 135/135 to 93/135, and the switch
frames move by one to two frames. A lossless re-encode moves them too (4
switch points instead of 2). So the pixel reading is only valid on frames that
came straight out of the renderer, which is exactly why tier C is not claimed.

## Not claimed

- Not measured at 320 px wide (see the boundary above).
- Not a read by an uninstructed viewer. The pairs in `reader-pair-4.png`
  (f40 | f132) were never shown to anyone outside the authoring loop.
- "It is no longer in his hand" is what the pixels show at the transfer. "He
  handed it over" needs a second grip, which is a staging decision and was
  deliberately not made.
- One episode, one fixture. Nothing here says another scene reads the same way.
