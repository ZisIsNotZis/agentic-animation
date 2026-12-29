import {test} from 'node:test';
import assert from 'node:assert/strict';
import {nativeDraftArtworkFixture} from './helpers/figureArtwork';
import {FIGURE_VIEWS} from '../src/schemas/figureArtwork';
import {bakeSceneMotor} from '../src/motor/index';

// `action.think` travels from a low rest hand to a chin-high aim. The straight
// line between those two reachable points dips INSIDE the arm's fold circle
// (|upper-fore|), which the two-bone IK cannot fold to. The drawn palm then sat
// on the fold circle while the motor's reach point sat inside it, so
// `palm-contact` refused the substep. A refusal rolls the WHOLE substep back,
// so the hand never advanced past the first forbidden point: the beat froze for
// the rest of the shot, and every declaration on those substeps -- an
// orientation turn among them -- was discarded with it. Only the first refusal
// per actor was reported, so the later ones never reached the log either.
//
// Measured on the signed comedy-checkin film before this fix: the reach held ONE
// position for f191..f206 (16 frames) while the intent asked for a chin aim
// 66 px away, and the third `pose.orient` of the film vanished. After the fix:
// 11 distinct positions over those frames, reach y 290 -> 222, zero diagnostics.
//
// The later withdrawal through a view change has its own regression in
// retractFoldClearance.test.ts.

const intent = (start: number, duration: number, value: Record<string, unknown>) => ({
  kind: 'call', subject: 'm', start, end: start + duration, concurrent: true,
  tracks: [{kind: 'motor', target: 'm', events: [{at: 0, duration, value}]}],
});
const orient = (start: number, orientation: string) => ({
  kind: 'call', subject: 'm', start, end: start + 0.2, concurrent: true,
  tracks: [{kind: 'bone', target: 'm', events: [{at: 0, duration: 0.2,
    value: {orientation, phase: 'turn', action: `turn the body ${orientation}`, parts: ['head']}}]}],
});

async function bake(claims: ReturnType<typeof intent>[], facing = -1) {
  const art = await nativeDraftArtworkFixture();
  const skeletonViews = Object.fromEntries(FIGURE_VIEWS.map(v => [v, art.views[v].skeleton])) as any;
  return bakeSceneMotor({
    durationSec: 6, startSec: 0, supports: [], objects: {},
    actors: {m: {at: [0.6, 0.64], facing, scale: 0.88,
      skeleton: art.views.front.skeleton, skeletonViews,
      orientations: [{at: 0, orientation: 'front'}]}},
    tracks: [{subject: 'm', events: [
      ...claims,
      intent(5.6, 0.2, {intent: 'bow'}),            // keeps the bake alive to the end
    ]}],
  } as any, {width: 1280, height: 720}) as any;
}

const reachOf = (traj: any) => (traj?.actors?.m ?? []).map((f: any) => f.reach);
const orientationsOf = (traj: any) => {
  const out: string[] = [];
  let last: string | undefined;
  for (const f of traj?.actors?.m ?? []) if (f.orientation !== last) { out.push(f.orientation); last = f.orientation; }
  return out;
};

test('a think reach travels to its chin aim instead of freezing at the fold radius',async()=>{
  const traj = await bake([intent(0.4, 1.2, {intent: 'think', duration: 1.2})]);
  assert.ok((traj?.actors?.m ?? []).length > 60, 'bake must produce frames');

  // Count travel from the start, excluding the deliberate chin hold.
  const pts = reachOf(traj).slice(10, 26).filter(Boolean).map((p: number[]) => `${p[0]},${p[1]}`);
  assert.ok(pts.length > 10, `the think reach must be baked (${pts.length} samples)`);
  assert.ok(new Set(pts).size > pts.length / 2,
    `the reach must MOVE through the beat, not hold one point (${new Set(pts).size} distinct of ${pts.length})`);

  const first = reachOf(traj)[20], last = reachOf(traj)[38];
  assert.ok(first && last && last[1] < first[1] - 20,
    `the hand must climb toward the chin (${first?.[1]} -> ${last?.[1]})`);

  assert.deepEqual((traj.diagnostics ?? []).filter((d: string) => d.includes('palm-contact')), [],
    'palm-contact must not refuse a substep any more');
});

test('a turn declared inside a thinking beat is no longer swallowed by a palm-contact refusal',async()=>{
  const traj = await bake([
    intent(0.4, 2.0, {intent: 'think', duration: 2.0}),
    orient(0.9, 'left'),
    orient(1.5, 'right'),
  ]);
  assert.deepEqual((traj.diagnostics ?? []).filter((d: string) => d.includes('palm-contact')), [],
    'palm-contact must not refuse a substep inside the beat');
  assert.deepEqual(orientationsOf(traj), ['front', 'left', 'right'],
    'both turns declared inside the thinking beat must be baked');
});

test('an ordinary reach that never folds is unchanged',async()=>{
  const traj = await bake([intent(0.4, 0.8, {intent: 'point', target: 'm', duration: 0.8})]);
  assert.deepEqual(traj.diagnostics ?? [], [], 'pointing must not be refused');
  const pts = reachOf(traj).slice(5, 18).filter(Boolean).map((p: number[]) => `${p[0]},${p[1]}`);
  assert.ok(new Set(pts).size > 3, 'the pointing hand travels');
});

test('a front thinking hold lands beside the chin on either facing',async()=>{
  const {joints, space} = (await nativeDraftArtworkFixture()).views.front.skeleton;
  const neck = joints.neck!;
  for (const facing of [-1,1]) {
    const traj = await bake([intent(0.4, 1.2, {intent:'think',duration:1.2,chin:true})],facing);
    const chinX = 1280*.6 + facing * (neck[0]-space.width/2)*.88;
    const chinY = 720*.64 + (neck[1]-space.height)*.88;
    const hold = reachOf(traj).slice(32,36).filter((p: [number, number] | undefined) => p && Math.abs(p[0]-chinX)<20 && Math.abs(p[1]-chinY)<18);
    for (const frame of traj.actors.m.slice(32,36)) {
      assert.ok(frame.skeletonPose.armR.lower > 0, 'forearm must fold up from a low elbow');
      assert.equal(frame.chin,true);
    }
    assert.ok(hold.length >= 4, 'hold the palm near the chin for four frames');
    assert.deepEqual(traj.diagnostics ?? [], []);
  }
});
