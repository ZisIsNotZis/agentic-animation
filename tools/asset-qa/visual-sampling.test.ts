import { test } from "node:test";
import assert from "node:assert/strict";
import { buildVisualSamplingManifest, assertVisualSamplingManifest } from "./visual-sampling";

const row = (overrides: Record<string, unknown> = {}) => ({
  episode: {id: "test"},
  scenes: [{id: "scene", script: [{alice: "{action.wave(alice)}"}]}],
  ...overrides,
});

const performance = (track: Record<string, unknown>, start = 1, end = 2) => ({
  video: {width: 1920, height: 1080, fps: 24},
  timebase: "frames",
  durationInFrames: 48,
  tracks: [{...track, subject: "alice", events: (track.events as Array<Record<string, unknown>>).map((event) => ({...event, frame: 24 + Number(event.at ?? 0) * 24, durationFrames: Number(event.duration ?? 0) * 24}))}],
  performanceTracks: [{subject: "alice", events: [{
    kind: "call", subject: "alice", start, end,
    call: {raw: "action.wave(alice)", path: "action.wave"},
    source: "inline", tracks: [track],
  }]}],
});

test("samples every visual call at deterministic start, peak, and recovery frames", () => {
  const manifest = buildVisualSamplingManifest({
    episode: row(),
    performance: performance({kind: "bone", events: [{at: 0, duration: 1, value: {action: "wave", parts: ["arm_u_r"]}}]}),
  });
  assert.equal(manifest.summary.inlineCalls, 1);
  assert.equal(manifest.summary.visualCalls, 1);
  assert.equal(manifest.summary.samples, 6);
  assert.deepEqual(manifest.calls[0]!.samples.map((sample) => sample.role), ["start", "peak", "recovery"]);
  assert.deepEqual(manifest.calls[0]!.samples.map((sample) => sample.frame), [24, 36, 47]);
  assert.equal(manifest.calls[0]!.channelSamples.length, 3);
  assert.ok(manifest.calls[0]!.channelSamples.some((sample) => sample.observedVisibleChannels.includes("body")));
  assert.doesNotThrow(() => assertVisualSamplingManifest(manifest));
});

test("fails when a visual call has no start/peak/recovery sampling", () => {
  const manifest = buildVisualSamplingManifest({
    episode: row(),
    performance: performance({kind: "bone", events: [{at: 0, duration: 1, value: {action: "wave", parts: ["arm_u_r"]}}]}),
  });
  manifest.calls[0]!.samples.pop();
  assert.throws(() => assertVisualSamplingManifest(manifest), /missing start\/peak\/recovery/);
});

test("samples a short prop-binding window at its own deterministic channel frames", () => {
  const manifest = buildVisualSamplingManifest({
    episode: row(),
    performance: performance({kind: "binding", events: [{at: 0.62, duration: 0.01, value: {operation: "release", object: "thermos", holder: "alice"}}]}),
  });
  assert.equal(manifest.calls[0]!.expectedVisibleChannels.includes("prop-binding"), true);
  assert.ok(manifest.calls[0]!.channelSamples.some((sample) => sample.channel === "prop-binding" && sample.frame === 39));
});

test("fails zero-duration visual tracks even when coverage has a track name", () => {
  const manifest = buildVisualSamplingManifest({
    episode: row(),
    performance: performance({kind: "bone", events: [{at: 0, duration: 0, value: {action: "wave", parts: ["arm_u_r"]}}]}, 1, 1),
  });
  assert.equal(manifest.calls[0]!.status, "unobservable");
  assert.match(manifest.calls[0]!.reason.join("; "), /zero duration|unobservable/);
  assert.throws(() => assertVisualSamplingManifest(manifest), /visual call has zero duration|unobservable/);
});

test("nonblocking motor samples follow the motion and stay on the right actor", () => {
  const p = performance({kind:"motor", events:[{at:0,duration:1,intent:"move"}]}, 1, 1);
  const sample = () => buildVisualSamplingManifest({episode:row(), performance:p}).calls[0]!;
  assert.equal(sample().status, "sampled");
  assert.deepEqual(sample().samples.map(s => s.frame), [24,36,47]);
  p.tracks[0]!.subject = "bob";
  assert.equal(sample().status, "unobservable");
});

test("cut sampling covers the held composition up to the next cut", () => {
  const events = [0,0.25].map(start => ({kind:"call",subject:"camera",start,end:start,
    call:{raw:"camera.cut()",path:"camera.cut"},tracks:[{kind:"camera",events:[{operation:"cut",duration:0}]}]}));
  const result = buildVisualSamplingManifest({
    episode:row({scenes:[{id:"scene",script:[{alice:"{camera.cut()}{camera.cut()}"}]}]}),
    performance:{video:{fps:24},durationInFrames:12,timebase:"frames",performanceTracks:[{events}],
      tracks:[{kind:"camera",subject:"camera",events:[0,6].map(frame=>({frame,durationFrames:1,operation:"cut"}))}]}
  });
  assert.deepEqual(result.calls.map(c=>c.samples.map(s=>s.frame)),[[0,3,5],[6,9,11]]);
});

test("recovery cannot show the next scene even when separately rounded frames overshoot", () => {
  const p = performance({kind:"motor", events:[{at:0,duration:1,intent:"push"}]});
  const result = buildVisualSamplingManifest({episode:row(),performance:{...p,sceneTrack:[{id:"scene",end:47/24}]}});
  assert.equal(result.calls[0]!.samples.at(-1)?.frame,46);
});

test("the CLI writes the unmatched call before failing the review", async () => {
  const {mkdtempSync,writeFileSync,readFileSync,rmSync} = await import("node:fs");
  const {spawnSync} = await import("node:child_process");
  const {tmpdir} = await import("node:os");
  const {join} = await import("node:path");
  const dir = mkdtempSync(join(tmpdir(),"missing-motion-"));
  try {
    writeFileSync(join(dir,"episode.yml"), JSON.stringify(row()));
    writeFileSync(join(dir,"performance.json"), JSON.stringify({video:{fps:24},timebase:"frames",durationInFrames:48,tracks:[]}));
    const result = spawnSync(process.execPath,["--import","tsx","tools/asset-qa/visual-sampling.ts",dir]);
    const report = JSON.parse(readFileSync(join(dir,"build/asset-qa/visual-sampling.json"),"utf8"));
    assert.equal(report.calls[0].status,"unmatched");
    assert.equal(result.status,1);
  } finally {
    rmSync(dir,{recursive:true});
  }
});

test("contact windows use scene-local motor frames and keep transfers together", () => {
  const scene = {id:"b",start:1.02,end:1.25,motor:{
    actors:{a:[{holds:"cup"},{holds:"cup"},{},{},{},{}],b:[{},{},{holds:"cup"},{holds:"cup"},{},{}]},
    events:[{kind:"projectile.struck",prop:"ball",at:0.02},{kind:"projectile.struck",prop:"ball",at:0.25}]
  }};
  const manifest = buildVisualSamplingManifest({episode:{scenes:[]},performance:{
    video:{fps:24},timebase:"frames",durationInFrames:40,sceneTrack:[scene]
  }});
  assert.deepEqual(manifest.contactWindows,[
    {scene:"b",kind:"strike",prop:"ball",frame:24,frames:[24,25,26]},
    {scene:"b",kind:"handover",prop:"cup",from:"a",to:"b",frame:26,frames:[24,25,26,27,28]},
    {scene:"b",kind:"release",prop:"cup",from:"b",frame:28,frames:[26,27,28,29]},
  ]);
});
