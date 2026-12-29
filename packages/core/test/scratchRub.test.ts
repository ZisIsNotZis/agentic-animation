import {test} from 'node:test';
import assert from 'node:assert/strict';
import {nativeDraftArtworkFixture} from './helpers/figureArtwork';
import {FIGURE_VIEWS} from '../src/schemas/figureArtwork';
import {bakeSceneMotor} from '../src/motor/index';

// `action.scratch_head` used to arrive at the head and HOLD there: the drawn hand
// sat on the hairline for the rest of the beat, which reads as "hand on the
// head". A rub needs the fingertip to MOVE while it stays in contact, and that
// is a fact about the trajectory, not about one pose.
//
// The stroke is opt-in through the action's own event field `rub`. The first
// test protects every shipped episode: a call WITHOUT the field must bake
// exactly as before. The second proves the field reaches the bake and that it
// moves the arm the measured way. The third is the readable one: the pose
// travels and retraces itself instead of sitting still.
//
// The shipped amplitude is 2 deg, not the 7 this unit first tried. At 7 the hand
// swung out and the palm turned to camera, which reads as a wave: the far frame
// of that stroke is plainly a raised open hand. The hair-only scan is why 7
// looked safe and was not -- the minimum distance from ANY hand pixel to ANY
// hair pixel stays 1.4-2.2 px at every amplitude, because the heel of the palm
// keeps touching the hairline while the fingers swing clear, so that metric
// cannot tell a rub from a wave. At 2 deg the drawn hand moves 13.9 px and stays
// flat against the hair (.scratch/2026-12-10-scratch-rub/read_shair.py).
//
// What this does NOT establish: that a viewer reads the result as "scratching".
// On the delivered frames the pose barely changes at all, so the beat still
// reads as a hand held against the hair.

const scratch = (start: number, duration: number, rub?: number) => ({
  kind: 'call', subject: 'm', start, end: start + duration, concurrent: true,
  tracks: [{kind: 'bone', target: 'm', events: [{at: 0, duration,
    value: {action: 'hand rises beside the head and the fingertips rub the hairline',
      phase: 'scratch', parts: ['arm_u_r', 'arm_l_r', 'hand_r', 'head'],
      intensity: 1, ...(rub === undefined ? {} : {rub})}}]}],
});

async function bake(claims: ReturnType<typeof scratch>[]) {
  const art = await nativeDraftArtworkFixture();
  const skeletonViews = Object.fromEntries(FIGURE_VIEWS.map(v => [v, art.views[v].skeleton])) as any;
  return bakeSceneMotor({
    durationSec: 5, startSec: 0, supports: [], objects: {},
    actors: {m: {at: [0.6, 0.64], facing: -1, scale: 0.88,
      skeleton: art.views.front.skeleton, skeletonViews,
      orientations: [{at: 0, orientation: 'front'}]}},
    tracks: [{subject: 'm', events: [
      ...claims,
      {kind: 'call', subject: 'm', start: 4.4, end: 4.9, concurrent: true,
        tracks: [{kind: 'motor', target: 'm', events: [{at: 0, duration: 0.5, value: {intent: 'bow'}}]}]},
    ]}],
  } as any, {width: 1280, height: 720}) as any;
}

const arms = (traj: any) => (traj?.actors?.m ?? []).map((f: any) => f.skeletonPose.armR);
const fps = 24;

test('a scratch WITHOUT rub bakes exactly like rub: 0, and nothing outside the beat moves', async () => {
  const bare = await bake([scratch(0.2, 2.5)]);
  const zero = await bake([scratch(0.2, 2.5, 0)]);
  const seven = await bake([scratch(0.2, 2.5, 2)]);
  assert.ok(arms(bare).length > 40, 'bake must produce frames');
  assert.deepEqual(arms(zero), arms(bare),
    'rub: 0 must be byte-identical to omitting the field');

  // A leak would show up as motion BEFORE the beat or AFTER it. The action runs
  // 0.2..2.7 s = f4.8..f64.8, so f0..f4 and f66.. are outside it.
  const a = arms(bare), b = arms(seven);
  assert.deepEqual(b.slice(0, 4), a.slice(0, 4), 'nothing before the beat may move');
  assert.deepEqual(b.slice(66), a.slice(66), 'nothing after the beat may move');
  const moved = [...Array(Math.min(a.length, b.length)).keys()]
    .filter(i => a[i].upper !== b[i].upper || a[i].lower !== b[i].lower);
  assert.ok(moved.every(i => i >= 4 && i < 66),
    `all stroked frames must sit inside the beat (moved f${moved[0]}..f${moved.at(-1)})`);
});

test('rub reaches the bake and moves the arm the measured way', async () => {
  const bare = arms(await bake([scratch(0.2, 2.5)]));
  const rub = arms(await bake([scratch(0.2, 2.5, 2)]));
  const n = Math.min(bare.length, rub.length);
  const diff = [...Array(n).keys()]
    .filter(i => bare[i].upper !== rub[i].upper || bare[i].lower !== rub[i].lower);
  assert.ok(diff.length > 3, `rub must move the arm on several frames (saw ${diff.length})`);

  for (const i of diff) {
    assert.ok(Math.abs(rub[i].lower) <= 90 + 1e-9, `f${i}: lower ${rub[i].lower} left the clamp`);
    assert.ok(Math.abs(rub[i].upper) <= 150 + 1e-9, `f${i}: upper ${rub[i].upper} left the clamp`);
  }

  // The stroke SUBTRACTS from the solved magnitude, because that is the
  // direction measured to slide the drawn hand along the hair and un-hide it.
  // Getting the sign backwards buries the hand in the hair instead, so this is
  // the assertion that would catch a revert of the fix.
  const win = (i: number) => i >= diff[0]! && i <= diff.at(-1)!;
  const peak = (list: any[]) => Math.max(...list.filter((_, i) => win(i)).map((a: any) => Math.abs(a.upper)));
  const heldPeak = peak(bare), rubbedPeak = peak(rub);
  assert.ok(rubbedPeak < heldPeak - 0.5,
    `the stroke must pull the hand back from the head (held |upper| ${heldPeak.toFixed(2)}, rubbed ${rubbedPeak.toFixed(2)}) -- a HIGHER value means the sign is inverted and the hand is being pushed into the hair`);
  assert.deepEqual((rub as any).filter((d: any) => typeof d === 'string'), [], 'no diagnostics expected');
});

test('the stroked hand travels and retraces itself instead of holding one pose', async () => {
  const traj = await bake([scratch(0.2, 2.5, 2)]);
  const pose = arms(traj).slice(0, 70).filter(Boolean);
  const key = (a: any) => `${a.upper.toFixed(4)},${a.lower.toFixed(4)}`;
  const counts = new Map<string, number>();
  for (const a of pose) counts.set(key(a), (counts.get(key(a)) ?? 0) + 1);
  const repeats = [...counts.entries()].filter(([, n]) => n > 1).length;
  assert.ok(repeats > 3,
    `a stroke retraces its own poses; ${repeats} poses were visited more than once`);
  const distinct = counts.size;
  assert.ok(distinct > 10, `the beat must not sit still (${distinct} distinct poses over ${pose.length} frames)`);
  assert.deepEqual((traj.diagnostics ?? []).filter((d: string) => d.includes('joint-rate')), [],
    'the stroke must respect the drawn-joint rate, not be clipped by it');
});
