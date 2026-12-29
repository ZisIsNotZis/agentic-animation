# R8 painted-contact failure: CPU diagnosis and isolated candidate

## Verdict

**The native-pair bake criterion passes, but the real rally's visible contact
is blocked.** A published projectile.struck event is not proof of contact with
painted artwork. The isolated side candidate removes a measured SVG/declaration
discrepancy but does not bake the new rally successfully, so it is not approved
for production and no immutable library asset was changed.

## Direct observations and causal layer

The integrating manager's existing a-rally video review found an apparent
remote return. In the current manifest, receiver frame64 (2.667s) has baked
reach [762.909952,334.038307] and armR upper -14.094675, lower7.511582. The
renderer evaluator carries both reach and skeletonPose correctly. Recomputing
solveActorFigure/renderedHandWorld from the declared skeleton agrees with reach;
that check alone therefore falsely suggested geometric contact.

Actual artwork says otherwise. In athlete_a/artwork.json, side.hands.r.rest has
one data-kind=hand SVG group translated to **[203.76,356]**. Its side skeleton
instead declares hand_r **[272,356]**, elbow_r[261,278], shoulder_r[248,202].
The painted arm uses shoulder x197.04 and elbow x200.68. ArtFigure rotates the
actual hand SVG in nested elbow and shoulder groups around the declared pivots.
Applying those real nested rotations to the painted anchor, rather than merely
solving declared bones, produces **60.0512 stage px** of hand-contact error at
scale0.88. The difference survives subsequent rigid torso/camera transforms.
The reviewer's independent full SVG-matrix calculation measured approximately
40 screen px at 1280/1920 scale, matching this cause. Their initial rough visual
point was the near-side other hand, not the right-hand anchor; the correction
does not remove the blocking finding.

The generator cause is tools/art-direction-study/athlete_parts.py:
Frame(view,side) applies SIDE_PROJECTION when painting arms/hands, while
skeleton(view) copied unprojected JOINTS for every view. Per-view declarations
and actual painted joints were never compared. The existing partBounds test
only equates front skeleton.json to artwork front metadata, not metadata to ink.

There is also a separate known prop-size seam: motor collider uses shuttle
stage scale0.58 whereas motor prop projection draws size[200,160]/scale1. That
is not the cause of the measured arm-anchor discrepancy and was not changed.

## Red proof and affected scope

A CPU actual-SVG-anchor FK assertion on the original athlete side asset exits1:
painted anchor[203.76,356], declared[272,356]; actual world[703.254692,330.362818],
declared world[762.909953,323.478307]; distance60.0512px. This particular dump
omits a common torso offset; applying the complete torso transform to both
points changes their positions but not that distance. It explicitly reads
views.side.hands.r.rest, not the first translate in a composed SVG.

Other direct observations:
- Athlete quarter/quarter_back right hand anchor differs by27.6 design px.
- Athlete front/back differs by2 design px, below the side error by an order of
  magnitude; it is not asserted as a normal-size visible defect here.
- Gymnast_b uses the same generator pattern. Its quarter right-hand paint
  anchor is[243.4,368], declaration[282,368]:38.6 design px. Its side right-hand
  rest SVG is empty, a separate invisible-hand case; it must not be reported
  from a naive first-translate parser.
- Lin_b_draft is a different generator/transform format. No defect is claimed
  from this investigation's athlete-specific SVG extraction.

## Isolated correction experiment

athlete_parts.py now accepts **--draft DIR**, which refuses the immutable
athlete_a output path and writes a disposable candidate. Only the candidate's
side-view limb joints use the same Frame projection that paints them; the
right arm lengths follow the projected chain. The existing paint is unchanged.
The normal library resource was not regenerated, replaced or rebound to an
accepted episode. Other views are intentionally not corrected in this bounded
experiment, nor are all declared shape colliders derived from ink.

Reproduce CPU-only:

- python tools/art-direction-study/athlete_parts.py --draft <temporary-dir>
- python tools/art-direction-study/test_athlete_projection.py

The three new Python tests pass: both side-hand anchors agree through four
nonzero/zero nested arm poses; projected right bone lengths match their chain;
and writing a candidate leaves the accepted asset's bytes unchanged. The same
actual SVG FK assertion against the draft gives error5.68e-14px. This is a
local painted-anchor proof, **not** whole-body or visual acceptance.

The candidate was injected into an in-memory registry only, then compiled
against the new a-rally's same semantic source and silent durations2.2s/1.1s.
It **fails** with server2.217s, segment-angle-rate/hand_r35.972>7.000 and
whole-body proposal exhausted, publishing no strike. The correct response is
to investigate the contact trajectory's rate/joint branch under the corrected
geometry, not to widen tolerance or claim the side asset is finished.

Quarter views project the two arm chains differently, while solveArmOntoReach
currently consumes one skeleton.arm upper/fore pair for both sides. That
additional limitation is recorded, not silently fixed by this experiment.

## Handoff

Original athlete_a, original accepted episode and projectile forces/elevation
remain unchanged. No GPU, GL, rendering or encoding was used in this diagnosis.
Manager owns independent SVG-oracle review, any next geometry/trajectory work,
actual visual re-validation and decisions about a new immutable asset identity.
CPU-only draft outputs and proof scripts are disposable evidence, not library
production assets. Motor event/test success must not override this failure.
