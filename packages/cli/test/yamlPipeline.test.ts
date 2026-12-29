import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { YamlAudioPreparationSchema, type CompiledEpisode } from "@anim/core";
import { checkYamlEpisode, makeYamlEpisode, renderYamlEpisode, resolveYamlEpisode } from "../src/commands/yamlPipeline";

function fixture(slug = "demo"): { root: string; episode: string; ctx: any } {
  const root = mkdtempSync(join(tmpdir(), "anim-yaml-pipeline-"));
  const dir = join(root, "episodes", slug);
  mkdirSync(join(root, "library"), { recursive: true });
  const episode = join(dir, "episode.yml");
  mkdirSync(dir, { recursive: true });
  writeFileSync(episode, `
episode: {id: demo, title: Demo, language: en}
actors: {alice: {use: figure/demo/alice, voice: voice/demo/alice}}
locations: {room: {use: set/demo/room}}
objects: {desk: {use: prop/demo/desk}}
scenes:
  - id: hello
    location: room
    actors: {alice: {facing: audience}}
    objects: {desk: center}
    script:
      - alice: "hello"
`);
  return {
    root,
    episode,
    ctx: {
      rootDir: root,
      config: {
        paths: { library: "library" },
        video: { width: 1920, height: 1080, fps: 24, crf: 20 },
        render: { concurrency: 4, offthreadVideoCacheSizeInBytes: 2 * 1024 * 1024 * 1024 },
        adapters: { renderer: "fake" },
        tts: { speed: 1.2 },
      },
      registry: { find: () => undefined },
      log: { stage: () => ({ info() {}, warn() {} }) },
    },
  };
}

function compiled(): CompiledEpisode {
  return {
    episode: { id: "demo", title: "Demo", language: "en" },
    assets: { actors: {}, sets: {}, objects: {}, dressing: {}, layouts: {} },
    sceneTrack: [],
    performanceTracks: [],
    bindingConstraints: [],
    totalDuration: 1.25,
  };
}

function preparation() {
  return YamlAudioPreparationSchema.parse({
    episodeId: "demo",
    profile: "test",
    compilerVersion: "test",
    takes: [],
  });
}

test("canonical commands resolve an explicit episode.yml and inject compiler seams", async () => {
  const f = fixture();
  const calls: string[] = [];
  const deps = {
    loadAssetRegistry: async (path: string) => {
      calls.push(`registry:${path}`);
      return { resolveAsset: (id: string) => ({ id }), resolveProcedure: (id: string) => ({ id }) } as any;
    },
    compileEpisode: async (path: string) => {
      calls.push(`compile:${path}`);
      return compiled();
    },
    prepareAudio: async () => preparation(),
    now: () => "2026-01-01T00:00:00.000Z",
  };

  const checked = await checkYamlEpisode(f.ctx, f.episode, deps);
  assert.equal(checked.episodeId, "demo");
  const made = await makeYamlEpisode(f.ctx, f.episode, { provider: "fake" }, deps);
  assert.equal(made.manifestPath, join(f.root, "episodes", "demo", "performance.json"));
  assert.deepEqual(calls, [
    `registry:${join(f.root, "library")}`,
    `compile:${f.episode}`,
    `registry:${join(f.root, "library")}`,
    `compile:${f.episode}`,
  ]);
  const manifest = JSON.parse(readFileSync(made.manifestPath, "utf8"));
  assert.equal(manifest.generatedBy.stage, "yaml-make");
  assert.equal(manifest.timebase, "seconds");
});

test("check and make catch unresolved recipe audio before rendering", async t => {
  const {rmSync}=await import("node:fs");
  const f=fixture();
  t.after(()=>rmSync(f.root,{recursive:true,force:true}));
  const assets:Record<string,{dir:string;file:string;kind:"sfx"|"music"}>={};
  const recipe=compiled();
  recipe.performanceTracks=[{kind:"world",subject:"sound",events:[{
    kind:"call",subject:"sound",start:0,end:1,source:"inline",call:{} as any,
    tracks:[{kind:"sfx",events:[{cue:"till"},{value:{cue:"theme",kind:"music"}}]}],
  }]}];
  const deps={
    loadAssetRegistry:async()=>({} as any),loadAudioCues:async()=>assets,
    compileEpisode:async()=>recipe,prepareAudio:async()=>preparation(),
  };
  const check=()=>checkYamlEpisode(f.ctx,f.episode,deps);
  const make=()=>makeYamlEpisode(f.ctx,f.episode,{},deps);
  for(const run of [check,make]) await assert.rejects(run(),/missing audio cue "till"/);
  assets.till={dir:f.root,file:"missing.wav",kind:"sfx"};
  for(const run of [check,make]) await assert.rejects(run(),/till.*missing.wav/);
  assets.till.file="library";
  await assert.rejects(check(),/till.*library/);
  assets.till.file="episodes/demo/episode.yml"; // preflight checks file presence, not decoding
  assets.theme={...assets.till};
  for(const run of [check,make]) await assert.rejects(run(),/theme.*sfx.*music/);
  assets.theme.kind="music";
  await check();
  await make();
});

