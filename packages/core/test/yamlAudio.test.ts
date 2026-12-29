import {test} from "node:test";
import assert from "node:assert/strict";
import {buildYamlAudioPreparation, cleanSpokenText, createYamlAudioCacheKey, segmentYamlAudio, TtsMeasurementSchema, type YamlAudioSource} from "../src/audio";

const source: YamlAudioSource = {
  episodeId: "demo", actors: {awei: {voice: "voice/zh/aw"}, xiaohong: {voice: "voice/zh/xh"}},
  scenes: [{id: "opening", script: [{actor: "awei", text: "先说 {voice.speed(1.5), awei.say(\"打断\")}重点。然后继续。"}]}],
};

test("cleanSpokenText removes concurrent call groups and preserves spoken text", () => {
  const cleaned = cleanSpokenText(source.scenes[0]!.script[0]!.text);
  assert.equal(cleaned.text, "先说 重点。然后继续。");
  assert.equal(cleaned.removed[0]!.raw, "{voice.speed(1.5), awei.say(\"打断\")}");
});

test("cleanSpokenText strips nested object-literal calls with the depth-aware scan", () => {
  const cleaned = cleanSpokenText("{music.xuehua({durationSec: 14}), ...particle.snow({count: 120})}雪花飘飘，北风萧萧。");
  assert.equal(cleaned.text, "雪花飘飘，北风萧萧。");
  assert.equal(cleaned.removed.length, 1);
  assert.equal(cleaned.removed[0]!.kind, "call");
});

test("segments at brace boundaries, applies voice state forward, and preserves interruption", () => {
  const chunks = segmentYamlAudio(source);
  assert.deepEqual(chunks.map(({id, text, speed}) => ({id, text, speed})), [
    {id: "opening.0.0", text: "先说 ", speed: 1},
    {id: "opening.0.interrupt", text: "打断", speed: 1.5},
    {id: "opening.0.1", text: "重点。然后继续。", speed: 1.5},
  ]);
  assert.equal(chunks[1]!.interruptOf, "opening.0");
});

test("preparation uses measured chunk timings and exact subtitle/lip text", () => {
  const prepared = buildYamlAudioPreparation(source, {profile: "storyteller", compilerVersion: "v", measurements: {
    "opening.0.0": {durationSec: 0.5}, "opening.0.interrupt": {durationSec: 0.2}, "opening.0.1": {durationSec: 1.1},
  }});
  assert.deepEqual(prepared.takes.map((take) => take.text), ["先说 ", "打断", "重点。然后继续。"]);
  assert.deepEqual(prepared.takes.map((take) => take.captions.length), [1, 1, 1]);
  assert.deepEqual(prepared.takes.map((take) => take.lipSync.text), prepared.takes.map((take) => take.text));
});
test("ellipsis-only chunks become configured silence without captions", () => {
  const prepared = buildYamlAudioPreparation({episodeId: "demo", actors: source.actors, scenes: [{id: "s", script: [{actor: "awei", text: "……"}]}]}, {profile: "p", compilerVersion: "v", standardBeatSec: 0.4});
  assert.equal(prepared.takes[0]!.durationSec, 0.8);
  assert.equal(prepared.takes[0]!.silence, true);
  assert.deepEqual(prepared.takes[0]!.captions, []);
});

test("a take carries the engine's reported voice beside the requested voice asset", () => {
  const prepared = buildYamlAudioPreparation(source, {profile: "p", compilerVersion: "v", measurements: {
    "opening.0.0": {durationSec: 0.5, voice: "Microsoft Huihui Desktop"}, "opening.0.interrupt": {durationSec: 0.2}, "opening.0.1": {durationSec: 1.1},
  }});
  assert.equal(prepared.takes[0]!.voiceAsset, "voice/zh/aw");
  assert.equal(prepared.takes[0]!.voice, "Microsoft Huihui Desktop");
  // No report means no claim: the field is absent, never an empty string.
  assert.equal("voice" in prepared.takes[1]!, false);
});

test("an empty reported voice cannot be stored as an attribution", () => {
  assert.equal(TtsMeasurementSchema.safeParse({durationSec: 1, voice: ""}).success, false);
  assert.equal(TtsMeasurementSchema.safeParse({durationSec: 1, voice: "Microsoft Zira Desktop"}).success, true);
});

test("cache identity includes voice speed", () => {
  const base = {text: "说话。", voiceAsset: "voice/zh/a", profile: "p", compilerVersion: "v"};
  assert.notEqual(createYamlAudioCacheKey({...base, speed: 1}), createYamlAudioCacheKey({...base, speed: 2}));
});

test("quoted speech, nested commas and ordered speed changes preserve takes",()=>{
  const input={...source,voiceSpeed:1.2,scenes:[{id:"cue",script:[
    {actor:"awei",text:String.raw`{action.mark(awei, ledger, {count: 7, stamp: true}), awei.say("改成, \"每秒\"。"), voice.speed(1.5), awei.say("voice.speed(3)")}`},
    {actor:"awei",text:"下句。"},
  ]},{id:"reset",script:[{actor:"awei",text:"新场。"}]}]};
  const prepared=buildYamlAudioPreparation(input,{profile:"p",compilerVersion:"v",durations:{"cue.0.interrupt":1,"cue.0.interrupt.1":.4,"cue.1.0":.8,"reset.0.0":1}});
  assert.deepEqual(prepared.takes.map(t=>[t.id,t.text,t.speed]),[
    ["cue.0.interrupt",'改成, "每秒"。',1.2],["cue.0.interrupt.1","voice.speed(3)",1.5],
    ["cue.1.0","下句。",1.5],["reset.0.0","新场。",1.2],
  ]);
});

test("successive say groups use their own measured timings",async t=>{
  const {compileEpisode}=await import("../src/compiler/index");
  const {mkdtempSync,writeFileSync,rmSync}=await import("node:fs");
  const {tmpdir}=await import("node:os");
  const {join}=await import("node:path");
  const root=mkdtempSync(join(tmpdir(),"say-"));
  t.after(()=>rmSync(root,{recursive:true,force:true}));
  const path=join(root,"episode.yml");
  writeFileSync(path,`episode: {id: study, title: Study, language: zh-CN}
actors: {lin: {use: figure/x/lin, voice: voice/x/lin}}
locations: {stage: {use: set/x/stage}}
objects: {}
scenes:
  - id: cue
    location: stage
    actors: {lin: {facing: audience}}
    objects: {}
    script:
      - lin: '{lin.say("等, 等。")}{voice.speed(1.5), lin.say("走！")}'
      - lin: '慢点。'
`);
  const calls:unknown[]=[];
  const film=await compileEpisode(path,{registry:()=>({}),plugins:[{category:"action",manifest:{},namespace:{}}],voiceSpeed:1.2,speechTiming:r=>{
    calls.push([r.lineId,r.text,r.speed]);
    return {durationSec:r.lineId.endsWith(".1") ? .3 : .8};
  }});
  const timings=film.performanceTracks.flatMap(t=>t.events)
    .filter(e=>e.kind==="speech").map(e=>[e.start,e.end]);
  assert.deepEqual(timings,[[0,.8],[.8,1.1],[1.1,1.9]]);
  assert.deepEqual(calls,[["cue.0.interrupt","等, 等。",1.2],["cue.0.interrupt.1","走！",1.5],["cue.1.0","慢点。",1.5]]);
});
