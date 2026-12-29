import {test} from 'node:test';
import assert from 'node:assert/strict';
import {compiledBeat} from '../../core/test/compiledBeat';

// Why this test does not use a hand-built fixture:
//   The obvious guard -- bakeSceneMotor with `supports: [{kind:'floor',...}]` and a
//   `right` orientation -- PASSES on the engine that refuses the real episode. Measured:
//   footSupport is `undefined` on every frame, so no foot is ever a stance foot and
//   `stance-drift` never executes. A guard whose fixture cannot reach the gate is a
//   self-proof, not a guard. So this test compiles a turn into the episode’s motor
//   track, where footSupport is {l:true,r:true} and the gate does run.
//
// What it guards (found 2026-11-22, against the engine at that date):
//   Declaring a side view (`right`) on a supported actor is REFUSED with
//   `stance-drift/foot_r 54.922`, yet the orientation label and the artwork still
//   switch. `viewShift` is present in capture() but absent from the state the
//   validator sees, and after the refusal the controller's orientation is already the
//   new view, so the `orientation===state.orientation` early-out means the marker is
//   never re-set. One refusal therefore disables the exemption permanently.
//
// The test is written to go RED on that engine and GREEN once a view change on a
// supported actor no longer trips the stance gates.

const manifest = await compiledBeat('comedy-checkin','turn');
const scene = manifest.sceneTrack[0]!;
const frames = scene.motor?.actors?.master ?? [];
const diagnostics: string[] = scene.motor?.diagnostics ?? [];

test('the accepted episode bakes a supported actor with stance feet (precondition)', () => {
  assert.ok(frames.length > 0, 'no frames baked -- the measurements below would be vacuous');
  const supported = frames.filter((f: any) => f.footSupport?.l && f.footSupport?.r).length;
  assert.ok(supported > 0,
    'no frame in the accepted episode has supported feet: stance-drift would never run ' +
    'and every stance assertion in this file would be a self-proof');
});

test('no supported actor is refused by the stance gates', () => {
  assert.deepEqual(diagnostics.filter(d => /stance-drift/.test(String(d))), [],
    'a refused stance-drift means the view change was not re-registered: the label and ' +
    'artwork switch but the anchors stay on the old drawing, and the exemption never returns');
});

test('a supported actor actually transitions from front to right', () => {
  const turn = frames.findIndex(f => f.orientation === 'right');
  assert.ok(turn > 0 && frames[turn-1]?.orientation === 'front');
  assert.ok(frames[turn]?.footSupport?.l && frames[turn]?.footSupport?.r);
  assert.ok(frames.slice(turn).every(f => f.orientation === 'right'), 'turn must persist');
});