test("render-yaml forwards render controls to an injected renderer without rendering in tests", async () => {
  const f = fixture();
  let request: any;
  const result = await renderYamlEpisode(f.ctx, f.episode, {
    threads: 3,
    duration: 2.5,
    scale: 2 / 3,
    fps: 30,
    crf: 18,
    force: true,
  }, {
    loadAssetRegistry: async () => ({ resolveAsset: (id: string) => ({ id }), resolveProcedure: (id: string) => ({ id }) } as any),
    compileEpisode: async () => compiled(),
    prepareAudio: async () => preparation(),
    renderManifest: async (_ctx, next) => {
      request = next;
      return { outPath: next.outPath, frames: 75, durationSec: 2.5 };
    },
  });
  assert.equal(result.rendered, true);
  assert.deepEqual(request, {
    manifestPath: join(f.root, "episodes", "demo", "performance.json"),
    outPath: join(f.root, "episodes", "demo", "dist", "demo.mp4"),
    fps: 30,
    crf: 18,
    threads: 3,
    duration: 2.5,
    scale: 2 / 3,
    force: true,
  });
});

test("non-canonical filenames are rejected before generated artifacts are touched", async () => {
  const f = fixture();
  const other = join(f.root, "episodes", "demo", "story.yml");
  writeFileSync(other, readFileSync(f.episode));
  await assert.rejects(resolveYamlEpisode(f.ctx, other), /canonical input must be named episode\.yml/);
});

// The undefined-field regression above must not drop an explicitly supplied configuration.
test("render-yaml preserves explicit encoder configuration at the adapter seam", async () => {
  const f = fixture();
  const encode = {codec: "h264", crf: 22, preset: "fast", audioBitrate: "128k"};
  f.ctx.config.render.encode = encode;
  let request: any;
  await renderYamlEpisode(f.ctx, f.episode, {}, {
    loadAssetRegistry: async () => ({ resolveAsset: (id: string) => ({ id }), resolveProcedure: (id: string) => ({ id }) } as any),
    compileEpisode: async () => compiled(),
    prepareAudio: async () => preparation(),
    renderManifest: async (_ctx, next) => {
      request = next;
      return {outPath: next.outPath, frames: 30, durationSec: 1.25};
    },
  });
  assert.strictEqual(request.encode, encode);
});

test("make refuses an explicit provider that contradicts an episode's pinned TTS provider", async () => {
  const f = fixture("comedy-checkin");
  const seen: Array<string | undefined> = [];
  const deps = {
    loadAssetRegistry: async () => ({ resolveAsset: (id: string) => ({ id }), resolveProcedure: (id: string) => ({ id }) } as any),
    compileEpisode: async () => compiled(),
    prepareAudio: async (_ctx: any, _path: string, provider?: string) => {
      seen.push(provider);
      return preparation();
    },
    now: () => "2026-01-01T00:00:00.000Z",
  };

  // The configured adapters.tts is irrelevant to a pinned episode.
  f.ctx.config.adapters.tts = "edge";
  await makeYamlEpisode(f.ctx, f.episode, {}, deps);
  assert.deepEqual(seen, ["sapi"]);

  // An agreeing --provider is accepted; a contradictory one is refused, not honoured.
  await makeYamlEpisode(f.ctx, f.episode, { provider: "sapi" }, deps);
  assert.deepEqual(seen, ["sapi", "sapi"]);
  await assert.rejects(
    makeYamlEpisode(f.ctx, f.episode, { provider: "edge" }, deps),
    /pins TTS provider "sapi"/,
  );
  assert.deepEqual(seen, ["sapi", "sapi"]);
});

test("both pinned deliveries resolve to sapi while a third episode keeps the configured provider", async () => {
  const seen: Record<string, Array<string | undefined>> = {};
  const run = async (slug: string) => {
    const f = fixture(slug);
    f.ctx.config.adapters.tts = "edge";
    seen[slug] = [];
    await makeYamlEpisode(f.ctx, f.episode, {}, {
      loadAssetRegistry: async () => ({ resolveAsset: (id: string) => ({ id }), resolveProcedure: (id: string) => ({ id }) } as any),
      compileEpisode: async () => compiled(),
      prepareAudio: async (_ctx: any, _path: string, provider?: string) => {
        seen[slug].push(provider);
        return preparation();
      },
      now: () => "2026-01-01T00:00:00.000Z",
    });
    return f;
  };

  await run("comedy-checkin");
  const props = await run("showcase-props");
  await run("showcase-voice");

  assert.deepEqual(seen["comedy-checkin"], ["sapi"]);
  assert.deepEqual(seen["showcase-props"], ["sapi"]);
  assert.deepEqual(seen["showcase-voice"], [undefined]);

  // showcase-props fails silently under edge (edge cache variants exist), so the
  // contradiction must be refused as loudly as comedy-checkin's.
  await assert.rejects(
    makeYamlEpisode(props.ctx, props.episode, { provider: "edge" }, {
      loadAssetRegistry: async () => ({ resolveAsset: (id: string) => ({ id }), resolveProcedure: (id: string) => ({ id }) } as any),
      compileEpisode: async () => compiled(),
      prepareAudio: async () => preparation(),
      now: () => "2026-01-01T00:00:00.000Z",
    }),
    /episode "showcase-props" pins TTS provider "sapi"/,
  );
});

