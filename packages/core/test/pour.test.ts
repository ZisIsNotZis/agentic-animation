import {test} from "node:test";
import assert from "node:assert/strict";
import {bakeTea, tilt} from "../src/motor/pour";
import type {MotorPropFrame} from "../src/motor";

function run(x=90) {
  const pot:MotorPropFrame[]=Array.from({length:72},(_,i)=>({x:0,y:0,rotation:tilt(i/57)}));
  const cup:MotorPropFrame[]=pot.map(()=>({x,y:150}));
  const events=bakeTea(pot,cup,1,1,0,2.4,24);
  return {events,cup,pot};
}
test("tea follows the moving spout and stays in the cup after recovery",()=>{
  const {events,cup,pot}=run();
  assert.deepEqual(events.map(e=>e.kind),["pour.tilt","pour.stream_start","pour.stream_end"]);
  assert.equal(cup[0]!.tea,undefined);
  assert.ok(cup[29]!.tea!.stream);
  assert.equal(cup.at(-1)!.tea!.stream,undefined);
  assert.ok(cup.at(-1)!.tea!.level>0);
  assert.equal(pot.at(-1)!.rotation,0);
  assert.throws(()=>run(210),/rim/);
});

import {readFileSync} from "node:fs";
import {simulateScene,type MotorScene} from "../src/motor";
import type {Skeleton} from "../src/schemas/libraryMeta";

test("the tilted pot stays on the host's grip and the cup keeps its fill",()=>{
  const artwork=JSON.parse(readFileSync("library/figure/lin_b_draft/artwork.json","utf8"));
  const views=Object.fromEntries(Object.entries(artwork.views).map(([key,v])=>[key,(v as {skeleton:Skeleton}).skeleton]));
  const scene:MotorScene={durationSec:3.6,actors:[{
    id:"host",x:672,groundY:691.2,scale:.88,facing:1,skeletonViews:views as MotorScene["actors"][number]["skeletonViews"],poseTracks:[],
    intents:[{intent:"pour",at:.55,duration:2.4,target:"pot",cup:"cup"}],
  }],props:[
    {id:"pot",art:"prop/teapot",x:750,y:550,scale:1.2,size:[200,160],heldBy:{actor:"host"},
      grip:{at:[-72,-37.2],radius:2.4,depth:"front"},intents:[]},
    {id:"cup",art:"prop/teacup",x:914,y:575,scale:.6,size:[200,160],intents:[]},
  ],resolveX:()=>undefined,groundY:691.2};
  const b=simulateScene(scene);
  assert.deepEqual(b.diagnostics??[],[]);
  assert.equal(b.events?.length,3);
  assert.ok(b.props.cup!.at(-1)!.tea!.level>.6);
  for(const [i,pot] of b.props.pot!.entries()){
    const a=pot.rotation!*Math.PI/180;
    const [x,y]=b.actors.host![i]!.reach!;
    assert.ok(Math.hypot(pot.x-72*Math.cos(a)+37.2*Math.sin(a)-x,pot.y-72*Math.sin(a)-37.2*Math.cos(a)-y)<.01);
  }
  const intents=scene.actors[0]!.intents;
  intents.push({...intents[0]!,at:.65});
  assert.throws(()=>simulateScene(scene),/overlap/);
  intents.pop();
  scene.props[0]!.heldBy=undefined;
  assert.throws(()=>simulateScene(scene),/grip/);
});

test("a moving cup cannot quietly collect a stationary stream",()=>{
  const pot=Array.from({length:72},(_,i)=>({x:0,y:0,rotation:tilt(i/57)}));
  const cup=pot.map((_,i)=>({x:i<26?90:95,y:150}));
  assert.throws(()=>bakeTea(pot,cup,1,1,0,2.4,24),/stationary/);
});
