# a-rally — additive R8 integration shot, not accepted

This is a new rendition, not an edit of the accepted `a-badminton` serve.
It keeps the serve's force1.0/forceSec0.16 and 40° trajectory, stages both
native athletes at the same depth, and starts the receiver's ordinary push
0.20s after the serve cue. The ordinary call duration override schedules that
cue; it introduces no rally DSL or authored coordinates.

## Measured state

Canonical check/make succeed. The 5.7s manifest contains a serve at2.207s,
velocity[-533,-447], and return at2.682s,[533,-447], with no motor diagnostic.
The source is silence-only by design; it does not prove TTS, lip-sync or sound.
Sudden-move warnings on the descending projectile remain reported.

The five-second canonical preview at `dist/a-rally-preview.mp4` was produced
while validating the integration. The running preview process was stopped on
the user's GPU hard-pause instruction; no successful final render is claimed.
Existing generated media stay ignored. The independent review binds the video,
source and manifest to hashes in
[the review](../../evidence/tickets/R8-VISUAL-REVIEW.md).

## Bounded negative conclusion on contact (#881 / #910)

**R8's contact was never shown to happen.** The shipped hand sits 98–126 screen
px from the painted cork, the accepted return has never had more than ~10 px of
geometric slack (`env.ts`, f60–f63 = +2.7/+8.7/+9.7/+7.5), and the affordable
correction to the declared box is 1 art px of 48 (~2 stage px) before the return
disappears. Contact is therefore not merely unverified at 1x — it is arithmetically
out of reach, and only reads as "no gap" because 18.56 screen px is small at
normal viewing size. This replaces the earlier wording ("the candidate's 2–3 px
margin cannot be certified"); the right statement is that the offset was never
correctable within the budget that keeps the rally.

The cause is not the number but the role: `motor/index.ts` derived a prop's aim
from its contact box, so the box was simultaneously the contact primitive and the
serve's anchor. #910 separated them; see `docs/8_MOTOR.md`. The shared
`library/prop/shuttle/manifest.json` is deliberately left as it is.

### Pinned: the anchor this shot was baked against

With #910's engine and the shared shuttle manifest unchanged, this shot **stops
animating at f65**: the receiver's root holds at x 680.70 and its reach point at
[773.75, 324.00] for every remaining frame, and the shuttle holds at
[810.90, 400.12] with `falling: true` and never lands (the pre-separation bake
settles it at [1316.85, 691] on f100, after a return struck at 2.682 s). The
`whole-body proposal exhausted: … joint-rate/elbow_r 7.448 > 6.000` diagnostic at
2.717 s is where it refuses, and the state is retained from there.

That is not a bug in the separation; it is this rally's own dependency on the
mis-declared box surfacing. The episode therefore declares, on its own instance,

```yaml
objects:
  shuttle:
    use: prop/shuttle
    anchor: [100, 79]
```

**not** in `library/prop/shuttle/manifest.json`. The dependency belongs to this
rendition, not to the shuttle: the shot was authored around the old contact-box
centre, and a shared `aim` would re-couple the two declarations #910 separated
for every future episode. `docs/8_MOTOR.md` owns the rule.

Measured after pinning, against the accepted bake:

- **Events and diagnostics are identical**: `struck 2.207 / struck 2.682 /
  settled 4.167 @[1316.85, 691]`, no diagnostics.
- **Every track agrees to 2.2e-12** (the largest delta over all frames and
  channels, inside `skeletonPose`; 124 of 137 receiver frames and 133 of 137
  server frames are bit-exact, and both props are 137/137). The shot animates
  again: the receiver walks to x 858.35 and the shuttle lands at f100.
- **The rendered frames are byte-identical** to what the accepted bake renders
  (f0/f40/f80/f100/f119 all match, sha256-for-sha256), so the picture is the
  delivered picture and not merely a similar one.

The manifest files are nonetheless not byte-identical — the float last digits
above plus the `generatedBy` timestamp and input hash — so a re-`make` produces
a new file, not a new shot. **`a-rally-preview.mp4` (`d7f277fec29bc696`) is not
overwritten**; decoding it and comparing against a fresh still leaves ~2% of
pixels differing by >8 levels with no translation improving it, which is the
encoded-vs-lossless residual and measures identically against the accepted
bake, i.e. it is not caused by the pin.

The on-disk `performance.json` was the **accepted** (pre-separation) bake,
restored deliberately so it matched the preview. It has since been re-baked with
the pin; its events and tracks agree with the accepted bake as described above,
so a fresh `make` of this episode is no longer a regression.

## Blocking result and next action

**NOT SATISFIED.** Normal-size samples of the return show a roughly 60 px gap
between the shuttle and the nearest hand while the receiver's arms hang down.
The shuttle reverses anyway. Two motor strike events do not establish visible
contact, and this shot must not be delivered as an accepted rally.

Next investigate the receiver's motor-hand-to-native-art propagation, pin the
failure with CPU-only renderer geometry tests, and repair its owning layer.
A new visual review must follow when rendering is allowed. GPU/GL-dependent
rendering, encoding and automatic retries remain paused; only a verified
CPU-only independent path or explicit user reauthorization can permit rendering.
The accepted original serve is not owed another polish pass.
