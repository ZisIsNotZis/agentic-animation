import { test } from "node:test";
import assert from "node:assert/strict";
import { auditCallCoverage, enumerateInlineCalls } from "./call-coverage";

const episode = (text: string) => ({
  episode: {id: "test"},
  scenes: [{id: "scene", script: [{alice: text}]}],
});

const callEvent = (raw: string, tracks: unknown[]) => ({
  kind: "call", subject: "alice", start: 1, end: 2,
  call: {raw, path: raw.slice(0, raw.indexOf("(")), subject: "alice"}, source: "inline", tracks,
});

test("enumerates every call in concurrent groups in source order", () => {
  const calls = enumerateInlineCalls(episode("before {emotion.happy(alice), camera.wide(), sound.hit()} after"));
  assert.deepEqual(calls.map((call) => call.raw), ["emotion.happy(alice)", "camera.wide()", "sound.hit()"]);
  assert.equal(calls[0]!.sourceStart, calls[1]!.sourceStart);
});

test("requires renderer-effective payloads, not merely track names", () => {
  const result = auditCallCoverage({
    episode: episode("{action.wave(alice)}{emotion.happy(alice)}{camera.wide()}{sound.hit()}"),
    performance: {sceneTrack: [{id: "scene", performanceTracks: [{subject: "alice", events: [
      callEvent("action.wave(alice)", [{kind: "bone", events: [{parts: ["arm_u_r"]}]}]),
      callEvent("emotion.happy(alice)", [{kind: "expression", events: [{value: {emotion: "happy"}}]}]),
    ]}, {subject: "camera", events: [{kind: "call", subject: "camera", start: 1, end: 2, call: {raw: "camera.wide()", path: "camera.wide"}, tracks: [{kind: "camera", events: [{value: {zoom: 0.7}}]}]}]}, {subject: "sound", events: [{kind: "call", subject: "sound", start: 1, end: 2, call: {raw: "sound.hit()", path: "sound.hit"}, tracks: [{kind: "sfx", events: [{value: {cue: "hit", kind: "sound"}}]}]}]}]}]},
  });
  assert.deepEqual(result.summary.uncoveredClasses, ["camera"]);
  assert.equal(result.summary.uncovered, 1);
  assert.equal(result.calls[2]!.reason[0], "camera track has no cut, follow or camera key");
  assert.equal(result.calls[3]!.status, "covered");
});

test("flags gaze-only calls that are not projected into renderer face state", () => {
  const result = auditCallCoverage({
    episode: episode("{gaze.at(alice, bob)}"),
    performance: {sceneTrack: [{id: "scene", performanceTracks: [{subject: "alice", events: [callEvent("gaze.at(alice, bob)", [{kind: "gaze", events: [{target: "bob"}]}])]}]}]},
  });
  assert.equal(result.calls[0]!.status, "uncovered");
  assert.match(result.calls[0]!.reason[0]!, /not projected/);
});

test("classifies mixed procedure effects and supports a top-level compiled track list", () => {
  const result = auditCallCoverage({
    episode: episode("{emotion.laughing(alice)}{voice.interrupt(alice, bob)}"),
    performance: {performanceTracks: [{subject: "alice", events: [
      callEvent("emotion.laughing(alice)", [{kind: "expression", events: [{value: {emotion: "laughing"}}]}, {kind: "sfx", events: [{value: {cue: "laugh", kind: "sound"}}]}]),
      callEvent("voice.interrupt(alice, bob)", [{kind: "bone", events: [{parts: ["head"]}]}]),
    ]}]},
  });
  assert.deepEqual(result.summary.uncoveredClasses, []);
  assert.deepEqual(result.calls.map((call) => call.classes), [["sfx", "visual"], ["speech", "visual"]]);
});

test("recognizes compiled music tracks as audible coverage", () => {
  const result = auditCallCoverage({
    episode: episode("{music.ending()}"),
    performance: {performanceTracks: [{subject: "music", events: [
      {...callEvent("music.ending()", [{kind: "music", events: [{value: {cue: "ending-cadence", kind: "music"}}]}]), subject: "music"},
    ]}]},
  });
  assert.equal(result.calls[0]!.status, "covered");
  assert.deepEqual(result.calls[0]!.audibleCues, [{kind: "music", cue: "ending-cadence"}]);
});

test("current spread options, quoted interruptions and repeated cuts retain exact occurrences",()=>{
  const calls=enumerateInlineCalls(episode('{{...camera.cut(alice, {zoom: 2}), durationSec: 4/24}, action.nod(alice)}{alice.say("a, {b}")}{camera.cut()}'));
  assert.deepEqual(calls.map(c=>c.parsed.subject),["camera","alice","alice","camera"]);
  assert.equal(calls[2]!.parsed.args[0]!.value,"a, {b}");
  const result=auditCallCoverage({episode:episode("{camera.cut(alice)}{camera.cut()}"),
    performance:{performanceTracks:[{events:[{...callEvent("camera.cut()",[{kind:"camera",events:[{operation:"cut"}]}]),subject:"camera"}]}]}});
  assert.deepEqual(result.calls.map(c=>c.status),["uncovered","covered"]);
});