test("the two 2shot deliveries are pinned too, because audio/ holds no edge variant", async () => {
  const seen: Record<string, Array<string | undefined>> = {};
  const run = async (slug: string) => {
    const f = fixture(slug);
    f.ctx.config.adapters.tts = "edge";
    seen[slug] = [];
    await makeYamlEpisode(f.ctx, f.episode, {}, {
      loadAssetRegistry: async () => ({ resolveAsset: (id: string) => ({ id }), resolveProcedure: (id: string) => ({ id }) } as any),
      compileEpisode: async () => compiled(),
      prepareAudio: async (_ctx: any, _path: string, provider?: string) => {
        seen[slug].push(provider);
        return preparation();
      },
      now: () => "2026-01-01T00:00:00.000Z",
    });
    return f;
  };

  await run("comedy-checkin-2shot");
  const b = await run("comedy-checkin-2shot-b");

  assert.deepEqual(seen["comedy-checkin-2shot"], ["sapi"]);
  assert.deepEqual(seen["comedy-checkin-2shot-b"], ["sapi"]);
  // The failure this pin prevents is a hard abort (no edge variant exists), so the
  // contradiction has to be refused before audio preparation runs.
  await assert.rejects(
    makeYamlEpisode(b.ctx, b.episode, { provider: "edge" }, {
      loadAssetRegistry: async () => ({ resolveAsset: (id: string) => ({ id }), resolveProcedure: (id: string) => ({ id }) } as any),
      compileEpisode: async () => compiled(),
      prepareAudio: async () => preparation(),
      now: () => "2026-01-01T00:00:00.000Z",
    }),
    /episode "comedy-checkin-2shot-b" pins TTS provider "sapi"/,
  );
});

test("unpinned episodes still follow the configured TTS provider", async () => {
  const f = fixture();
  const seen: Array<string | undefined> = [];
  f.ctx.config.adapters.tts = "edge";
  await makeYamlEpisode(f.ctx, f.episode, {}, {
    loadAssetRegistry: async () => ({ resolveAsset: (id: string) => ({ id }), resolveProcedure: (id: string) => ({ id }) } as any),
    compileEpisode: async () => compiled(),
    prepareAudio: async (_ctx: any, _path: string, provider?: string) => {
      seen.push(provider);
      return preparation();
    },
    now: () => "2026-01-01T00:00:00.000Z",
  });
  assert.deepEqual(seen, [undefined]);
});

test("silence and missing visemes never steal the following speech event", async () => {
  const {buildYamlAudioPreparation} = await import("@anim/core");
  const f = fixture();
  const audio = buildYamlAudioPreparation({
    episodeId: "demo", actors: {alice: {voice: "voice/demo/alice"}},
    scenes: [{id: "hello", script: ["wait", "…", "now"].map(text => ({actor: "alice", text}))}],
  }, {profile: "test", compilerVersion: "test", measurements: {
    "hello.0.0": {durationSec: 0.4}, "hello.2.0": {durationSec: 0.3},
  }});
  Object.assign(audio.takes[2]!, {mouth: [{start: 0, end: 0.1, viseme: "B"}]});
  const events = ["wait", "now"].map((text, i) => ({
    kind: "speech", subject: "alice", text, start: i * 0.95, end: i ? 1.25 : 0.4, speed: 1,
  }));
  const tracks = [{subject: "alice", events}];
  const result = await makeYamlEpisode(f.ctx, f.episode, {}, {
    loadAssetRegistry: async () => ({} as any),
    prepareAudio: async () => audio,
    compileEpisode: async () => ({...compiled(), performanceTracks: tracks,
      sceneTrack: [{id: "hello", performanceTracks: structuredClone(tracks)}]} as unknown as CompiledEpisode),
  });
  const manifest = JSON.parse(readFileSync(result.manifestPath, "utf8"));
  assert.equal(result.spokenTakes,2);
  const last = manifest.audio.takes[2];
  assert.equal(last.timing.startSec, 0.95);
  assert.equal(last.captions[0].startSec, 0.95);
  assert.equal(last.lipSync.startSec, 0.95);
  const speech = manifest.performanceTracks[0].events;
  assert.equal(speech[0].mouth, undefined);
  assert.equal(speech[1].mouth[0].start, 0.95);
});

test("check counts no spoken takes for a silent episode", async () => {
  const f = fixture();
  writeFileSync(f.episode,readFileSync(f.episode,"utf8").replace('"hello"','"……"'));
  const checked=await checkYamlEpisode(f.ctx,f.episode,{
    loadAssetRegistry:async()=>({} as any),
    compileEpisode:async()=>compiled(),
  });
  assert.equal(checked.spokenTakes,0);
});

