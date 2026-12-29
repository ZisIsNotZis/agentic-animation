# R8 native airborne interception — measured bake evidence

## Scope and causal correction

The old push waited for a walk to the projectile's current-x stop mark, then
advanced the hand horizontally while chasing current height. That discards the
preparation time while the projectile is already in the arm's envelope.

The minimal fix in `motor/index.ts` prepares a native hand immediately for a
free flying projectile. Each accepted substep searches up to 0.65 s of its live
ballistic path for a future aim inside 94% of bone reach (the existing bent-elbow
point fraction), reachable at a conservative planning speed of 320 px/s. Hand
travel still has its existing acceleration and 480 px/s cap. The unchanged
circle/box contact test alone opens the force window, and the unchanged
whole-body proposal still accepts or rejects the complete motion.

Prediction is an aim heuristic, not contact authorization or a complete moving-
root planner. There is no new receive/force/elevation DSL and no tolerance edit.
No explicit flight-following sweep was needed to meet the fixed-grid criterion.
Legacy puppets retain their historical push path: applying native reception to
them broke the two existing legacy-return tests, so that experiment was rejected.
Held serves and non-projectile pushes retain their original branches.

## Reproduction and observations

Measured on Windows, Node 24.22.2, with the repository's installed dependencies.
The fixed EP fixture is `packages/core/test/nativePair.test.ts`: server x640,
receiver x1500, floor691, native athlete artwork, force1.2 and forceSec0.25.
The new quarter-second test uses all eleven specified cues; it pins serve time
and velocity, rejects any whole-body exhaustion/nonfinite failure, checks finite
roots/props, and requires every unsuccessful cue to report `strike missed`.
All existing assertions are unchanged.

Baseline was measured before implementation: 1/11 succeeds, at cue2.12, return
2.227s. The old evidence says 2.218s; that historical value was not reproduced on
this tree/platform, and was not used as an expected value. Baseline cues2.08 and
2.32 report `segment-angle-rate/hand_r 8.419 > 7.000` exhaustion; the other eight
failures report `strike missed`. Every baseline serve is1.407s/[1000,-839].

| cue (s) | candidate second struck (s) | diagnostics |
| --- | --- | --- |
| 1.90 | 2.115 | empty |
| 1.96 | 2.122 | empty |
| 2.00 | 2.128 | empty |
| 2.04 | 2.128 | empty |
| 2.08 | 2.135 | empty |
| 2.12 | 2.134 | empty |
| 2.16 | 2.168 | empty |
| 2.20 | none | strike missed |
| 2.26 | none | strike missed |
| 2.32 | none | strike missed |
| 2.40 | none | strike missed |

Result: **7/11**, cue interval1.90–2.16 = **0.26s**; zero exhausted proposals,
NaNs or frozen trajectories across the grid. All serves remain1.407s and
[1000,-839], every return launches[-1000,-839] (same force and40° elevation).
This proves the requested grid criterion, not success for every continuous cue,
asset, scale or staging. The remaining late cues honestly miss.

Run from repository root:

`node --import tsx --test packages/core/test/nativePair.test.ts packages/core/test/projectile.test.ts packages/core/test/handHold.test.ts`

Final targeted rerun: **19/19 pass**, including the strengthened R8 test,
legacy return, R7 off-hand carry/release and existing held/native projectile
checks. `node node_modules/typescript/bin/tsc --noEmit`: exit0.
Full-suite and canonical smoke acceptance are the integrating manager's checks;
this worker does not claim visual approval or a delivered rally shot.

## Episode non-regression comparison

An isolated `git archive HEAD` was extracted to a disposable baseline tree,
with only dependencies linked. Baseline and candidate compiled every original
`episodes/*` directory via `compileEpisode`, `loadAssetRegistry` and
`loadPlugins`, identical deterministic speech timing (1s, empty markers), then
SHA256 of JSON sceneTrack.map(({id,motor})=>({id,motor})). Neither the shared
source nor accepted episode was swapped. **All14 compilable original episodes
have equal motor digests** (table below).

The two speech-aligned demonstrations ai-work-adventure and liu-secret reject
on the same missing marker in both trees, so they have no bake digest under
this timing fixture. qa-orientations has no episode.yml in either tree. The
manager's new in-flight a-rally is not part of HEAD's comparison set. A matching
b-bar-swing digest does not establish that its motor diagnostics are acceptable.
The digest fixture is not production speech timing; the manager separately
checks the accepted canonical artifact with its measured audio.

| episode | identical baseline/candidate motor SHA256 |
| --- | --- |
| a-badminton | `3b42268c53016e95120753a748f715f964d194e9eb2c8ad26e3c1e33de19fbea` |
| b-bar-swing | `52e682008c5822f79aeb737e5292bf3ec3757411412a3b753b1b58ebfd6eb6da` |
| bailan-system | `4287b4f81fcf6f7f989535b61e21993d6eb54d6731ed4787677f513f5f72140b` |
| m5-acting | `a18373a102e4709ac676a6ea0d526cf19cfa1e6dd7db69b231bfa9a96e381ad1` |
| m6-film | `5555c6e8455130d1b14b4ee1b2ce96ac92ae14834732e6f8d113fde4aa73f10d` |
| m7-transfer | `59dd5e8d4d7fde90289637b2b53b2b7b7a8253d04f9bc0bd58193c07f070fa1f` |
| showcase-actions | `c92bf78b64817a20948bea28727d34e1411565d7f641885fe1dab6d069380762` |
| showcase-camera | `a14d8cf3060b917f853516e2e821e257b784a5deda65db072e2a318ea2565729` |
| showcase-effects | `87495b21fe28606498ef64d70f741d9b2f9c0a4b30e8f5b11ecadcb7ae345fce` |
| showcase-orientations | `39a074df26e247bd9201dbb3ffe57fda65acd4ba43cb3e5635948905ba7750ef` |
| showcase-props | `ae059abb1753c9f8d1a37ae22937d1e249898f39db741d21108915168a5b2c46` |
| showcase-snow | `876f872c49724370efdeb153ded7a41f63ac14de7b7cb137290367763abf0d01` |
| showcase-states | `553d97eeb18ed5e6edd4d5bbe3376172381dec7a5876dced602f9fa6f9161cb4` |
| showcase-voice | `2ac70f24537decb2d7238d499a7c9cb19d343750b128320ac103146dfa8a79b9` |

## Remaining integration

Manager owns full-suite rerun, canonical smoke/media checks and roadmap verdict.
No accepted episode, authored force/elevation, or whole-body tolerance was edited.
The fix is deliberately not a universal interception or physically complete
racket-contact system; visual quality must be judged in a shot carrying a rally.

## New-shot authoring probe (not visual approval)

The first a-rally trial dispatched receiver push simultaneously with the serve,
while the shuttle was still held, selecting historical approach rather than
free-flight preparation. A disposable copy of that episode, with the same
semantic staging/poses and force1.0/forceSec0.16, succeeds when server push is
a blocking call with durationSec0.08–0.20, followed by receiver push. Measured
delays0.08/0.12/0.16/0.20 yield returns2.632/2.652/2.674/2.682s, all with empty
diagnostics; serve remains2.207s/[-533,-447], return[533,-447]. The timing
provider reproduces its silent pickup2.2s and tail1.1s. Suggested authoring:
`{...action.push(server, shuttle, 1.0, 0.16), durationSec: 0.12}`, then a separate
`{action.push(receiver, shuttle, 1.0, 0.16)}` statement. This worker did not edit
the manager-owned episode. The actual canonical make/render is still required.
