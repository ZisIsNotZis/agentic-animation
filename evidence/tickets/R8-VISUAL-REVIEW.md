# R8 additive rally — independent visual review

## Verdict

**NOT SATISFIED for a visibly contacted return.** The existing candidate visibly sends the shuttle left, reverses it near the receiver and sends it right again, but the receiver's rendered hand does not meet it. This is a normal-size, tens-of-pixels separation, not an objection to naturalness or a sub-pixel invariant. Bake-level R8 acceptance and this visual verdict are separate. No user acceptance is asserted.

## Goal and scope

Read `docs/0_ROADMAP.md`, `docs/2_GOAL.md`, `qa-stills`, the R8 interception evidence and the two episode inputs. Apply “coarse is correct”: a hand OR racket is an acceptable return mechanism; do not require racket use, lifelike sport technique or polish of the accepted serve. The old serve acceptance covers its named rendition, not the new return. Its provisional cast verdict likewise is not final cast approval.

Manager confirmed this candidate path on 2026-11-12. Its render was interrupted for the GPU hard pause; the file nevertheless contains a decodable five-second preview. The episode is reported as 5.7s, so this is not a final full-episode render or proof of a clean renderer exit. Review used CPU-only FFmpeg native software decode to PNG, no browser or GPU process.

## Artifact identity (SHA256)

- `episodes/a-rally/dist/a-rally-preview.mp4`: `D7F277FEC29BC696CB933DC56120E43B5B6E6D823D949190D06FEC288DCCB079`.
- `episodes/a-rally/episode.yml`: `E2627215828AC3F1867E558F401F8243C357219893B905F3594045D3B90E57B5`.
- `episodes/a-rally/performance.json`: `2EE43032B69F4C2702DC79B8A9EBDD672906CFB932A19AC561F76F25F908BB3D`.

FFprobe independently reports 1280×720, 24fps, 120 frames, 5.000s, HEVC video. Inspection was of decoded full 1280×720 frames, not enlarged crops. No audio stream was present in this preview; speech/lip/audio QA is not established and is not claimed for this silent ellipsis shot.

## Findings

### V1 — BLOCKING: return reads as an uncontacted reversal

Evidence is the consecutive native 24fps frames n63/n64/n65 (zero-based), at 2.625 / 2.6667 / 2.7083s. Both receiver hands remain down beside his body while the shuttle travels to his right and reverses. At n64 the shuttle center is approximately screen x533 and the near hand x445; even the shuttle's nearest outer edge is separated from the hand by roughly 60 screen pixels. These approximate coordinates are visual gauges, not automated landmark measurements. The next frame moves the shuttle back right without a visible intervening reach/contact pose. The receiver's racket is absent, and the server's off-hand racket is on the opposite actor; neither is an alternate visible contact explanation.

- `contact-08.png` (n63): `AF43E7E5B9B84A785ED791CAC1E74EA589B31D5CBC3A0F0E1B49A81D46FB98C6`
- `contact-09.png` (n64): `2ADC539CFEEBA62C378548C4F52828932584354B613C78CB3742BD0A58A19839`
- `contact-10.png` (n65): `B29C2A18647946639AE83996ABA5341090DF2A9CFF97457C73E58726E4736FB9`

The reported baked second strike at 2.682s is between n64 and n65; it does not rescue the visibly missing approach/reach around it. This is **not** a demand for the exact simulation contact substep to coincide with a video frame. The visible arm stays down across the surrounding frames.

Recommended disposition: inspect the motor-to-renderer native right-hand pose/reach path for the receiver, then regenerate targeted native-cadence frames and independently review again. A lost reach/pose mapping is a hypothesis, not yet a diagnosed cause. Do not widen contact tolerances or edit the accepted serve to hide the discrepancy.

### Positive observations and nonblocking limits

