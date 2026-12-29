import assert from "node:assert/strict";
import {test} from "node:test";
import {readFileSync} from "node:fs";
import {evaluatePerformance, type PerformanceManifest} from "../src/performance";

const base: PerformanceManifest = {
  video: {width: 1280, height: 720, fps: 24}, durationInFrames: 96,
  locationScenes: {room: "<svg/>"}, sceneTrack: [{start: 0, location: "room"}],
  actors: [
    {id: "left", placement: {at: [550, 900]}, scale: .8, present: true},
    {id: "right", placement: {at: [1370, 900]}, scale: .8, present: true},
  ],
  camera: [{frame: 0, x: 0, y: 0, z: 2/3}],
  tracks: [{kind: "camera", subject: "camera", events: [
    {frame: 24, durationFrames: 1, operation: "cut", target: "right", zoom: 1.6},
    {frame: 60, durationFrames: 1, operation: "cut"},
  ]}],
};

test("a future reaction cut never drifts, cuts on its frame and returns to the staged wide", () => {
  const first = evaluatePerformance(base, 0).camera;
  for (const frame of [1, 12, 23]) assert.deepEqual(evaluatePerformance(base, frame).camera, first);
  const close = evaluatePerformance(base, 24).camera;
  assert.ok(close.z > 1.2, `reaction shot was forced back to the pair: ${JSON.stringify(close)}`);
  assert.ok(close.x > 700, "the reaction is framed on the right actor");
  for (const frame of [25, 40, 59]) assert.deepEqual(evaluatePerformance(base, frame).camera, close);
  assert.deepEqual(evaluatePerformance(base, 60).camera, first);
  assert.deepEqual(evaluatePerformance(base, 85).camera, first, "seeking must not retain an old shot");
});

test("cut invocation is nonblocking and rejects invalid zoom before execution", async () => {
  const {cut} = await import(new URL("../../../library/camera/cut/index.js", import.meta.url).href);
  assert.equal(cut({id: "right"}, 1.6).mode, "nonblock");
  assert.equal(cut({id: "right"}, 1.6).durationSec, 0);
  for (const zoom of [0, -1, NaN, Infinity]) assert.throws(() => cut({id: "right"}, zoom), /zoom/);
  assert.throws(() => cut({id: "right"}, {shot: "unknown"}), /shot/);
  const world = {canvas: {tracks: [] as Array<{events: Array<Record<string, unknown>>}>}};
  cut({id: "right"}, {shot: "close", zoom: 2.7}).run(world).next();
  assert.equal(world.canvas.tracks[0]!.events[0]!.shot, "close");
});

test("a cut at frame zero applies immediately and a later cut cancels an unfinished push", () => {
  const immediate = {...base, tracks: [{kind: "camera" as const, subject: "camera", events: [
    {frame: 0, durationFrames: 1, operation: "cut", target: "right", zoom: 1.6},
  ]}]};
  assert.ok(evaluatePerformance(immediate, 0).camera.x > 700, "frame-zero cut must not wait a frame");
  const interrupted = {...base, tracks: [{kind: "camera" as const, subject: "camera", events: [
    {frame: 0, durationFrames: 48, operation: "push", target: "left", zoom: 1.2},
    {frame: 24, durationFrames: 1, operation: "cut", target: "right", zoom: 1.6},
  ]}]};
  const prior = {...base, tracks: [{...interrupted.tracks[0]!, events: [interrupted.tracks[0]!.events[0]!]}]};
  assert.deepEqual(evaluatePerformance(interrupted, 12).camera, evaluatePerformance(prior, 12).camera,
    "a future cut must not rewrite the preceding push");
  const cut = evaluatePerformance(interrupted, 24).camera;
  assert.ok(cut.x > 700);
  assert.deepEqual(evaluatePerformance(interrupted, 49).camera, cut, "the old push must not resume after the cut");
});

test("editing cancels the real punch-in's terminal hold but permits a new later call", () => {
  const paired = {...base, tracks: [
    {kind: "camera" as const, subject: "camera", events: [
      {frame: 0, durationFrames: 48, operation: "push", target: "left", zoom: 1.2},
      {frame: 48, durationFrames: 1, operation: "hold", target: "left", z: 1.2},
    ]},
    {kind: "camera" as const, subject: "camera", events: [{frame: 24, durationFrames: 1, operation: "cut", target: "right", zoom: 1.6}]},
    {kind: "camera" as const, subject: "camera", events: [{frame: 72, durationFrames: 1, operation: "cut", target: "left", zoom: 1.4}]},
  ]};
  const reaction = evaluatePerformance(paired, 24).camera;
  for (const frame of [25, 40, 48, 60, 71]) assert.deepEqual(evaluatePerformance(paired, frame).camera, reaction);
  assert.ok(evaluatePerformance(paired, 72).camera.x < reaction.x - 400, "a distinct later invocation must still run");
});