test("dir recordings override stale prepared takes and incomplete sets fail before writing", async t => {
  const {execFileSync}=await import("node:child_process");
  const {rmSync}=await import("node:fs");
  const {yamlAudioStage,recordingSheet}=await import("../src/commands/yamlAudio");
  const {default:dir}=await import("../../adapters/tts-dir/src/index");
  const f=fixture();
  t.after(()=>rmSync(f.root,{recursive:true,force:true}));
  const folder=join(f.root,"episodes/demo");
  const voice=join(folder,"voice");
  mkdirSync(voice);
  writeFileSync(f.episode,readFileSync(f.episode,"utf8").replace('"hello"',`"{action.nod(alice)}你好"
      - alice: "…"
      - alice: "谢谢"`));
  const {episode}=await resolveYamlEpisode(f.ctx,f.episode);
  assert.deepEqual(recordingSheet(episode),[
    {path:"voice/yaml-hello.0.0.wav",actor:"alice",text:"你好"},
    {path:"voice/yaml-hello.2.0.wav",actor:"alice",text:"谢谢"},
  ]);
  f.ctx.config.paths.episodes="episodes";
  f.ctx.registry.require=()=>dir.adapter;
  const run=()=>yamlAudioStage(f.ctx,{episode:"demo",provider:"dir",voiceSpeed:1});
  const tone=(n:number,d:number)=>execFileSync("ffmpeg",["-v","error","-y","-f","lavfi","-i",
    "sine=duration="+d,join(voice,`yaml-hello.${n}.0.wav`)]);
  writeFileSync(join(voice,"yaml-hello.0.0.wav"),"corrupt");
  await assert.rejects(run(),/undecodable .*hello\.0\.0\.wav.*alice.*你好[\s\S]*missing .*hello\.2\.0\.wav.*alice.*谢谢/i);
  const warnings:string[]=[];
  f.ctx.log.stage=()=>({info(){},warn(message:string){warnings.push(message)}});
  tone(0,.5);
  writeFileSync(join(voice,"yaml-hello.2.0.wav"),readFileSync(join(voice,"yaml-hello.0.0.wav")));
  await run();
  assert.equal(warnings.length,1);
  assert.match(warnings[0]!,/hello\.0\.0\.wav.*你好.*hello\.2\.0\.wav.*谢谢/);
  warnings.length=0;
  tone(0,.5);tone(2,.6);
  await run();
  assert.deepEqual(warnings,[]);
  const output=join(folder,"audio/yaml-hello.0.0.wav");
  const before=readFileSync(output);
  tone(0,.9);
  rmSync(join(voice,"yaml-hello.2.0.wav"));
  await assert.rejects(run(),/hello\.2\.0\.wav/);
  assert.deepEqual(readFileSync(output),before);
  tone(2,.6);
  await run();
  assert.ok(readFileSync(output).length>before.length*1.5);

  // Both files change at once and neither is duplicated in the new sheet.
  const first=join(voice,"yaml-hello.0.0.wav"),second=join(voice,"yaml-hello.2.0.wav");
  const swap=()=>{
    const tmp=readFileSync(first);
    writeFileSync(first,readFileSync(second));
    writeFileSync(second,tmp);
  };
  swap();
  for (let i=0;i<2;i++) {
    await run();
    assert.equal(warnings.length,2);
    assert.match(warnings[0]!,/hello\.0\.0\.wav.*谢谢.*你好/);
    assert.match(warnings[1]!,/hello\.2\.0\.wav.*你好.*谢谢/);
    warnings.length=0;
  }
  // Renumbering the lines along with their recordings is safe.
  const script=readFileSync(f.episode,"utf8");
  writeFileSync(f.episode,script.replace(/你好|谢谢/g,text=>text==="你好"?"谢谢":"你好"));
  await run();
  assert.deepEqual(warnings,[]);
  swap();
  writeFileSync(f.episode,script);
  await run();
  assert.deepEqual(warnings,[]);
});

test("dir preflight catches silent dialogue and keeps warning on unchanged audio after edits", async t => {
  const {execFileSync}=await import("node:child_process");
  const {existsSync,rmSync}=await import("node:fs");
  const {yamlAudioStage}=await import("../src/commands/yamlAudio");
  const {default:dir}=await import("../../adapters/tts-dir/src/index");
  const f=fixture();
  t.after(()=>rmSync(f.root,{recursive:true,force:true}));
  const folder=join(f.root,"episodes/demo");
  mkdirSync(join(folder,"voice"));
  const path=join(folder,"voice/yaml-hello.0.0.wav");
  const record=(source:string)=>execFileSync("ffmpeg",["-v","error","-y","-f","lavfi","-i",source,"-t","0.22",path]);
  const warnings:string[]=[];
  f.ctx.log.stage=()=>({info(){},warn(message:string){warnings.push(message)}});
  f.ctx.config.paths.episodes="episodes";
  f.ctx.registry.require=()=>dir.adapter;
  const run=()=>yamlAudioStage(f.ctx,{episode:"demo",provider:"dir",voiceSpeed:1});
  record("anullsrc=cl=mono");
  await assert.rejects(run(),/silent .*yaml-hello.0.0.wav.*alice.*hello/i);
  assert.equal(existsSync(join(folder,"audio/yaml-audio.json")),false);
  record("sine=frequency=310");
  await run();
  assert.equal(warnings.length,0);
  const old=readFileSync(f.episode,"utf8");
  writeFileSync(f.episode,old.replace('"hello"','"goodbye"'));
  await run();
  await run();
  assert.equal(warnings.length,2);
  assert.match(warnings[1]!,/yaml-hello.0.0.wav.*hello.*goodbye/);
  writeFileSync(f.episode,old.replaceAll("alice","bob"));
  await run();
  assert.match(warnings[2]!,/alice.*bob/);
  record("sine=frequency=510");
  await run();
  assert.equal(warnings.length,3);
});

