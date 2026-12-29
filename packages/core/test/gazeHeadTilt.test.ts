import {test} from "node:test";
import assert from "node:assert/strict";
import {compiledBeat} from '../../core/test/compiledBeat';
import {evaluatePerformance} from "../../studio/src/performance/evaluate";
import {deriveActorPose} from "../src/motor/actorPose";

// #1093 fixed WHO a gaze points at and proved it, but the beat still did not
// read: the drawn pupil is clamped to +-2.5 art px (ArtFigure.tsx:85), so the
// whole eyeline is 4.40 screen px in a 21 px eye white, and headTilt stayed
// 0.00 for the entire beat. A face that does not turn cannot show where it is
// looking. This guard pins the missing half: an eyeline the GAZE CHANNEL
// declares also turns the head, within the bound the criteria chose (6.0 deg at
// the +-34 full lock, .scratch/2026-11-21-gaze-headtilt/CRITERIA.md).
//
// Written to fail on the engine before the change: the first assertion is the
// defect itself (a gaze event left headTilt at 0).

const BASE = {
  id: 'x', x: 960, y: 1080, scale: 1, flip: false, motor: false,
  expression: {gaze: [0, 0] as [number, number], lipsPart: 0, smile: 0},
  tracks: [],
};

const gazeEvent = (value: Record<string, unknown>, progress = 1) => ({
  active: true, progress, frame: 0, endFrame: 12,
  parts: ['head'], value: {...value, parts: ['head']},
});

const poseWith = (kind: string, value: Record<string, unknown>, progress = 1) =>
  deriveActorPose({
    ...BASE,
    tracks: [{kind, events: [gazeEvent(value, progress)]}],
  });

test("an eyeline declared on the gaze channel turns the head (was 0.00)", () => {
  const pose = poseWith('gaze', {targetX: 34, targetY: 0});
  assert.ok(Math.abs(pose.headTilt) > 1,
    `a full-lock eyeline left headTilt at ${pose.headTilt.toFixed(2)} deg - the face still never turns`);
  // The bound the criteria chose: 6.0 deg at the +-34 full lock, and not more.
  assert.ok(Math.abs(pose.headTilt - 6) < 0.05,
    `full lock must turn the head 6.0 deg, got ${pose.headTilt.toFixed(2)}`);
  // It is a turn, not a snap: early in the beat the head has barely moved.
  const early = poseWith('gaze', {targetX: 34, targetY: 0}, 0.05);
  assert.ok(early.headTilt > 0 && early.headTilt < 2,
    `the turn must ramp in with the beat, got ${early.headTilt.toFixed(2)} at progress .05`);
});

test("the head turns toward the side the eyes are sent to, and swapping flips it", () => {
  const right = poseWith('gaze', {targetX: 34, targetY: 0});
  const left = poseWith('gaze', {targetX: -34, targetY: 0});
  assert.ok(right.headTilt > 1 && left.headTilt < -1,
    `head must follow the eyeline: right ${right.headTilt.toFixed(2)}, left ${left.headTilt.toFixed(2)}`);
  // Half a lock is half the turn: the term is proportional, not a switch.
  const half = poseWith('gaze', {targetX: 17, targetY: 0});
  assert.ok(Math.abs(half.headTilt - 3) < 0.05,
    `half lock must be half the turn, got ${half.headTilt.toFixed(2)}`);
});

test("a beat that did not ask for a look does not move the head", () => {
  // Expression-declared gaze is a resting direction, not an aim; the bone alias
  // and plain body actions did not ask for a look either. All three must render
  // exactly as they did before this change.
  const expr = deriveActorPose({
    ...BASE,
    expression: {gaze: [0.8, 0] as [number, number], lipsPart: 0, smile: 0},
  });
  assert.equal(expr.headTilt, 0, `expression gaze moved headTilt to ${expr.headTilt}`);

  const plain = poseWith('bone', {action: 'raise arms', parts: ['arm_u_r']});
  assert.equal(plain.headTilt, 0, `a plain body action moved headTilt to ${plain.headTilt}`);

  // A gaze event that declares no direction at all must not invent one.
  const undirected = poseWith('gaze', {});
  assert.equal(undirected.headTilt, 0, `an undirected gaze event moved headTilt to ${undirected.headTilt}`);
});

