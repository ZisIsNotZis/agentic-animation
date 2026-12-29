import {test} from 'node:test';
import assert from 'node:assert/strict';
import {nativeDraftArtworkFixture} from './helpers/figureArtwork';
import {FIGURE_VIEWS} from '../src/schemas/figureArtwork';
import {bakeSceneMotor} from '../src/motor/index';

// The unit tests in viewRebase.test.ts exercise the proposal's own view-change
// marker directly. That is not enough: the marker has to survive the trip from
// the controller state through `capture` into the proposal. Commenting out that
// one spread left every unit test green while the pipeline refused every view
// change again, so this test bakes the real path and reads the orientation track.

const orient = (start: number, orientation: string) => ({
  kind: 'call', subject: 'm', start, end: start + 0.2, concurrent: true,
  tracks: [{kind: 'bone', target: 'm', events: [{at: 0, duration: 0.2,
    value: {orientation, phase: 'turn', action: `turn the body ${orientation}`, parts: ['head']}}]}],
});
// Without one motor intent bakeSceneMotor returns undefined and measures nothing.
const idle = (start: number) => ({
  kind: 'call', subject: 'm', start, end: start + 0.2, concurrent: true,
  tracks: [{kind: 'motor', target: 'm', events: [{at: 0, duration: 0.2, value: {intent: 'bow'}}]}],
});

async function bake(claims: ReturnType<typeof orient>[]) {
  const art = await nativeDraftArtworkFixture();
  const skeletonViews = Object.fromEntries(FIGURE_VIEWS.map(v => [v, art.views[v].skeleton])) as any;
  return bakeSceneMotor({
    durationSec: 5, startSec: 0, supports: [], objects: {},
    actors: {m: {at: [0.6, 0.64], facing: 1, scale: 0.88, skeleton: art.views.front.skeleton, skeletonViews}},
    tracks: [{subject: 'm', events: [...claims, idle(4.6)]}],
  } as any, {width: 1280, height: 720}) as any;
}

const track = (traj: any): string[] => {
  const out: string[] = [];
  let last: string | undefined;
  for (const f of traj?.actors?.m ?? []) if (f.orientation !== last) { out.push(f.orientation); last = f.orientation; }
  return out;
};

test('a view change into the side view bakes, and back again',async()=>{
  const traj = await bake([orient(0, 'front'), orient(3, 'left'), orient(4, 'front')]);
  assert.equal((traj?.actors?.m ?? []).length, 120, 'bake must produce frames');
  assert.deepEqual(track(traj), ['front', 'left', 'front'],
    'the side view must appear in the baked track AND be left again');
  assert.deepEqual(traj.diagnostics ?? [], [], 'no view change may be refused');
});

test('the side view bakes as a starting view and can be left (no stale anchor left behind)',async()=>{
  const traj = await bake([orient(0, 'right'), orient(3, 'front')]);
  assert.deepEqual(track(traj), ['right', 'front']);
  assert.deepEqual(traj.diagnostics ?? [], [], 'no view change may be refused');
});

test('a quarter view change still bakes (it never depended on this fix)',async()=>{
  const traj = await bake([orient(0, 'front'), orient(3, 'front-right'), orient(4, 'front')]);
  assert.deepEqual(track(traj), ['front', 'front-right', 'front']);
  assert.deepEqual(traj.diagnostics ?? [], [], 'no view change may be refused');
});
