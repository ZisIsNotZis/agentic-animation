import {test} from "node:test";
import assert from "node:assert/strict";
import React from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {PerformanceForegroundLayers, PerformanceStage, sceneForFrame} from "../src/components/performance/Stage";
import type {PerformanceManifest} from "../src/performance";

const BACKDROP = `<g id="backdrop"><rect width="960" height="540" fill="#f0d59b"/></g>`;
const COUNTER = `<g id="counter"><rect x="120" y="390" width="720" height="80"/><g id="counter-legs"><rect x="140" y="470" width="20" height="60"/></g></g>`;
const COUNTER_FRONT = `<g id="counter-front"><rect x="120" y="400" width="720" height="60" fill="#70432f"/></g>`;

function layeredManifest(): PerformanceManifest {
  return {
    video: {width: 1920, height: 1080, fps: 10},
    locationScenes: {
      "canteen/backdrop": BACKDROP,
      "canteen/counter": COUNTER,
      "canteen/counter-front": COUNTER_FRONT,
    },
    sceneTrack: [{
      id: "props", index: 0, location: "canteen", layout: "canteen", start: 0, end: 2, duration: 2,
      setLayers: [{id: "backdrop", foreground: false}, {id: "counter", foreground: false}, {id: "counter-front", foreground: true}],
      setViewBox: [960, 540],
    } as never],
  };
}

test("sceneForFrame resolves declared layers with preloaded group text", () => {
  const scene = sceneForFrame(layeredManifest(), 0);
  assert.deepEqual(scene.setLayers?.map((layer) => [layer.id, layer.foreground]), [
    ["backdrop", false], ["counter", false], ["counter-front", true],
  ]);
  assert.deepEqual(scene.setViewBox, [960, 540]);
  assert.equal(scene.sceneSvg, undefined);
});

test("background layers composite in declared back-to-front order below the actor plane", () => {
  const markup = renderToStaticMarkup(React.createElement(PerformanceStage, {scene: sceneForFrame(layeredManifest(), 0)}));
  assert.match(markup, /data-set-layer="backdrop"/);
  assert.match(markup, /data-set-layer="counter"/);
  assert.doesNotMatch(markup, /counter-front/);
  assert.ok(markup.indexOf('data-set-layer="backdrop"') < markup.indexOf('data-set-layer="counter"'), "declared order is paint order");
  assert.match(markup, /viewBox="0 0 960 540"/);
  assert.match(markup, /width="1920" height="1080"/);
  // Declared background stays below the fixed planes (props 20, actors 40).
  for (const zIndex of markup.match(/z-index:(\d+)/g) ?? []) assert.ok(Number(zIndex.slice(8)) < 20);
});

test("foreground layers occlude actors and props", () => {
  const scene = sceneForFrame(layeredManifest(), 0);
  const markup = renderToStaticMarkup(React.createElement(PerformanceForegroundLayers, {scene}));
  assert.match(markup, /data-set-layer="counter-front"/);
  assert.match(markup, /data-set-foreground="true"/);
  assert.ok(markup.includes(COUNTER_FRONT));
  const zIndex = Number(markup.match(/z-index:(\d+)/)![1]!);
  assert.ok(zIndex > 60, `foreground zIndex ${zIndex} must sit above the actor/prop planes (props 20, actors 40, native 60)`);
  assert.doesNotMatch(markup, /data-set-layer="backdrop"/);
});

test("declared blend and opacity reach the layer element; defaults add nothing", () => {
  const manifest = layeredManifest();
  manifest.sceneTrack![0]!.setLayers = [
    {id: "backdrop", foreground: false},
    {id: "counter", foreground: false, blend: "multiply", opacity: 0.5},
    {id: "counter-front", foreground: true, blend: "screen"},
  ] as never;
  const scene = sceneForFrame(manifest, 0);
  assert.deepEqual(scene.setLayers?.map((layer) => [layer.id, layer.blend, layer.opacity]), [
    ["backdrop", undefined, undefined],
    ["counter", "multiply", 0.5],
    ["counter-front", "screen", undefined],
  ]);
  const background = renderToStaticMarkup(React.createElement(PerformanceStage, {scene}));
  assert.match(background, /mix-blend-mode:multiply/);
  assert.match(background, /opacity:0\.5/);
  const flat = background.slice(background.indexOf('data-set-layer="backdrop"'), background.indexOf('data-set-layer="counter"'));
  assert.doesNotMatch(flat, /mix-blend-mode|opacity/, "a layer without declared compositing keeps today's rendering");
  const foreground = renderToStaticMarkup(React.createElement(PerformanceForegroundLayers, {scene}));
  assert.match(foreground, /mix-blend-mode:screen/);
});