test("dir archive preserves the original reading warning across removal and restoration of voice/", async t=>{
  const {execFileSync}=await import("node:child_process");
  const {renameSync,rmSync}=await import("node:fs");
  const {yamlAudioStage}=await import("../src/commands/yamlAudio");
  const {default:dir}=await import("../../adapters/tts-dir/src/index");
  const f=fixture();
  t.after(()=>rmSync(f.root,{recursive:true,force:true}));
  const folder=join(f.root,"episodes/demo"),voice=join(folder,"voice"),backup=join(folder,"backup");
  mkdirSync(voice);
  const file=join(voice,"yaml-hello.0.0.wav");
  const record=(hz:number)=>execFileSync("ffmpeg",["-v","error","-y","-f","lavfi","-i","sine=frequency="+hz,"-t","0.32",file]);
  const warnings:string[]=[];
  f.ctx.log.stage=()=>({info(){},warn(message:string){warnings.push(message)}});
  f.ctx.config.paths.episodes="episodes";
  f.ctx.registry.require=()=>dir.adapter;
  const run=()=>yamlAudioStage(f.ctx,{episode:"demo",provider:"dir",voiceSpeed:1});
  record(310);
  await run();
  writeFileSync(f.episode,readFileSync(f.episode,"utf8").replace('"hello"','"goodbye"'));
  await run();
  renameSync(voice,backup);
  await run();
  await run();
  renameSync(backup,voice);
  await run();
  assert.equal(warnings.length,4);
  for(const warning of warnings) assert.match(warning,/hello.*goodbye/);
  record(510);
  await run();
  renameSync(voice,backup);
  await run();
  assert.equal(warnings.length,4);
  const manifest=join(folder,"audio/yaml-audio.json");
  const prior=JSON.parse(readFileSync(manifest,"utf8"));
  assert.match(prior.recordingSources[0].preparedSha256,/^[a-f0-9]{64}$/);
  execFileSync("ffmpeg",["-v","error","-y","-f","lavfi","-i","sine=frequency=810","-t","0.32",join(folder,"audio/yaml-hello.0.0.wav")]);
  await run();
  assert.equal(JSON.parse(readFileSync(manifest,"utf8")).recordingSources,undefined);
});

test("make input hash tracks the prepared story, excluding clock and reuse statistics",async()=>{
  const f=fixture();
  async function build(at:string,reuseCount:number,profile="test"){
    const made=await makeYamlEpisode(f.ctx,f.episode,{},{
      loadAssetRegistry:async()=>({} as any),
      compileEpisode:async()=>compiled(),
      prepareAudio:async()=>({...preparation(),profile,reuseCount,
        generatedBy:{stage:"yaml-audio",tool:"tts:dir",at,inputHash:"1".repeat(64)}}),
    });
    return JSON.parse(readFileSync(made.manifestPath,"utf8")).generatedBy.inputHash;
  }
  const first=await build("2026-01-01T00:00:00.000Z",0);
  assert.equal(first,await build("2026-01-02T00:00:00.000Z",1));
  assert.notEqual(first,await build("2026-01-01T00:00:00.000Z",0,"other"));
});

test("check and make place an expression between recorded chunks at the measured cut", async () => {
  const {buildYamlAudioPreparation, loadAssetRegistry, loadPlugins} = await import("@anim/core");
  const f = fixture();
  const text = '那……{{...emotion.excited(alice), mode: "nonblock"}}教为师一下。';
  writeFileSync(f.episode, readFileSync(f.episode,"utf8")
    .replace('figure/demo/alice','figure/lin_b_draft').replace('voice/demo/alice','voice/zh/aqiang')
    .replace('set/demo/room','set/qingyun_courtyard').replace('prop/demo/desk','prop/scroll')
    .replace('"hello"',"'"+text+"'"));
  const lib=join(import.meta.dirname,"../../../library");
  const audio=buildYamlAudioPreparation({
    episodeId:"demo",actors:{alice:{voice:"voice/zh/aqiang"}},
    scenes:[{id:"hello",script:[{actor:"alice",text}]}],
  },{profile:"test",compilerVersion:"test",measurements:{
    "hello.0.0":{durationSec:0.58},"hello.0.1":{durationSec:1.25},
  }});
  const deps={loadAssetRegistry:()=>loadAssetRegistry(lib),loadPlugins:()=>loadPlugins(lib),prepareAudio:async()=>audio};
  await checkYamlEpisode(f.ctx,f.episode,deps);
  const result=await makeYamlEpisode(f.ctx,f.episode,{},deps);
  const film=JSON.parse(readFileSync(result.manifestPath,"utf8"));
  const events=film.performanceTracks.find((track:any)=>track.subject==="alice").events;
  assert.deepEqual(events.filter((e:any)=>e.kind==="speech").map((e:any)=>e.start),[0,0.58]);
  assert.equal(events.find((e:any)=>e.kind!=="speech").start,0.58);
});

