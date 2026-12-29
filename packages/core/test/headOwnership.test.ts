import {test} from "node:test";
import assert from "node:assert/strict";
import {compiledBeat} from '../../core/test/compiledBeat';
import {evaluatePerformance} from "../../studio/src/performance/evaluate";
import {deriveActorPose} from "../src/motor/actorPose";

// One head, one owner. #1180 let an eyeline turn the head, then measured the
// collision in `showcase-states` f7: the `proud` posture verb ("chin rises into
// the eyeline") and the eyeline both wrote the same hinge, and the second one
// pushed the head to 10.88 deg -- past the 6.5 deg where a turn stops reading as
// an aim and starts reading as a pose (.scratch/2026-11-21-head-ownership/
// CRITERIA.md). A posture verb that names no target is a way of HOLDING the
// head; while an eyeline is live the eyeline owns the head outright.
//
// Written to fail on the engine before the change: the first assertion is the
// defect itself (both claims summed).

const BASE = {
  id: 'x', x: 960, y: 1080, scale: 1, flip: false, motor: false,
  expression: {gaze: [0, 0] as [number, number], lipsPart: 0, smile: 0},
  tracks: [] as Array<{kind: string; events: unknown[]}>,
};

const boneEvent = (action: string, parts: string[], progress = 0.5) => ({
  active: true, progress, frame: 0, endFrame: 24,
  parts, value: {action, parts},
});

const gazeEvent = (targetX: number, progress = 1) => ({
  active: true, progress, frame: 0, endFrame: 24,
  parts: ['head'], value: {targetX, targetY: 0, parts: ['head']},
});

const poseOf = (tracks: Array<{kind: string; events: unknown[]}>) =>
  deriveActorPose({...BASE, tracks} as any);

const CHIN = boneEvent('chin rises into the eyeline', ['head'], 0.5);
const CANT = boneEvent('raise one brow and cant the head', ['head'], 0.5);

test("a posture verb does not stack on a live eyeline (was: they summed)", () => {
  const gazeOnly = poseOf([{kind: 'gaze', events: [gazeEvent(-34)]}]);
  const both = poseOf([
    {kind: 'bone', events: [CHIN]},
    {kind: 'gaze', events: [gazeEvent(-34)]},
  ]);
  assert.ok(Math.abs(gazeOnly.headTilt) > 1,
    `the eyeline alone must turn the head, got ${gazeOnly.headTilt.toFixed(2)}`);
  const chinOnly = poseOf([{kind: 'bone', events: [CHIN]}]).headTilt;
  assert.ok(Math.abs(chinOnly) > 0.5,
    `the posture verb must still move a head that has no eyeline, got ${chinOnly.toFixed(2)}`);
  assert.ok(Math.abs(both.headTilt - gazeOnly.headTilt) < 0.01,
    `with an eyeline live the head must be the eyeline's alone: ` +
    `gaze ${gazeOnly.headTilt.toFixed(2)} + posture ${chinOnly.toFixed(2)} became ` +
    `${both.headTilt.toFixed(2)}`);
});

test("the posture verb keeps the head when nothing is aimed", () => {
  // Criterion 2: a chin rise is only suppressed where something else has taken
  // over the job. With no eyeline it is the sole owner and must be unchanged.
  assert.ok(Math.abs(poseOf([{kind: 'bone', events: [CHIN]}]).headTilt) > 0.5,
    "a chin rise with no eyeline lost its head movement");
  assert.ok(Math.abs(poseOf([{kind: 'bone', events: [CANT]}]).headTilt) > 0.5,
    "a cant with no eyeline lost its head movement");
});

test("a directionless gaze track is not an owner", () => {
  // comedy-checkin's apprentice carries a gaze track that declares no target on
  // the frames its chin rises. That must keep its head, or the guard above would
  // silence every posture verb in the show.
  const chin = poseOf([
    {kind: 'bone', events: [CHIN]},
    {kind: 'gaze', events: [{active: true, progress: 0.5, frame: 0, endFrame: 24, parts: ['head'], value: {parts: ['head']}}]},
  ]).headTilt;
  assert.ok(Math.abs(chin) > 0.5,
    `a gaze event with no target must not take the head from the posture verb, got ${chin.toFixed(2)}`);
});

test("a physical head action is not suppressed by an eyeline", () => {
  // A cup has to reach the mouth and a hand has to reach the hair, whatever the
  // eyes are doing. Only the pure posture verb is under this rule.
  const sip = poseOf([
    {kind: 'bone', events: [boneEvent('sip the tea', ['hand_r'], 1)]},
    {kind: 'gaze', events: [gazeEvent(34)]},
  ]);
  const sipAlone = poseOf([{kind: 'bone', events: [boneEvent('sip the tea', ['hand_r'], 1)]}]);
  assert.ok(sip.headTilt > sipAlone.headTilt + 1,
    `the sip must keep its own head movement alongside an eyeline: ` +
    `alone ${sipAlone.headTilt.toFixed(2)}, with eyeline ${sip.headTilt.toFixed(2)}`);
});

// The synthetic events above fire once each. On a real compiled manifest every
// event arrives TWICE (evaluatePerformance hands the motor both the scene track
// and the subject track), which is why #1180 had to route its term around the
// loop. The rule above is inside that loop, so it must be checked where the
// duplication actually happens.


test("on the real beat the stacked head stays inside the eyeline's own bound", async () => {
  const manifest = await compiledBeat('showcase-states');
  let checked = 0;
  for (let frame = 0; frame < 86; frame++) {
    const lin: any = evaluatePerformance(manifest, frame).actors.find((a: any) => a.id === 'lin');
    if (!lin) continue;
    const chin = lin.tracks.some((t: any) => t.kind === 'bone' &&
      t.events.some((e: any) => e.active && /\b(?:cant|chin)\b/i.test(String((e.value as any)?.action ?? ''))));
    // f64 has the chin alone (the eyeline has ended): there the posture verb is
    // the sole owner and must keep the head, so this guard only speaks where
    // BOTH claims are live. Asserting outside that window would demand the
    // suppression criterion 2 forbids.
    const aimed = lin.tracks.some((t: any) => t.kind === 'gaze' &&
      t.events.some((e: any) => e.active && Number.isFinite((e.value as any)?.targetX)));
    if (!chin || !aimed) continue;
    const total = deriveActorPose(lin).headTilt;
    const rest = deriveActorPose(lin, true, false).headTilt;
    assert.ok(Math.abs(rest) < 0.01,
      `at f${frame} a live eyeline still let the posture verb add ${rest.toFixed(2)} deg ` +
      `(head ${total.toFixed(2)})`);
    checked++;
  }
  assert.ok(checked > 0, "no frame on this beat had both claims live - the guard is not exercising the rule");
});