- The sampled start, pickup/serve vicinity, reception, recovery and end keep both entire figures and the shuttle in frame; the fixed camera does not clip their moving silhouettes.
- The shuttle visibly leaves the right/server side, travels toward the left receiver, then travels right and rests. Directional sequence exists, but V1 prevents calling it a believable receive-and-return.
- Players stay distinct without twinning/population changes. They walk close together after the exchange but the inspected silhouettes remain distinguishable. The net foreground occlusion is continuous.
- The oversized shuttle and limited naturalness are apparent but inherited art/style limitations; they are not newly invented blockers. No polish request is made for the old accepted serve.

## Inspection receipt and limits

Read actual PNGs: initial 8fps extraction samples `frame-001`, `017`, `019`, `022`, `027`, `040`; then native-cadence return samples `contact-05`, `07`, `08`, `09`, `10`, `12`. The latter files are extracted with `select='between(n,56,69)'`, fps_mode vfr; contact-N corresponds to original n=(55+N). The 8fps samples locate beats only and are not used alone to decide contact. The exact-frame return sequence, not unit tests or motor event names, establishes V1.

Evidence directory: `D:/tmp/animation-evidence/r8-visual-review-20261112/` (CPU-extracted PNGs; no upscaling or retouching). All listed reviewed samples have a verdict above: containment/continuity acceptable at these samples; reception contact fails. Other generated samples were not individually inspected and are not claimed reviewed. This review does not establish continuous real-time playback, all-frame correctness, the unrendered final 0.7s, audio performance, full-suite regression or historical artifact equality. A remediated shot needs a new hash-bound visual receipt; this document does not authorize release.

## CPU causal follow-up — 2026-11-12 09:47

Independent read-only investigation now rejects the initial lost-consumer-field hypothesis. `evaluatePerformance` produces receiver `reach` at n63/n64, and `solveActorFigure` produces nonzero right-arm angles. Camera is exactly `{x:0,y:0,z:2/3,rotation:0}` at n63–65: the worker-reported world hands project to `[503.932,219.078]` / `[508.607,222.692]`. Thus camera projection cannot explain the drawn separation.

The actual manifest has a **declared-versus-painted native side-view mismatch**:

| right-arm anchor | declared side skeleton | actual side SVG artwork |
| --- | --- | --- |
| shoulder | `[248,202]` | painted upper-arm circle `[197.04,202]` |
| elbow | `[261,278]` | painted elbow circle `[200.68,278]` |
| hand | `[272,356]` | `hands.r.rest` has `translate(203.76 356.0) scale(1.2 1.2)` |

`PerformanceActor` calls `solveActorFigure`, then `ArtFigure`. `ArtFigure.tsx` rotates actual SVG parts about the **declared** shoulder/elbow, nests them under torso translation/waist rotation, and applies actor div scale. The consumer-FK assertion reconstructs the declared joint, not the artwork's actual hand anchor. Matching that declared FK to baked reach is consequently insufficient to establish painted contact. This finding is not a missing reach field or an unexpected camera/Stage scale.

Independent arithmetic follows those actual nested SVG transforms, including torsoY and waistPitch, with actor scale0.88, rotation0 and unflipped receiver. Results (screen pixels):

| frame | declared hand projected | painted hand anchor projected |
| --- | --- | --- |
| n63 | `[503.932,219.078]` | `[463.919,220.370]` |
| n64 | `[508.607,222.692]` | `[468.836,227.282]` |
| n65 | `[513.266,220.042]` | `[473.806,226.794]` |

This exposes approximately **40px** of declared-to-painted error by itself. The original visually estimated x445 refers to the conspicuous down-hanging near-side silhouette, not a mechanically identified right-hand anchor; it must not be treated as a precise right-hand landmark measurement. The arithmetic above is the reliable anchor comparison. Occlusion/hand outlines can further affect the apparent contact silhouette; no raster segmentation or new render is claimed. The original visible-contact failure remains: the actual artwork is materially displaced from the supposedly contacted declared joint.