test("dir preserves soft and short replies within a role, with separate gain per speaker",async t=>{
  const {execFileSync}=await import("node:child_process");
  const {rmSync}=await import("node:fs");
  const {yamlAudioStage}=await import("../src/commands/yamlAudio");
  const {default:dir}=await import("../../adapters/tts-dir/src/index");
  const f=fixture();
  t.after(()=>rmSync(f.root,{recursive:true,force:true}));
  const folder=join(f.root,"episodes/demo");
  mkdirSync(join(folder,"voice"));
  writeFileSync(f.episode,readFileSync(f.episode,"utf8")
    .replace("actors: {alice: {use:", "actors: {bob: {use: figure/demo/alice, voice: voice/demo/alice}, alice: {use:")
    .replace('actors: {alice: {facing:', 'actors: {bob: {facing: audience}, alice: {facing:')
    .replace('"hello"', '"hello"\n      - alice: "soft"\n      - alice: "give"\n      - bob: "hello"'));
  f.ctx.config.paths.episodes="episodes";
  f.ctx.registry.require=()=>dir.adapter;
  const file=(sub:string,i:number)=>join(folder,sub,`yaml-hello.${i}.0.wav`);
  for(const [i,volume] of [1,.25,.25,.25].entries()){
    execFileSync("ffmpeg",["-v","error","-f","lavfi","-i","sine=frequency=500:duration="+(i === 2 ? .22 : .8),
      "-af","volume="+volume,file("voice",i)]);
  }
  await yamlAudioStage(f.ctx,{episode:"demo",provider:"dir",voiceSpeed:1});
  const rms=(i:number)=>{
    const data=execFileSync("ffmpeg",["-v","error","-i",file("audio",i),"-f","s16le","-"]);
    assert.equal(data.length,2*44100*(i === 2 ? .22 : .8));
    let sum=0;
    for(let k=0;k<data.length;k+=2)sum+=data.readInt16LE(k)**2;
    return Math.sqrt(sum*2/data.length);
  };
  const loud=rms(0);
  assert.ok(loud>2000);
  for(const i of [1,2])assert.ok(Math.abs(rms(i)/loud-.25)<.01,"quiet reply lost its level");
  assert.ok(Math.abs(rms(3)/loud-1)<.02);

  // A brief high peak with no integrated reading must constrain the entire role.
  execFileSync("ffmpeg",["-v","error","-y","-f","lavfi","-i","sine=frequency=500:duration=0.22",
    "-af","volume=7.6",file("voice",2)]);
  await yamlAudioStage(f.ctx,{episode:"demo",provider:"dir",voiceSpeed:1});
  assert.ok(Math.abs(rms(2)/rms(0)-7.6)<.04);
  const pcm=execFileSync("ffmpeg",["-v","error","-i",file("audio",2),"-ar","192000","-f","s16le","-"]);
  let peak=0;
  for(let i=0;i<pcm.length;i+=2)peak=Math.max(peak,Math.abs(pcm.readInt16LE(i)));
  const peakDb=20*Math.log10(peak/32768);
  assert.ok(Math.abs(peakDb+2)<.2,String(peakDb));
  assert.ok(Math.abs(rms(3)/loud-1)<.02);
});

test("only long initial silence shifts both caption tracks, leaving dialogue timing alone",async t=>{
  const {buildYamlAudioPreparation}=await import("@anim/core");
  const {execFileSync}=await import("node:child_process");
  const {rmSync}=await import("node:fs");
  const f=fixture();
  t.after(()=>rmSync(f.root,{recursive:true,force:true}));
  const dir=join(f.root,"episodes/demo");
  mkdirSync(join(dir,"audio"));
  const lines=["short","late","gap"];
  const audio=buildYamlAudioPreparation({
    episodeId:"demo",actors:{alice:{voice:"voice/demo/alice"}},
    scenes:[{id:"hello",script:lines.map(text=>({actor:"alice",text}))}],
  },{profile:"test",compilerVersion:"test",measurements:Object.fromEntries(lines.map((_,i)=>
    ["hello."+i+".0",{durationSec:i===0?.45:1,startSec:[0,.45,1.45][i]}]))});
  for(const [i,take] of audio.takes.entries()){
    take.audioPath="audio/"+i+".wav";
    execFileSync("ffmpeg",["-v","error","-f","lavfi","-i","sine=duration=0.15",
      "-af","adelay="+[250,330,0][i]+",apad","-t",String(take.durationSec),join(dir,take.audioPath)]);
  }
  const tracks=[{subject:"alice",events:audio.takes.map(take=>({
    kind:"speech",subject:"alice",text:take.text,start:take.timing.startSec,end:take.timing.endSec,speed:1,
  }))}];
  const result=await makeYamlEpisode(f.ctx,f.episode,{},{
    loadAssetRegistry:async()=>({} as any),prepareAudio:async()=>audio,
    compileEpisode:async()=>({...compiled(),totalDuration:2.45,performanceTracks:tracks,
      sceneTrack:[{id:"hello",performanceTracks:structuredClone(tracks)}]} as unknown as CompiledEpisode),
  });
  const film=JSON.parse(readFileSync(result.manifestPath,"utf8"));
  const events=film.performanceTracks[0].events;
  assert.equal(events[0].captionStart,undefined);
  assert.equal(events[2].captionStart,undefined);
  assert.equal(events[1].start,.45);
  assert.ok(Math.abs(events[1].captionStart-.78)<.001);
  assert.equal(film.audio.takes[1].captions[0].startSec,events[1].captionStart);
  assert.equal(film.audio.takes[1].lipSync.startSec,.45);
});

