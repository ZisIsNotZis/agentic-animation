import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { resolvePerformanceFrame, PerformanceFrame } from "../src/components/PerformanceEpisode";
import { evaluatePerformance } from "../src/performance/evaluate";
import { sceneForFrame } from "../src/components/performance/Stage";
import type { PerformanceManifest } from "../src/performance";

test("manifest camera keeps its pivot without requesting a persistent transform layer", () => {
  const manifest = {video:{width:1280,height:720,fps:24},actors:[],sceneTrack:[]} as unknown as PerformanceManifest;
  const state = evaluatePerformance(manifest, 0);
  const html = renderToStaticMarkup(React.createElement(PerformanceFrame,{manifest,state}));
  const camera = html.match(/data-camera="[^"]+"[^>]+/)?.[0] ?? "";
  assert.match(camera,/transform-origin:0 0;transform:scale\(/);
  assert.doesNotMatch(camera,/will-change/);
});

test("each actor paints on its own declared plane, so a declared depth can stand between two actors", () => {
  // D1's wrapper half: one shared actor wrapper carries its own stacking
  // context, so a set layer at depth 45 composites above BOTH players. The
  // plane each actor wrapper emits must therefore be its own `actor.z`.
  const manifest: PerformanceManifest = {
    video: { width: 1920, height: 1080, fps: 10 },
    durationInFrames: 10,
    locationScenes: { "canteen/net": `<g id="net"><rect x="0" y="420" width="960" height="40"/></g>` },
    sceneTrack: [{
      id: "props", index: 0, location: "canteen", layout: "canteen", start: 0, end: 2, duration: 2,
      setLayers: [{ id: "net", foreground: false, depth: 45 }], setViewBox: [960, 540],
    } as never],
    actors: [
      { id: "near", placement: { at: [900, 700], scale: 0.7 } },
      { id: "far", placement: { at: [600, 650], scale: 0.7 } },
    ],
  } as PerformanceManifest;
  const state = evaluatePerformance(manifest, 0);
  assert.equal(state.actors.length, 2, "the fixture stages two actors");
  state.actors[0]!.z = 40;
  state.actors[1]!.z = 50;
  const html = renderToStaticMarkup(React.createElement(PerformanceFrame, { manifest, state }));
  const planes = [...html.matchAll(/data-layer="actors"[^>]*z-index:(\d+)/g)].map((match) => Number(match[1]));
  assert.deepEqual(planes.sort((a, b) => a - b), [40, 50], "one wrapper per actor, each at its own plane");
  // Each wrapper holds exactly one actor, so no actor can hide behind another's plane.
  for (const segment of html.split('data-layer="actors"').slice(1)) {
    assert.equal((segment.match(/data-actor-id=/g) ?? []).length, 1);
  }
  const netZ = Number(html.slice(html.indexOf('data-set-layer="net"')).match(/z-index:(\d+)/)![1]!);
  assert.equal(netZ, 45);
  assert.ok(netZ > 40 && netZ < 50, "the net paints between the near and the far plane");
});

test("PerformanceEpisode is wired as the manifest-driven composition", () => {
  const source = readFileSync(new URL("../src/components/PerformanceEpisode.tsx", import.meta.url), "utf8");
  assert.match(source, /evaluatePerformance/);
  assert.match(source, /useCurrentFrame/);
  assert.match(source, /manifest/);
  assert.match(source, /PerformanceStage/);
  assert.match(source, /PerformanceActor/);
  assert.match(source, /data-subtitle="voice"/);
  assert.doesNotMatch(source, /<Img|linear-gradient|radial-gradient/);
});

test("QA frames remap seek-safe render frames and clamp bad samples", () => {
  assert.equal(resolvePerformanceFrame(0, [12, 4], 20), 12);
  assert.equal(resolvePerformanceFrame(1, [12, 4], 20), 4);
  assert.equal(resolvePerformanceFrame(99, [12, 4], 20), 4);
  assert.equal(resolvePerformanceFrame(-1, [12, 999], 20), 12);
  assert.equal(resolvePerformanceFrame(Number.NaN, [12, Number.POSITIVE_INFINITY], 20), 12);
  assert.equal(resolvePerformanceFrame(1, [999], 20), 19);
});

test("scene background switches only at compiled scene boundaries", () => {
  const manifest: PerformanceManifest = {
    video: { width: 1920, height: 1080, fps: 10 },
    sceneTrack: [
      { id: "opening", index: 0, location: "office", layout: "office", start: 0, end: 2, duration: 2 } as never,
      { id: "quality", index: 1, location: "office", layout: "office", start: 2, end: 4, duration: 2 } as never,
    ],
  };
  assert.equal(sceneForFrame(manifest, 19).theme, "opening-office");
  assert.equal(sceneForFrame(manifest, 20).theme, "quality-lab");
  assert.equal(sceneForFrame(manifest, 39).id, "quality");
  assert.equal(sceneForFrame(manifest, 20).id, sceneForFrame(manifest, 20).id);
});

test("performance SVG renderer exposes acting and semantic-depth markup", () => {
  const actor = readFileSync(new URL("../src/components/performance/Actor.tsx", import.meta.url), "utf8");
  const pose = readFileSync(new URL("../../core/src/motor/actorPose.ts", import.meta.url), "utf8");
  const stage = readFileSync(new URL("../src/components/performance/Stage.tsx", import.meta.url), "utf8");
  const vfx = readFileSync(new URL("../src/components/performance/Vfx.tsx", import.meta.url), "utf8");
  assert.match(actor, /actor\.expression/);
  assert.match(actor, /actor\.tracks/);
  assert.match(actor, /actor\.pose/);
  assert.match(pose, /expression\.gaze/);
  assert.match(actor, /data-track-count/);
  assert.match(actor, /data-face-expression/);
  assert.match(stage, /AI 项目作战墙/);
  assert.match(stage, /<Desk/);
  assert.match(vfx, /ImpactLines/);
  assert.match(vfx, /screen-error|ErrorOverlay/);
  assert.match(vfx, /lighting-dim/);
  assert.match(vfx, /lighting-rise/);
  assert.doesNotMatch(`${actor}${pose}${stage}${vfx}`, /<Img|gradient/i);
});

test("performance frame keeps background below props and actors", () => {
  const source = readFileSync(new URL("../src/components/PerformanceEpisode.tsx", import.meta.url), "utf8");
  assert.match(source, /<PerformanceStage scene=\{scene\}/);
  assert.match(source, /data-layer="props"[\s\S]*PerformanceProp/);
  assert.match(source, /data-layer="actors"[\s\S]*PerformanceActor/);
  assert.ok(source.indexOf("<PerformanceStage scene={scene}") < source.indexOf('data-layer="props"'));
  assert.ok(source.indexOf('data-layer="props"') < source.indexOf('data-layer="actors"'));
});

test("all ten compiled scene ids have distinct background themes", () => {
  const manifest: PerformanceManifest = {
    video: { width: 1920, height: 1080, fps: 24 },
    sceneTrack: [
      "opening", "failure_triad", "teach_ai", "memory", "token", "refactor_minimal", "quality", "pitfalls", "workflow", "ending",
    ].map((id, index) => ({ id, index, location: "office", layout: "office", start: index, end: index + 1, duration: 1 }) as never),
  };
  const themes = manifest.sceneTrack!.map((scene) => sceneForFrame(manifest, Math.round(scene.start * 24)).theme);
  assert.equal(new Set(themes).size, 10);
});

test("Remotion keeps legacy episode and registers continuous performance", () => {
  const source = readFileSync(new URL("../src/remotion/Root.tsx", import.meta.url), "utf8");
  assert.match(source, /id="episode"/);
  assert.match(source, /id="performance"/);
  assert.match(source, /PerformanceEpisode/);
  assert.match(source, /qaFrames\?\.length/);
  assert.match(source, /durationInFrames: performanceProps\.qaFrames\.length/);
});

test("subtitle labels are escaped, optional and leave the screen with the line", () => {
  const manifest: PerformanceManifest = {
    video: {width: 1280, height: 720, fps: 24},
    durationInFrames: 24,
    subtitles: [
      {id: "a", startFrame: 0, endFrame: 6, captionName: "<甲>", text: "给。"},
      {id: "b", startFrame: 6, endFrame: 12, text: "谢了。"},
    ],
  };
  const frame = (n: number) => renderToStaticMarkup(React.createElement(PerformanceFrame, {
    manifest, state: evaluatePerformance(manifest, n),
  }));
  assert.match(frame(5), /&lt;甲&gt;<\/span>给。/);
  assert.doesNotMatch(frame(6), /甲|给。/);
  assert.match(frame(6), /谢了。/);
  assert.doesNotMatch(frame(12), /data-subtitle/);
});

test("a measured caption starts on the nearest frame and keeps the compiled end", () => {
  const manifest = {
    video: {width: 1280, height: 720, fps: 24},
    totalDuration: 3, sceneTrack: [],
    performanceTracks: [{subject: "finder", events: [
      {kind: "speech", start: 1.1, captionStart: 1.43, end: 2, text: "你的杯子。", speed: 1},
      {kind: "speech", start: 2, end: 2.5, text: "给。", speed: 1},
    ]}],
  } as unknown as PerformanceManifest;
  const lines = (frame: number) => evaluatePerformance(manifest, frame).subtitles?.map(cue => cue.text);
  assert.deepEqual(lines(33), []);
  assert.deepEqual(lines(34), ["你的杯子。"]);
  assert.deepEqual(lines(47), ["你的杯子。"]);
  assert.deepEqual(lines(48), ["给。"]);
});

test("compact captions reserve width for speaker names and keep long tokens inside the stage", () => {
  const render = (text: string, captionName?: string) => {
    const manifest: PerformanceManifest = {
      video:{width:1280,height:720,fps:24}, durationInFrames:24,
      subtitles:[{id:"a",startFrame:0,endFrame:10,text,captionName}],
    };
    return renderToStaticMarkup(React.createElement(PerformanceFrame,{
      manifest,state:evaluatePerformance(manifest,1),
    })).split('data-subtitle="voice"')[1]!;
  };
  const short = render("划掉了。","弟子");
  assert.match(short,/font-size:56px/);
  assert.match(short,/background:rgba\(27, 23, 33, 0.9\)/);
  assert.doesNotMatch(short,/text-shadow:4px/);
  const sentence = "你的保温杯，掉地上了，捡到了。";
  const size = (label:string) => Number(render(sentence,label).match(/font-size:(\d+)px/)![1]);
  assert.ok(size("红衣人") > size("柜台的红衣人"));
  assert.match(render("W".repeat(120)),/overflow-wrap:anywhere/);
});
