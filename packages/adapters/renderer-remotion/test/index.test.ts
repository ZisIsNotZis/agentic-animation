import assert from "node:assert/strict";
import { join, resolve } from "node:path";
function repoRoot(): string {
  return resolve(import.meta.dirname ?? ".", "..", "..", "..", "..");
}

import { test } from "node:test";
import { muxArguments, performanceAudioInputs, performanceFramePlan, performanceSubtitles } from "../src/index";

test("performance frame plan limits duration and counts the inclusive rendered range", () => {
  assert.deepEqual(performanceFramePlan({durationInFrames: 100, fps: 24}, 1), {
    frameRange: [0, 23],
    frames: 24,
    durationSec: 1,
  });
  assert.deepEqual(performanceFramePlan({durationInFrames: 10, fps: 24}, 1), {
    frameRange: [0, 9],
    frames: 10,
    durationSec: 10 / 24,
  });
});

test("performance subtitles preserve preparation text and align it to compiled speech starts", () => {
  const result = performanceSubtitles({
    video: {width: 320, height: 180, fps: 10},
    duration: 4,
    performanceTracks: [
      {subject: "alice", kind: "actor", events: [{kind: "speech", subject: "alice", start: 1, end: 2, text: "hello"}]},
    ],
    audio: {
      takes: [{
        actor: "alice",
        text: "hello",
        captions: [{startSec: 0, endSec: 1, text: "hello"}],
      }],
    },
  } as any);
  assert.equal(result, "1\n00:00:01,000 --> 00:00:02,000\nhello\n");
});

test("performance subtitles keep an already absolute preparation start absolute", () => {
  const result = performanceSubtitles({
    video: {width: 320, height: 180, fps: 10},
    performanceTracks: [{subject: "alice", kind: "actor", events: [{kind: "speech", subject: "alice", start: 1, end: 2, text: "hello"}]}],
    audio: {takes: [{actor: "alice", text: "hello", timing: {startSec: 2}, captions: [{startSec: 2, endSec: 3, text: "hello"}]}]},
  } as any);
  assert.equal(result, "1\n00:00:02,000 --> 00:00:03,000\nhello\n");
});

test("extracts recipe audio at absolute event time and resolves manifest-embedded cues", () => {
  const cueFile = join(repoRoot(), "library", "music", "cues", "ending-cadence.wav");
  const inputs = performanceAudioInputs({
    video: {width: 320, height: 180, fps: 10},
    timebase: "seconds",
    audio: {cues: {"ending-cadence": {kind: "music", path: cueFile}}},
    performanceTracks: [{subject: "music", events: [{kind: "call", start: 4, end: 7, tracks: [
      {kind: "music", events: [{at: 1.25, duration: 2.8, value: {cue: "ending-cadence", kind: "music", gain: 0.72}}]},
    ]}]}],
  } as any, "/tmp/performance.json");
  assert.equal(inputs.length, 1);
  assert.equal(inputs[0]!.startSec, 5.25);
  assert.equal(inputs[0]!.gain, 0.72);
  assert.equal(inputs[0]!.path, cueFile);
});

test("fails closed when a manifest has no embedded cue block", () => {
  assert.throws(() => performanceAudioInputs({
    video: {width: 320, height: 180, fps: 10},
    performanceTracks: [{subject: "sfx", events: [{kind: "call", start: 1, end: 2, tracks: [
      {kind: "sfx", events: [{at: 0, value: {cue: "x", kind: "sfx"}}]},
    ]}]}],
  } as any, "/tmp/performance.json"), /manifest\.audio\.cues is missing/);
});

test("mux arguments include voice and recipe cues with delayed, gained mixing", async () => {
  const args = await muxArguments("silent.mp4", [
    {path: "voice.wav", startSec: 0, kind: "speech"},
    {path: "hit.wav", startSec: 5.25, durationSec: 0.3, gain: 0.72, kind: "sfx", cue: "hit"},
  ], undefined, "out.mp4", 8, undefined);
  assert.deepEqual(args.filter((value) => value === "-i").length, 3);
  const filter = args[args.indexOf("-filter_complex") + 1]!;
  assert.match(filter, /\[2:a\]atrim=duration=0\.3,volume=0\.72,adelay=5250:all=1\[a1\]/);
  assert.match(filter, /amix=inputs=2:duration=longest:normalize=0/);
  assert.deepEqual(args.slice(-5), ["-movflags", "+faststart", "-t", "8", "out.mp4"]);
});