test("prepared WAVs cannot silently follow a changed line, actor, voice or speed", async t => {
  const {copyFileSync,rmSync}=await import("node:fs");
  const {yamlAudioStage}=await import("../src/commands/yamlAudio");
  const f=fixture();
  t.after(()=>rmSync(f.root,{recursive:true,force:true}));
  const folder=join(f.root,"episodes/demo/audio");
  mkdirSync(folder);
  const wav=join(folder,"yaml-hello.0.0.wav");
  copyFileSync("library/sound/cues/stamp.wav",wav);
  const original=readFileSync(f.episode,"utf8");
  f.ctx.config.paths.episodes="episodes";
  f.ctx.registry.require=()=>({});
  const run=(voiceSpeed=1)=>yamlAudioStage(f.ctx,{episode:"demo",provider:"dir",voiceSpeed});
  await run();
  await run();
  const artifact=join(folder,"yaml-audio.json");
  const before=readFileSync(artifact);
  const sound=readFileSync(wav);
  const {execFileSync}=await import("node:child_process");
  execFileSync("ffmpeg",["-v","error","-y","-f","lavfi","-i","anullsrc=cl=mono","-t","0.5",wav]);
  await assert.rejects(run(),/silent.*yaml-hello\.0\.0\.wav.*alice.*hello/i);
  assert.deepEqual(readFileSync(artifact),before);
  writeFileSync(wav,sound);
  for(const [script,speed] of [
    [original.replace('"hello"','"goodbye"'),1],
    [original.replaceAll('alice:', 'bob:'),1],
    [original.replace("voice/demo/alice","voice/demo/bob"),1],
    [original,1.3],
  ] as const){
    writeFileSync(f.episode,script);
    await assert.rejects(run(speed),/stale.*yaml-hello\.0\.0\.wav.*recording-sheet/i);
    assert.deepEqual(readFileSync(artifact),before);
    assert.deepEqual(readFileSync(wav),sound);
  }
  writeFileSync(f.episode,original);
  await run();
  assert.equal(JSON.parse(readFileSync(artifact,"utf8")).reuseCount,1);
});

test("a stale later line blocks earlier cache writes until all replacements are ready", async t => {
  const {copyFileSync,rmSync}=await import("node:fs");
  const {createYamlAudioCacheKey}=await import("@anim/core");
  const {yamlAudioStage}=await import("../src/commands/yamlAudio");
  const f=fixture();
  t.after(()=>rmSync(f.root,{recursive:true,force:true}));
  f.ctx.config.paths.episodes="episodes";
  f.ctx.registry.require=()=>({});
  const folder=join(f.root,"episodes/demo/audio");
  mkdirSync(folder);
  const first=join(folder,"yaml-hello.0.0.wav");
  const second=join(folder,"yaml-hello.1.0.wav");
  const initial=readFileSync(f.episode,"utf8")+'      - alice: "again"\n';
  writeFileSync(f.episode,initial);
  for(const path of [first,second]) copyFileSync("library/sound/cues/stamp.wav",path);
  const run=()=>yamlAudioStage(f.ctx,{episode:"demo",provider:"dir",voiceSpeed:1});
  await run();
  const before=readFileSync(first);
  const cache=(text:string)=>{
    const key=createYamlAudioCacheKey({text,voiceAsset:"voice/demo/alice",speed:1,
      profile:"storyteller",compilerVersion:"yaml-audio-v1"});
    copyFileSync("library/sound/cues/double-take.wav",join(folder,`yaml-cache-${key}.wav`));
  };
  writeFileSync(f.episode,initial.replace('"hello"','"ready"').replace('"again"','"go"'));
  cache("ready");
  await assert.rejects(run(),/stale.*yaml-hello\.1\.0\.wav/);
  assert.deepEqual(readFileSync(first),before);
  cache("go");
  await run();
  for(const path of [first,second])
    assert.deepEqual(readFileSync(path),readFileSync("library/sound/cues/double-take.wav"));
});