test("luminosity-preserving blend modes reach the layer element (M4 ink seam)", () => {
  const manifest = layeredManifest();
  manifest.sceneTrack![0]!.setLayers = [
    {id: "backdrop", foreground: false},
    {id: "counter", foreground: false, blend: "color"},
    {id: "counter-front", foreground: true, blend: "soft-light"},
  ] as never;
  const scene = sceneForFrame(manifest, 0);
  const background = renderToStaticMarkup(React.createElement(PerformanceStage, {scene}));
  // The declared mode is applied verbatim: `color` keeps the backdrop's
  // luminosity, which is what stops the wash flattening the drawn ink.
  assert.match(background, /mix-blend-mode:color/);
  assert.match(background, /data-set-blend="color"/);
  const foreground = renderToStaticMarkup(React.createElement(PerformanceForegroundLayers, {scene}));
  assert.match(foreground, /mix-blend-mode:soft-light/);
});

test("sets without declared layers keep the flat single-background path", () => {
  const manifest: PerformanceManifest = {
    video: {width: 1920, height: 1080, fps: 10},
    locationScenes: {office: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1920 1080"><rect width="1920" height="1080" fill="#f0d59b"/></svg>`},
    sceneTrack: [{id: "opening", index: 0, location: "office", layout: "office", start: 0, end: 2, duration: 2} as never],
  };
  const scene = sceneForFrame(manifest, 0);
  assert.equal(scene.setLayers, undefined);
  const markup = renderToStaticMarkup(React.createElement(PerformanceStage, {scene}));
  assert.match(markup, /data-stage="scene-background"/);
  assert.match(markup, /fill="#f0d59b"/);
  assert.doesNotMatch(markup, /data-set-layer/);
  assert.equal(renderToStaticMarkup(React.createElement(PerformanceForegroundLayers, {scene})), "");
});

test("a layer that declares a depth paints at that plane, between two actor planes", () => {
  // D1: the badminton net must be able to stand between the far player (z 40)
  // and the near one (z 50) — today the set is drawn under every actor, so no
  // serve can cross it. The declared plane is emitted verbatim; everything
  // undeclared keeps today's planes.
  const manifest = layeredManifest();
  manifest.sceneTrack![0]!.setLayers = [
    {id: "backdrop", foreground: false},
    {id: "counter", foreground: false, depth: 45},
    {id: "counter-front", foreground: true},
  ] as never;
  const scene = sceneForFrame(manifest, 0);
  assert.deepEqual(scene.setLayers?.map((layer) => [layer.id, layer.depth]), [
    ["backdrop", undefined], ["counter", 45], ["counter-front", undefined],
  ]);
  const markup = renderToStaticMarkup(React.createElement(PerformanceStage, {scene}));
  const depthZ = Number(markup.slice(markup.indexOf('data-set-layer="counter"')).match(/z-index:(\d+)/)![1]!);
  assert.equal(depthZ, 45, "the declared depth is the paint plane");
  assert.ok(depthZ > 40 && depthZ < 50, `depth ${depthZ} must sit between the staged actor planes (receiver 40, server 50)`);
  const flatZ = Number(markup.slice(markup.indexOf('data-set-layer="backdrop"')).match(/z-index:(\d+)/)![1]!);
  assert.ok(flatZ < 20, "an undeclared background layer still paints under the props and actors");
  // A foreground layer stays above the actor plane unless it names a depth.
  const foreground = renderToStaticMarkup(React.createElement(PerformanceForegroundLayers, {scene}));
  assert.match(foreground, /data-set-layer="counter-front"/);
  assert.ok(Number(foreground.match(/z-index:(\d+)/)![1]!) > 60);
  // A foreground layer that DOES name a depth is not drawn twice.
  manifest.sceneTrack![0]!.setLayers = [{id: "counter", foreground: true, depth: 30}] as never;
  const named = sceneForFrame(manifest, 0);
  assert.equal(renderToStaticMarkup(React.createElement(PerformanceForegroundLayers, {scene: named})), "");
});

test("layer offset is intrinsic, seekable and measured from the rounded scene start",()=>{
  const film=layeredManifest();
  const shot=film.sceneTrack![0]!;
  Object.assign(shot,{start:.36});
  Object.assign(shot.setLayers![2]!,{offsetX:[[.1,-64],[.5,0],[.9,32]]});
  const text=(n:number)=>sceneForFrame(film,n).setLayers![2]!.text;
  for(const [frame,x] of [[14,32],[4,-64],[6,-54],[9,0],[7,-32]] as const)
    if(x===0) assert.equal(text(frame),COUNTER_FRONT);
    else {
      const match=text(frame).match(/^<g transform="translate\(([^ ]+) 0\)">(.+)<\/g>$/);
      assert.ok(match && Math.abs(Number(match[1])-x)<1e-8);
      assert.equal(match[2],COUNTER_FRONT);
    }
  assert.equal(sceneForFrame(film,7).setLayers![0]!.text,BACKDROP);
});