test("fails closed when a recipe cue is absent from the embedded cue block", () => {
  assert.throws(() => performanceAudioInputs({
    video: {width: 320, height: 180, fps: 10},
    audio: {cues: {}},
    performanceTracks: [{subject: "sfx", events: [{kind: "call", start: 1, end: 2, tracks: [
      {kind: "sfx", events: [{at: 0, value: {cue: "not-in-catalog", kind: "sfx"}}]},
    ]}]}],
  } as any, "/tmp/performance.json"), /missing audio cue/);
});

// The deliverable must carry exactly one visible subtitle: the layer drawn into
// the canvas. A soft track is opt-in only, because whether a player hides its own
// track is not something the file can promise.
test("mux omits the subtitle track unless soft subs are explicitly requested", async () => {
  const audio = [{path: "voice.wav", startSec: 0, kind: "speech" as const}];
  const byDefault = await muxArguments("silent.mp4", audio, "captions.srt", "out.mp4", 8, undefined);
  assert.equal(byDefault.includes("mov_text"), false);
  assert.equal(byDefault.filter((value) => value === "-c:s").length, 0);
  // The SRT is not even an input, so it cannot be mapped by accident.
  assert.equal(byDefault.filter((value) => value === "-i").length, 2);

  const opted = await muxArguments("silent.mp4", audio, "captions.srt", "out.mp4", 8, undefined, true);
  assert.equal(opted[opted.indexOf("-c:s") + 1], "mov_text");
  assert.equal(opted.filter((value) => value === "-i").length, 3);
});

test("delivery defaults follow the selected encoder and preserve explicit quality", async () => {
  const defaults: Record<string, string> = {libsvtav1:"33",libx265:"28",libx264:"20"};
  for (const codec of ["h264","h265","av1","auto"] as const) {
    for (const crf of [undefined,0,23]) {
      const args=await muxArguments("silent.mp4",[],undefined,"out.mp4",1,
        {codec,...(crf===undefined ? {} : {crf})});
      const encoder=args[args.indexOf("-c:v")+1]!;
      assert.equal(args[args.indexOf("-crf")+1],crf===undefined ? defaults[encoder] : String(crf),encoder);
      assert.equal(args[args.indexOf("-preset")+1],encoder==="libsvtav1" ? "8" : "medium");
    }
  }
});

test("the numeric AV1 speed setting cannot leak into a fallback x264 or x265 preset", async () => {
  for (const codec of ["h264","h265"] as const) {
    const args=await muxArguments("silent.mp4",[],undefined,"out.mp4",1,{codec,preset:8});
    if (args.includes("libsvtav1")) continue;
    assert.equal(args[args.indexOf("-preset")+1],"medium");
    const explicit=await muxArguments("silent.mp4",[],undefined,"out.mp4",1,{codec,preset:"fast"});
    assert.equal(explicit[explicit.indexOf("-preset")+1],"fast");
  }
});

test("motion and QA frames use lossless raster capture before video compression", async () => {
  const {renderDeviceOptions}=await import("../src/renderDevice");
  assert.equal(renderDeviceOptions("cpu").imageFormat,"png");
});

test("MP4 audio and optional captions follow the episode language", async () => {
  for (const [language, tag] of [["zh-CN","zho"],["zh","zho"],["EN-us","eng"],["hi-IN","hin"],["unknown","und"],[undefined,"und"]] as const) {
    const args = await muxArguments("silent.mp4", [{path:"mix.wav",startSec:0}], "subs.srt",
      "out.mp4", 1, {codec:"h264"}, true, language);
    for (const stream of ["a","s"]) {
      const index = args.indexOf(`-metadata:s:${stream}:0`);
      assert.ok(index >= 0);
      assert.equal(args[index+1], "language="+tag);
    }
  }
  const silent = await muxArguments("silent.mp4", [], "subs.srt", "out.mp4", 1, {codec:"h264"}, false, "zh-CN");
  assert.ok(!silent.some(arg=>arg.startsWith("-metadata:s:")));
});

import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { cachedChromium } from "../src/browser";

test("Chromium discovery skips incomplete builds and orders revisions numerically", () => {
  const root = mkdtempSync(join(tmpdir(), "anim-browser-"));
  try {
    assert.equal(cachedChromium(join(root, "absent")), undefined);
    for (const rev of ["99", "100", "101", "999-tmp"]) {
      const dir = join(root, "chromium-" + rev, "chrome-linux64");
      mkdirSync(dir, {recursive:true});
      if (rev !== "101") writeFileSync(join(dir, "chrome"), "", {mode:0o755});
    }
    assert.equal(cachedChromium(root), join(root,"chromium-100/chrome-linux64/chrome"));
  } finally {
    rmSync(root, {recursive:true, force:true});
  }
});