test("a missing or corrupt added take cannot replace the previous dialogue or its manifest", async t=>{
  const {copyFileSync,existsSync,readdirSync,rmSync}=await import("node:fs");
  const {createYamlAudioCacheKey}=await import("@anim/core");
  const {yamlAudioStage}=await import("../src/commands/yamlAudio");
  const f=fixture();
  t.after(()=>rmSync(f.root,{recursive:true,force:true}));
  f.ctx.config.paths.episodes="episodes";
  f.ctx.registry.require=()=>({});
  const dir=join(f.root,"episodes/demo"),folder=join(dir,"audio");
  mkdirSync(folder);
  const first=join(folder,"yaml-hello.0.0.wav"),second=join(folder,"yaml-hello.1.0.wav");
  const artifact=join(folder,"yaml-audio.json");
  const cache=(text:string)=>join(folder,"yaml-cache-"+createYamlAudioCacheKey({
    text,voiceAsset:"voice/demo/alice",speed:1,profile:"storyteller",compilerVersion:"yaml-audio-v1"
  })+".wav");
  const run=()=>yamlAudioStage(f.ctx,{episode:"demo",provider:"dir",voiceSpeed:1});
  copyFileSync("library/sound/cues/stamp.wav",first);
  await run();
  const prior=[first,artifact].map(path=>readFileSync(path));
  const files=readdirSync(dir);
  writeFileSync(f.episode,readFileSync(f.episode,"utf8").replace('"hello"','"ready"')+'      - alice: "go"\n');
  copyFileSync("library/sound/cues/double-take.wav",cache("ready"));
  const unchanged=()=>{
    [first,artifact].forEach((path,i)=>assert.ok(readFileSync(path).equals(prior[i]!),path));
    assert.equal(existsSync(second),false);
    assert.deepEqual(readdirSync(dir),files);
  };
  await assert.rejects(run(),/no exact source audio.*hello\.1\.0.*go/s);
  unchanged();
  writeFileSync(cache("go"),"broken");
  await assert.rejects(run(),/undecodable.*yaml-cache-.*alice.*go/i);
  unchanged();
  const {execFileSync}=await import("node:child_process");
  execFileSync("ffmpeg",["-v","error","-y","-f","lavfi","-i","anullsrc=cl=mono","-t","0.5",cache("go")]);
  await assert.rejects(run(),/silent.*yaml-cache-.*alice.*go/i);
  unchanged();
  copyFileSync(cache("ready"),cache("go"));
  const deps={
    loadAssetRegistry:async()=>({} as any),
    loadAudioCues:async()=>({}),
    compileEpisode:async()=>({...compiled(),performanceTracks:[{
      kind:"world",subject:"sound",events:[{
        kind:"call",subject:"sound",start:0,end:1,source:"inline",call:{} as any,
        tracks:[{kind:"sfx",events:[{cue:"till"}]}],
      }],
    }]} as CompiledEpisode),
  };
  const missed={...deps,compileEpisode:async()=>({...compiled(),sceneTrack:[
    {id:"counter",motor:{missingTransfers:["contact cue missed: clerk receiving cup at 3.190s"]}},
  ]} as unknown as CompiledEpisode)};
  await assert.rejects(makeYamlEpisode(f.ctx,f.episode,{provider:"dir",voiceSpeed:1},missed),/counter.*clerk receiving cup at 3.190s/s);
  unchanged();
  const sport={...deps,compileEpisode:async()=>({...compiled(),sceneTrack:[
    {id:"court",motor:{failedActions:["racket missed: receiver"]}},
    {id:"bar",motor:{failedActions:["swing: athlete cannot hold its grip"]}},
  ]} as unknown as CompiledEpisode)};
  await assert.rejects(makeYamlEpisode(f.ctx,f.episode,{provider:"dir",voiceSpeed:1},sport),/court.*racket missed.*bar.*cannot hold/s);
  unchanged();
  await assert.rejects(makeYamlEpisode(f.ctx,f.episode,{provider:"dir",voiceSpeed:1},deps),/missing audio cue "till"/);
  unchanged();
  await run();
  assert.deepEqual(readFileSync(first),readFileSync(cache("ready")));
  assert.deepEqual(readFileSync(second),readFileSync(cache("go")));
  assert.deepEqual(JSON.parse(readFileSync(artifact,"utf8")).takes.map((t:any)=>t.audioPath),
    ["audio/yaml-hello.0.0.wav","audio/yaml-hello.1.0.wav"]);
});

test("failure publishing the last staged file rolls back replacements and additions",async t=>{
  const {existsSync,readdirSync,rmSync}=await import("node:fs");
  const {prepareTakes}=await import("../src/commands/preparedTakes");
  const dir=mkdtempSync(join(tmpdir(),"audio-rollback-"));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const folder=join(dir,"audio");
  mkdirSync(folder);
  const existing=join(folder,"one.wav"),added=join(folder,"two.wav"),manifest=join(folder,"yaml-audio.json");
  writeFileSync(existing,"old");
  writeFileSync(manifest,"old manifest");
  await assert.rejects(prepareTakes(folder,async stage=>{
    writeFileSync(stage(existing),"new");
    writeFileSync(stage(added),"new");
    stage(manifest); // simulate disappearance of the staged file before rename
  }), /ENOENT/);
  assert.equal(readFileSync(existing,"utf8"),"old");
  assert.equal(existsSync(added),false);
  assert.equal(readFileSync(manifest,"utf8"),"old manifest");
  assert.deepEqual(readdirSync(dir),["audio"]);
});
