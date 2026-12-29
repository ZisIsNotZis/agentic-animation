import {test} from 'node:test';
import assert from 'node:assert/strict';
import {nativeDraftArtworkFixture} from './helpers/figureArtwork';
import {FIGURE_VIEWS} from '../src/schemas/figureArtwork';
import {bakeSceneMotor} from '../src/motor/index';

// A reach hand withdraws along a STRAIGHT line from its key pose back to the
// rest hand. Both ends can be far outside the arm's fold circle (|upper-fore|,
// the inner radius the two-bone IK cannot fold past) while the chord between
// them still passes within a hand's width of the shoulder. When it does,
// `solveArmIK` clamps the distance onto the fold circle, and the moment the hand
// crosses the shoulder's normal the elbow snaps to its other branch: the drawn
// forearm turns 180 deg in ONE substep, `segment-angle-rate` refuses that
// substep, and the substep -- with any orientation declared on it -- is rolled
// back.
//
// Measured on this fixture: after a `think` key pose the chord to the rest hand
// runs 64.57 px -> 156.8 px from the shoulder and passes 9.994 px from it, while
// the fold radius is 17.31 px. Diagnosis before the fix, for a beat with two
// view changes:
//   whole-body proposal exhausted: m at 2.217s;
//   segment-angle-rate/hand_r 180.000 > 7.000
// After the fix: zero diagnostics, and the withdrawal never comes nearer the
// shoulder than the fold circle.
//
// The withdrawal keeps its straight path whenever the chord clears the fold
// circle, so an episode whose retract already worked is byte-identical; the
// second test pins that bound.

const intent = (start: number, duration: number, value: Record<string, unknown>) => ({
  kind: 'call', subject: 'm', start, end: start + duration, concurrent: true,
  tracks: [{kind: 'motor', target: 'm', events: [{at: 0, duration, value}]}],
});
const orient = (start: number, orientation: string) => ({
  kind: 'call', subject: 'm', start, end: start + 0.2, concurrent: true,
  tracks: [{kind: 'bone', target: 'm', events: [{at: 0, duration: 0.2,
    value: {orientation, phase: 'turn', action: `turn the body ${orientation}`, parts: ['head']}}]}],
});

async function bake(claims: ReturnType<typeof intent>[]) {
  const art = await nativeDraftArtworkFixture();
  const skeletonViews = Object.fromEntries(FIGURE_VIEWS.map(v => [v, art.views[v].skeleton])) as any;
  return bakeSceneMotor({
    durationSec: 6, startSec: 0, supports: [], objects: {},
    actors: {m: {at: [0.6, 0.64], facing: -1, scale: 0.88,
      skeleton: art.views.front.skeleton, skeletonViews,
      orientations: [{at: 0, orientation: 'front'}]}},
    tracks: [{subject: 'm', events: [...claims, intent(5.6, 0.2, {intent: 'bow'})]}],
  } as any, {width: 1280, height: 720}) as any;
}

const orientationsOf = (traj: any) => {
  const out: string[] = [];
  let last: string | undefined;
  for (const f of traj?.actors?.m ?? []) if (f.orientation !== last) { out.push(f.orientation); last = f.orientation; }
  return out;
};

test('a withdrawal that would cut through the shoulder arcs around it instead of flipping the elbow',async()=>{
  const traj = await bake([
    intent(0.4, 1.4, {intent: 'think', duration: 1.4}),
    orient(0.9, 'left'),
    orient(1.5, 'right'),
  ]);
  assert.deepEqual((traj.diagnostics ?? []).filter((d: string) => d.includes('segment-angle-rate')), [],
    'the withdrawal must not be refused for flipping the forearm');
  assert.deepEqual(traj.diagnostics ?? [], [], 'the beat must bake with no refusals at all');
  assert.deepEqual(orientationsOf(traj), ['front', 'left', 'right'],
    'both view changes must still be baked');
});

test('a withdrawal whose chord already clears the fold circle is untouched',async()=>{
  // `point` holds the hand out, level with the shoulder, and the rest hand hangs
  // below it: the chord passes well outside the fold circle. The path must stay
  // the straight interpolation it always was, i.e. every reach point must lie on
  // the segment between the key pose and the rest hand.
  const traj = await bake([intent(0.4, 1.2, {intent: 'point', target: 'm', duration: 1.2})]);
  assert.deepEqual(traj.diagnostics ?? [], [], 'pointing must not be refused');
  const frames = (traj?.actors?.m ?? []).filter((f: any) => f.reach && f.reachInfluence < 1);
  assert.ok(frames.length > 3, `the withdrawal must be sampled (${frames.length} frames)`);
  const a = frames[0].reach as [number, number], b = frames.at(-1).reach as [number, number];
  for (const f of frames) {
    const p = f.reach as [number, number];
    // distance from p to the chord a->b
    const abx = b[0] - a[0], aby = b[1] - a[1], l2 = abx * abx + aby * aby;
    const t = l2 === 0 ? 0 : ((p[0] - a[0]) * abx + (p[1] - a[1]) * aby) / l2;
    const dev = Math.hypot(p[0] - (a[0] + abx * t), p[1] - (a[1] + aby * t));
    assert.ok(dev < 0.05, `a clear withdrawal must stay straight (deviated ${dev.toFixed(3)} px)`);
  }
});

test('the fix reroutes a commanded point and weakens no consistency gate',async()=>{
  // A 30 px body shift with the stance feet anchored is a pure hip displacement
  // with no drawing change: the rate gate must still refuse it. If the fix had
  // loosened a limit (or skipped rate gates more broadly than a view swap), this
  // would come back accepted.
  const art = await nativeDraftArtworkFixture();
  const skeleton = art.views.front.skeleton;
  const x = 500, y = 650, scale = .88;
  const targets = Object.fromEntries(['l', 'r'].map(s => {
    const f = skeleton.joints[`foot_${s}`]!;
    return [s, [x + (f[0] - skeleton.space.width / 2) * scale, y + (f[1] - skeleton.space.height) * scale]];
  })) as {l: [number, number]; r: [number, number]};
  const standing: any = {actors: {hero: {skeleton, x, y, scale, flipped: false, pose: {}, footTargets: targets,
    support: {l: targets.l, r: targets.r}, soleOffset: {l: y - targets.l[1], r: y - targets.r[1]}}}, props: {}};
  const kicked: any = {actors: {hero: {...standing.actors.hero, x: x + 30}}, props: {}};
  const {resolveWholeBodyProposal} = await import('../src/motor/wholeBodyProposal');
  const result = resolveWholeBodyProposal(
    {accepted: standing, dt: 1 / 120, time: 3, maxAttempts: 1, presentationTimes: []} as any,
    () => ({state: kicked, samples: [], events: []}));
  assert.equal(result.accepted, false, 'a hip displacement with no drawing change must still be refused');
  assert.ok(result.rejections.some(r => r.constraint === 'joint-rate' && r.joint?.startsWith('hip_')),
    `expected a hip joint-rate refusal, got ${JSON.stringify(result.rejections)}`);
});