Exact PNG: `D:/tmp/animation-evidence/r8-visual-review-20261112/contact-09.png`, n64 (hash above); adjacent `contact-08.png`/`contact-10.png` are n63/n65. Read-only scripts and CPU output receipts are saved in the same external evidence directory. No accepted asset/source/episode was changed. A draft-generation correction should align artwork and per-view declarations, not widen contact tests; independent CPU actual-anchor FK can check the correction, but it does not replace eventual visual review under permitted rendering conditions.

## Independent review of isolated projected-side draft — 2026-11-12 09:58

**Accept the limited claim: the draft side-view arm anchors now agree with actual SVG artwork. Do not accept an asset replacement, successful rally bake, collider/ink-bounds correctness or visual completion.** Read `R8-PAINTED-CONTACT.md`, generator diff and the new Python tests; independently ran the three tests (pass) and an XML-based additional check (CPU only).

The test's hand oracle reads the unique actual `data-kind=hand` SVG group and its transform. For this generator format the parent groups are identity and the hand shape origin lies at its palm/wrist base; local scale does not move this origin. It correctly rejects unsupported transform syntax/missing or duplicate anchors instead of guessing. This is a valid **hand-anchor** oracle, not a silhouette/contact-perimeter oracle.

Additional independent checks read the painted shoulder and elbow circles from `arm_u_l/r` SVG XML rather than taking their coordinates from metadata. This is important because applying identical FK transforms to equal hand points proves only equality of those points, not that all painted joints share the declared pivots.

| side | anchor | old declared → actual painted | draft declared = actual painted |
| --- | --- | --- | --- |
| l | shoulder | `[152,202]` → `[191.06,202]` | `[191.06,202]` |
| l | elbow | `[139,278]` → `[187.42,278]` | `[187.42,278]` |
| l | hand | `[128,356]` → `[184.34,356]` | `[184.34,356]` |
| r | shoulder | `[248,202]` → `[197.04,202]` | `[197.04,202]` |
| r | elbow | `[261,278]` → `[200.68,278]` | `[200.68,278]` |
| r | hand | `[272,356]` → `[203.76,356]` | `[203.76,356]` |

All five hand shapes have the same corresponding painted origin. A 21×21 upper/lower angle grid per side gives old left/right anchor error56.34/68.24 design px and draft error0. These grid rotations do not test solver feasibility; they verify that the material SVG anchor and declared anchor transform identically under ArtFigure's arm nesting. Existing right-chain bone-length assertions also pass.

### Bounds and acceptance limits

Neither the three tests nor this check establish full painted ink bounds. `skeleton.parts` capsules use the corrected named joints for arms but their radii are inherited declarations; foot boxes, torso/head boxes and other static shape dimensions were not derived from SVG ink. No raster union, stroke-inclusive bounds, hand-outline contact, leg-pivot audit, all-view correction, world-body proposal feasibility or renderer visibility is established. Therefore “bounds are correct” would be an unsupported extension of this local proof. The worker's report appropriately limits its claim to a local painted-anchor correction and explicitly records the failing server bake (`35.972 > 7.000`). That failure remains a blocker to using the draft in the rally.

### Immutability

Generator `--draft DIR` refuses the exact resolved athlete_a path; the test writes to a temporary directory. The accepted `library/figure/athlete_a/artwork.json` SHA256 was independently measured before and after both CPU checks as `C5B9773F640F8DD794EE95BCC5BE389BC04DD3748DAC0AD0B1F4C22D32003FB1`. No production asset or episode was edited by this reviewer. The original no-argument generator still writes its original OUT; the new flag is a safe isolated workflow when used as intended, not a universal filesystem immutability enforcement mechanism. Do not invoke the default regeneration against the accepted library.

Evidence: `D:/tmp/animation-evidence/r8-visual-review-20261112/draft-independent.py` and `draft-independent-output.txt`; original three-test output is also preserved there. No GPU/GL/video rendering was used. A future correction still requires its own hash-bound actual visual receipt; this CPU result does not revise the failed original candidate's visual verdict.