// The synthetic events above each fire ONCE. A compiled manifest carries every
// event twice and runs a continuity pass whose seed is a full pose, and both of
// those inflated the term to 9.07 deg -- 51% past the cap -- while all three
// tests above stayed green. The bound therefore has to be checked on a real
// manifested beat, not on a hand-built actor.

const CAP = 6.0;

test("on a real compiled beat the eyeline never turns the head past the cap", async () => {
  const manifest = await compiledBeat('comedy-checkin','gaze');
  const worst = {at: -1, tilt: 0};
  let turned = 0;
  for (let frame = 0; frame < 284; frame++) {
    for (const actor of evaluatePerformance(manifest, frame).actors as any[]) {
      // The eyeline term is isolated with the engine's own `gazeHead` switch,
      // not by deleting the gaze tracks: since the head-ownership rule
      // (packages/core/test/headOwnership.test.ts) a posture verb is gated on the
      // eyeline being present, so removing the gaze tracks would re-enable the
      // chin term and this difference would stop being the eyeline's share.
      const tilt = deriveActorPose(actor).headTilt;
      const withoutGaze = deriveActorPose(actor, true, false).headTilt;
      const term = tilt - withoutGaze;
      if (Math.abs(term) > 0.001) turned++;
      if (Math.abs(term) > Math.abs(worst.tilt)) {
        worst.tilt = term;
        worst.at = frame;
      }
    }
  }
  assert.ok(turned > 0, "the eyeline term never fired on this beat - the guard is not exercising it");
  assert.ok(Math.abs(worst.tilt) <= CAP + 0.01,
    `eyeline turned the head ${worst.tilt.toFixed(2)} deg at frame ${worst.at}, past the ${CAP} deg cap`);
});

test('pupils and head turn toward a stage target after the body mirror',()=>{
  for(const [orientation,flip,mirror] of [
    ['front',true,-1],['back',true,-1],['left',false,-1],['front-left',false,-1],
    ['right',true,1],['front-right',true,1],['front',false,1],
  ] as const){
    for(const targetX of [-34,34]){
      const pose=deriveActorPose({...BASE,orientation,flip,
        tracks:[{kind:'gaze',events:[gazeEvent({targetX,targetY:8})]}]});
      assert.equal(pose.gaze[0]*mirror,targetX,orientation);
      assert.equal(pose.gaze[1],8);
      assert.equal(Math.sign(pose.headTilt)*mirror,Math.sign(targetX),orientation);
    }
  }
});

test("authored gaze holds through a camera cut, ends on retarget or scene change", () => {
  const event = (frame: number, x: number, persistent: boolean) => ({
    frame, durationFrames: 4, value: {targetX:x, persistent}
  });
  const manifest = {
    timebase:"frames", video:{fps:24,width:1920,height:1080},
    actors:[{id:"a",tracks:[
      {kind:"gaze", events:[event(0,34,true),event(11,34,true)]},
      {kind:"gaze", events:[event(12,-34,false),event(20,34,true)]},
    ]}],
    camera:[{frame:5,x:10,y:10,z:1}],
    sceneTrack:[{start:0,end:1},{start:1,end:2}],
  };
  const active = (f:number) => evaluatePerformance(manifest as any,f).actors[0]!.tracks
    .flatMap(t=>t.events.filter(e=>e.active).map(e=>[e.frame,e.progress]));
  assert.deepEqual(active(10), [[0,1]]);
  assert.deepEqual(active(11), [[11,1]]);
  assert.deepEqual(active(13), [[12,0.25]]);
  assert.deepEqual(active(17), []);
  assert.deepEqual(active(24), []);
});
