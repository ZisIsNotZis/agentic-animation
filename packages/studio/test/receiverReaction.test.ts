import assert from "node:assert/strict";
import {test} from "node:test";
import type {PerformanceManifest} from "../src/performance";
import {evaluatePerformance} from "../src/performance";
import {RECEIVER_REACTION_BUDGET_DEG} from "../src/performance/evaluate";
import {deriveActorPose} from "../src/components/performance/actorPose";

// #1230: the person an eyeline names turns back -- and ONLY that person.
//
// Two mistakes this guard must fail on, both of which an "any gaze mirrors"
// implementation would pass:
//   * a control arm where nobody is addressed must stay at exactly 0.00 deg
//     (an unconditional reaction moves the receiver here too);
//   * the receiver must turn TOWARD the looker, not away from them and not in
//     a fixed screen direction (the fixture puts the looker on the other side
//     in its second arm, so a hardcoded sign fails on one of the two).
// A third: an actor who already has an eyeline of their own keeps it.

/** A gaze event shaped like a COMPILED one: the motor reads `event.value`
 *  (actorPose.ts gazeDirection: `value.gazeX ?? value.targetX`), so a fixture
 *  that writes targetX at the top level is read as an aim of 0 and every angle
 *  in the test is silently wrong -- measured: the looker came out at 18 deg
 *  instead of 34. */
const gazeEvent = (targetX: number, target?: string) => ({
  frame: 0,
  durationFrames: 24,
  ...(target ? {target} : {}),
  value: {targetX, targetY: 0, ...(target ? {target} : {})},
});

const pair = (options: {looker: "left" | "right"; target: string | null; receiverOwnGazeTo?: string}): PerformanceManifest => {
  const at = (id: string) => id === "left" ? [550, 900] : [1370, 900];
  const receiver = options.looker === "left" ? "right" : "left";
  const dx = at(receiver)[0]! - at(options.looker)[0]!;
  return {
    video: {width: 1280, height: 720, fps: 24}, durationInFrames: 48,
    locationScenes: {room: "<svg/>"}, sceneTrack: [{start: 0, location: "room"}],
    actors: [
      {id: "left", placement: {at: at("left") as [number, number]}, scale: .8, present: true},
      {id: "right", placement: {at: at("right") as [number, number]}, scale: .8, present: true},
    ],
    camera: [{frame: 0, x: 0, y: 0, z: 2 / 3}],
    tracks: [
      {kind: "gaze", subject: options.looker, events: [gazeEvent(Math.sign(dx) * 34, options.target ?? undefined)]},
      ...(options.receiverOwnGazeTo ? [{kind: "gaze" as const, subject: receiver,
        events: [gazeEvent(Math.sign(-dx) * 34, options.receiverOwnGazeTo)]}] : []),
    ],
  };
};

const headTilt = (manifest: PerformanceManifest, frame: number, id: string): number => {
  const actor = evaluatePerformance(manifest, frame).actors.find((candidate) => candidate.id === id)!;
  return deriveActorPose(actor).headTilt;
};

const gazeTracks = (manifest: PerformanceManifest, frame: number, id: string): number =>
  evaluatePerformance(manifest, frame).actors.find((candidate) => candidate.id === id)!
    .tracks.filter((track) => track.kind === "gaze").length;

test("the actor an eyeline names turns back; the same frame with nobody named does not move", () => {
  const addressed = pair({looker: "left", target: "right"});
  const anonymous = pair({looker: "left", target: null});
  for (const frame of [6, 12, 18]) {
    assert.notEqual(headTilt(addressed, frame, "right"), 0,
      `f${frame}: the receiver must answer when it is named`);
    assert.equal(headTilt(anonymous, frame, "right"), 0,
      `f${frame}: an unnamed actor must not move -- this is the anti-constant arm`);
  }
});

test("the answer follows the line between the two bodies, not a fixed screen direction", () => {
  // Same pair, looker on the other side. A hardcoded sign flips meaning here.
  const fromLeft = pair({looker: "left", target: "right"});
  const fromRight = pair({looker: "right", target: "left"});
  const rightTurn = headTilt(fromLeft, 18, "right");
  const leftTurn = headTilt(fromRight, 18, "left");
  assert.ok(Math.sign(rightTurn) !== 0 && Math.sign(leftTurn) !== 0);
  // The two receivers stand on opposite sides of their looker, so their heads
  // tilt the opposite way while both are "turning toward the one looking".
  assert.equal(Math.sign(rightTurn), -Math.sign(leftTurn),
    `turns did not follow the geometry: right=${rightTurn} left=${leftTurn}`);
});

