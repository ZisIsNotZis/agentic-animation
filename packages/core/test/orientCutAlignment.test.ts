import {test} from 'node:test';
import assert from 'node:assert/strict';
import {nativeDraftArtworkFixture} from './helpers/figureArtwork';
import {FIGURE_VIEWS} from '../src/schemas/figureArtwork';
import {bakeSceneMotor} from '../src/motor/index';

// A `pose.orient` is normally written on the same line as the `camera.cut` that
// hides it. The camera quantizes that line's start with Math.round(start*fps)
// (studio/performance/evaluate.ts: cameraKeysFromTracks), so the drawing must
// swap on that same frame. The motor used to compare raw seconds (`at<=now`),
// which at frame starts is ceil(start*fps): any start whose fractional frame
// falls in (0,0.5] flipped one frame AFTER the cut, leaking a frame of the old
// body inside the new shot. Measured on the signed comedy-checkin film: 80.250
// and 206.141 leaked, 179.644 did not.
//
// This guard bakes the real path (not a hand-built fixture -- see
// viewRebaseStance.test.ts for why) and asserts the first frame that shows the
// new view is Math.round(start*fps), for starts on both sides of the boundary.

const orient = (start: number, orientation: string) => ({
  kind: 'call', subject: 'm', start, end: start + 0.2, concurrent: true,
  tracks: [{kind: 'bone', target: 'm', events: [{at: 0, duration: 0.2,
    value: {orientation, phase: 'turn', action: `turn the body ${orientation}`, parts: ['head']}}]}],
});
const idle = (start: number) => ({
  kind: 'call', subject: 'm', start, end: start + 0.2, concurrent: true,
  tracks: [{kind: 'motor', target: 'm', events: [{at: 0, duration: 0.2, value: {intent: 'bow'}}]}],
});

async function bake(claims: ReturnType<typeof orient>[]) {
  const art = await nativeDraftArtworkFixture();
  const skeletonViews = Object.fromEntries(FIGURE_VIEWS.map(v => [v, art.views[v].skeleton])) as any;
  return bakeSceneMotor({
    // Long enough for the frame-180 sample; the bake emits one frame per 1/24 s.
    durationSec: 10, startSec: 0, supports: [], objects: {},
    actors: {m: {at: [0.6, 0.64], facing: 1, scale: 0.88, skeleton: art.views.front.skeleton, skeletonViews}},
    tracks: [{subject: 'm', events: [...claims, idle(9.6)]}],
  } as any, {width: 1280, height: 720}) as any;
}

/** First frame index whose orientation equals `want`. */
function firstFrame(traj: any, want: string): number {
  const frames = traj?.actors?.m ?? [];
  assert.ok(frames.length > 0, 'bake must produce frames');
  return frames.findIndex((f: any) => f.orientation === want);
}

const FPS = 24;

test('a swap at a fractional frame in (0,0.5] lands on the camera\'s rounded frame', async () => {
  // 3.3437s = frame 80.25  ->  Math.round = 80  (the cut frame; used to flip at 81)
  const start = 80.25 / FPS;
  const traj = await bake([orient(0, 'front'), orient(start, 'left')]);
  assert.equal(firstFrame(traj, 'left'), 80,
    'the new view must show on the cut frame (Math.round(start*fps)), not one frame later');
  assert.deepEqual(traj.diagnostics ?? [], [], 'no view change may be refused');
});

test('a swap at a fractional frame >=0.5 still lands on the rounded frame (alignment sample)', async () => {
  // 7.4852s = frame 179.644  ->  Math.round = 180, ceil = 180 (both agree)
  const start = 179.644 / FPS;
  const traj = await bake([orient(0, 'front'), orient(start, 'back')]);
  assert.equal(firstFrame(traj, 'back'), 180);
  assert.deepEqual(traj.diagnostics ?? [], [], 'no view change may be refused');
});

test('a whole-frame swap is unchanged (regression guard for accepted episodes)', async () => {
  const traj = await bake([orient(0, 'front'), orient(3, 'left')]);
  assert.equal(firstFrame(traj, 'left'), 72);
  assert.deepEqual(traj.diagnostics ?? [], [], 'no view change may be refused');
});