test("a targetless cut restores the current scene's staged wide", () => {
  const later = {...base, camera: [{frame: 0, x: 0, y: 0, z: 2/3}, {frame: 48, x: 120, y: 50, z: .8}], tracks: [
    {kind: "camera" as const, subject: "camera", events: [{frame: 60, durationFrames: 1, operation: "cut", target: "right", zoom: 1.6}]},
    {kind: "camera" as const, subject: "camera", events: [{frame: 84, durationFrames: 1, operation: "cut"}]},
  ]};
  assert.deepEqual(evaluatePerformance(later, 84).camera, evaluatePerformance({...later, tracks: []}, 84).camera);
});

test("an explicit close shot frames the head rather than being capped at the torso", () => {
  const skeleton = JSON.parse(readFileSync(new URL("../../../library/figure/lin_b_draft/skeleton.json", import.meta.url), "utf8"));
  const close = {...base, actors: base.actors!.map(actor => ({...actor, skeleton})), tracks: [{kind: "camera" as const, subject: "camera", events: [
    {frame: 0, durationFrames: 1, operation: "cut", target: "right", zoom: 2.7, shot: "close"},
  ]}]};
  const evaluated = evaluatePerformance(close, 0);
  const camera = evaluated.camera;
  const medium = evaluatePerformance({...close, tracks: [{...close.tracks[0]!, events: [{...close.tracks[0]!.events[0]!, shot: "medium"}]}]}, 0).camera;
  assert.ok(camera.z > medium.z*1.3, `close shot did not enlarge the head: ${JSON.stringify({camera, medium})}`);
  const actor = evaluated.actors.find(actor => actor.id === "right")!;
  const headTop = actor.y + (skeleton.parts.head.box[0][1] - skeleton.space.height)*actor.scale;
  assert.ok((headTop-camera.y)*camera.z >= 0, "the top of the head stays inside the close shot");
  const headBottom = actor.y + (skeleton.parts.head.box[1][1] - skeleton.space.height)*actor.scale;
  assert.ok((headBottom-camera.y)*camera.z <= 720, "the chin stays inside the close shot");
});

test("the next scene establishment never interpolates into a held shot",()=>{
  const manifest = {...base,
    sceneTrack:[{start:0,end:2,location:"room"},{start:2,end:4,location:"new"}],
    camera:[...base.camera as any[],{frame:48,x:0,y:0,z:2/3}],
  } as PerformanceManifest;
  const held=evaluatePerformance(manifest,24).camera;
  assert.ok(held.z>1.2);
  assert.deepEqual(evaluatePerformance(manifest,47).camera,held);
  assert.equal(evaluatePerformance(manifest,48).camera.z,2/3);
});

test('a cut to a carried thermos keeps the painted lid and base in shot',()=>{
  const skeleton=JSON.parse(readFileSync(new URL("../../../library/figure/lin_b_draft/skeleton.json",import.meta.url),"utf8"));
  const hero={id:'hero',skeleton,placement:{at:[900,815],scale:.88},present:true};
  const manifest={...base, actors:[hero,{...hero,id:'other',placement:{at:[1200,691],scale:.88}}],
    props:[{id:'cup',at:[876,457],size:[200,160],base:132,body:[64,10,163,136]}],
    tracks:[{kind:'camera',events:[{frame:0,durationFrames:1,operation:'cut',target:'cup',zoom:2.25}]}],
  } as PerformanceManifest;
  const {y,z}=evaluatePerformance(manifest,0).camera;
  assert.ok(y<=335 && y+720/z>=461, 'insert lost the thermos at y='+y);
});

test("pair cut keeps both players in view even when a tight zoom is requested",()=>{
  for(const target of ["left","right"]){
    const manifest:PerformanceManifest={...base,tracks:[{kind:"camera",subject:"camera",events:[
      {frame:24,durationFrames:1,operation:"cut",target,shot:"pair",zoom:3},
    ]}]};
    const {camera,actors}=evaluatePerformance(manifest,24);
    for(const actor of actors){
      const x=(actor.x-camera.x)*camera.z;
      assert.ok(x>=24 && x<=1280-24, target+" cut lost "+actor.id);
    }
    assert.ok(camera.z>2/3);
    assert.deepEqual(evaluatePerformance(manifest,48).camera,camera);
  }
});