test("an actor with an eyeline of its own answers with it -- the reaction never overrides", () => {
  const shared = pair({looker: "left", target: "right"});
  const own = pair({looker: "left", target: "right", receiverOwnGazeTo: "left"});
  // The second arm's receiver already looks at the looker under its own claim.
  assert.equal(gazeTracks(own, 12, "right"), 1, "a second gaze track means the reaction was added on top");
  assert.equal(gazeTracks(shared, 12, "right"), 1, "the reaction is the only track this actor gets");
  // Its head still equals its own eyeline's share: -34 * 6/34 * eased, never
  // the reaction's 3.6 deg ceiling plus the own claim.
  assert.ok(Math.abs(headTilt(own, 12, "right")) <= 6.01 &&
    Math.abs(headTilt(own, 12, "right")) <= Math.abs(headTilt(shared, 12, "right")) * 2,
    "the reaction stacked on an existing eyeline");
});

test("the reaction stays inside its own budget and does not snap", () => {
  const addressed = pair({looker: "left", target: "right"});
  // The engine clamps an eyeline to +-34 (GAZE_HEAD_TILT_PER_UNIT, 6.0 deg), so
  // asserting only "under 6.01" cannot see this constant at all: any value of
  // RECEIVER_TURN_DEG above 6 clamps to the same 6.0 and the guard stays green
  // (measured: a 20 deg mutation passed). The budget that matters is that the
  // ANSWER is strictly smaller than the LOOK, which is what makes it read as a
  // reply instead of a bid -- so that is what is asserted.
  // Sampled on a frame where the eyeline is STILL LIVE (0..23). At f24 the
  // looker's event has ended, so its share reads 0 and "smaller than the look"
  // would be unsatisfiable -- my first version of this assertion was red on
  // correct code for exactly that reason.
  // The look and the answer share one window and one easing, so the comparison
  // has to be made on the SAME frame: comparing the answer at f13 against the
  // look at f20 compares two different points on that curve (measured: -3.25
  // vs 3.16, red on correct code).
  let previous: number | undefined;
  for (let frame = 0; frame <= 23; frame += 1) {
    const tilt = headTilt(addressed, frame, "right");
    const lookerShare = Math.abs(headTilt(addressed, frame, "left"));
    assert.ok(Math.abs(tilt) <= RECEIVER_REACTION_BUDGET_DEG + 0.01,
      `f${frame}: ${tilt} deg is past the receiver's own ${RECEIVER_REACTION_BUDGET_DEG} deg budget`);
    if (Math.abs(tilt) > 0.01) {
      assert.ok(Math.abs(tilt) < lookerShare,
        `f${frame}: the answer (${tilt}) is not smaller than the look (${lookerShare})`);
    } else {
      // f0: easeOut(0) is 0 for both, so there is nothing to compare yet.
      assert.equal(lookerShare, 0, `f${frame}: the answer has not started but the look has`);
    }
    if (previous !== undefined) {
      assert.ok(Math.abs(tilt - previous) <= 8.0, `f${frame}: ${Math.abs(tilt - previous)} deg in one frame is a snap`);
    }
    previous = tilt;
  }
});

import {compiledBeat} from '../../core/test/compiledBeat';

test("an authored beat that says \"answer\" is not mistaken for a reaction", () => {
  // bailan-system's own script contains `phase: "answer"` ("hand drops as eye
  // contact returns"). Marking the injected track with that same word made an
  // audit count 900/900 frames as reactions with a 0.00 deg effect. The marker
  // has to be one no author would write, and this guard pins it.
  const man = pair({looker: "left", target: "right"});
  // The phase lives in `event.value` in a compiled manifest (evaluate.ts
  // eventValue), so the fixture has to put it there too -- my first version
  // wrote it at the top level and the guard was red on correct code.
  man.tracks = [...man.tracks!, {kind: "bone" as const, subject: "right", events: [
    {frame: 0, durationFrames: 24, value: {phase: "answer", action: "hand drops as eye contact returns"}},
  ]}];
  const receiver = evaluatePerformance(man, 12).actors.find((a) => a.id === "right")!;
  const injected = receiver.tracks.filter((t) => t.kind === "gaze" &&
    t.events.some((e) => (e.value as Record<string, unknown> | undefined)?.receiverReaction === true));
  assert.equal(injected.length, 1, "the injected track must carry its own marker");
  const authored = receiver.tracks.filter((t) => t.kind === "bone" &&
    t.events.some((e) => (e.value as Record<string, unknown> | undefined)?.phase === "answer"));
  assert.equal(authored.length, 1, "the authored answer beat is still there, unmarked");
});

test("the compiled showcase-states beat shows the same rule on real authored input", async () => {
  const man = await compiledBeat('showcase-states');
  const before = headTilt(man, 0, "awei");
  const during = headTilt(man, 6, "awei");
  const after = headTilt(man, 8, "awei");
  assert.equal(before, 0, "awei is nobody's target before lin's eyeline starts");
  assert.notEqual(during, 0, "lin's eyeline names awei: he must answer");
  assert.equal(after, 0, "the answer ends with the eyeline; it is not a permanent pose");
});
