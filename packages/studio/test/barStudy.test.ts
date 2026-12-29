import React from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {PerformanceActor} from "../src/components/performance/Actor";
import {soleCorrection} from "../src/components/performance/ArtFigure";
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {compileEpisode,loadAssetRegistry,loadPlugins} from '../../core/src/index';
import {evaluatePerformance} from '../src/performance/evaluate';
import type {PerformanceManifest} from '../src/performance/types';
import {installBar} from '../../../tools/bar-study/prepare.mjs';
import {stageStudy} from '../../../tools/stage-study.mjs';

test('bar axial mode projects the fixed rail toward camera and keeps profile as default',t=>{
  const dir=mkdtempSync(join(tmpdir(),'bar-axial-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const root=join(dir,'draft');
  stageStudy(root,'bar');
  installBar(root,{axial:true});
  const axial=readFileSync(join(root,'library/set/outdoor_bar/scene.svg'),'utf8');
  const axialManifest=JSON.parse(readFileSync(join(root,'library/set/outdoor_bar/manifest.json'),'utf8'));
  assert.match(axial,/<circle cx="1260" cy="529" r="13"/);
  assert.match(axial,/M1100 918L1248 529/);
  assert.deepEqual(axialManifest.supports[1].grip,{x:[1260,1260],y:529});
  installBar(root);
  const profile=readFileSync(join(root,'library/set/outdoor_bar/scene.svg'),'utf8');
  const profileManifest=JSON.parse(readFileSync(join(root,'library/set/outdoor_bar/manifest.json'),'utf8'));
  assert.match(profile,/M1040 529H1480/);
  assert.deepEqual(profileManifest.supports[1].grip,{x:[1040,1480],y:529});
});

test('bar study carries the tuck from YAML to both legs through a complete turn',async t=>{
  const dir=mkdtempSync(join(tmpdir(),'bar-study-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const root=join(dir,'draft'),lib=join(root,'library');
  execFileSync(process.execPath,['tools/bar-study/prepare.mjs',root]);
  const art=JSON.parse(readFileSync(join(lib,"figure/gymnast_b/artwork.json"),"utf8"));
  assert.doesNotMatch(art.views.side.parts.torso,/#d6cbb7/);
  assert.match(art.views.side.hands.l.fist,/bar-knuckles/);
  assert.match(art.views.side.hands.r.fist,/bar-knuckles/);
  assert.doesNotMatch(art.views.side.hands.l.rest,/bar-knuckles/);
  const film=await compileEpisode(join(root,'episodes/bar/episode.yml'),{
    registry:await loadAssetRegistry(lib),plugins:await loadPlugins(lib),
    speechTiming:()=>({durationSec:.55,markers:{}}),
  });
  assert.match(JSON.stringify(film.sceneTrack[0]!.performanceTracks),/bar-turn/);
  const manifest={...film,version:1,timebase:"seconds",duration:film.totalDuration,
    total:film.totalDuration,video:{width:1280,height:720,fps:24}} as unknown as PerformanceManifest;
  const {y,z}=evaluatePerformance(manifest,91).camera;
  assert.ok(z>1 && y<529 && y+720/z>870,"show the rail and the mat behind the shoes");
  const gymnast=(n:number)=>evaluatePerformance(manifest,n).actors.find(actor=>actor.id==="gymnast")!;
  assert.equal(soleCorrection(gymnast(0),-6,112),-106);
  assert.equal(soleCorrection(gymnast(91),-6,112),0);
  const spectator=(n:number)=>evaluatePerformance(manifest,n).actors.find(actor=>actor.id==="athlete")!;
  assert.notEqual(spectator(91).expression.name,"confused");
  assert.equal(spectator(105).expression.name,"confused");
  assert.ok(evaluatePerformance(manifest,105).camera.z>2);
  const face=JSON.parse(readFileSync(join(lib,"figure/athlete_a/artwork.json"),"utf8")).views.front.expressions;
  assert.match(face.confused,/spiral/);
  assert.doesNotMatch(face.calm,/spiral/);
  const motor=film.sceneTrack[0]!.motor!;
  const held=motor.actors.gymnast!.filter(f=>f.grip);
  assert.deepEqual(motor.diagnostics??[],[]);
  assert.equal(held.at(-1)!.rotation,-360);
  for(const f of held) assert.deepEqual(f.reach,[1260,529]);
  assert.equal(gymnast(0).skeletonPose?.railHalfSpan,undefined);
  for(const f of held){
    const half=f.skeletonPose!.railHalfSpan!;
    assert.ok(half>=20 && half<=24);
    assert.equal(half,held[0]!.skeletonPose!.railHalfSpan);
  }
  // Undo the outer body's turn on the actual SVG offsets. The two
  // silhouettes must separate horizontally even at the quarter turns.
  for(const n of [26,36,51,61,72,91]){
    const actor=gymnast(n);
    const html=renderToStaticMarkup(React.createElement(PerformanceActor,{actor,props:[]}));
    const arms=[...html.matchAll(/data-art-chain="arm_([lr])" transform="translate\(([^ ]+) ([^)]+)\)/g)];
    assert.equal(arms.length,2);
    const angle=actor.rotation*Math.PI/180;
    for(const [,side,x,y] of arms){
      const dx=Number(x)*Math.cos(angle)-Number(y)*Math.sin(angle);
      const dy=Number(x)*Math.sin(angle)+Number(y)*Math.cos(angle);
      assert.ok(Math.abs(dx-(side==='l'?-21:21))<1e-5 && Math.abs(dy)<1e-5);
    }
  }
  const stepAt=(angle:number)=>{
    const i=held.findIndex(f=>-f.rotation!>=angle);
    assert.ok(i>0);
    return held[i-1]!.rotation!-held[i]!.rotation!;
  };
  for(const side of [90,270]) assert.ok(stepAt(side)>1.2*stepAt(180),"slow through inversion");
  const high=held.find(f=>Math.abs(f.rotation!+180)<8)!;
  for(const side of ['legL','legR'] as const){
    assert.ok(Math.abs(high.skeletonPose![side]!.lower)<10);
    const hanging=held.at(-1)!;
    const bend=hanging.skeletonPose![side]!.lower;
    assert.ok(bend>100 && bend<135,"keep a visible tuck without folding the shin into the thigh");
    const ankle=hanging.worldFootTargets![side==="legL"?"l":"r"][1];
    assert.ok((852-ankle)*z>92,"allow room for the shoe and visible air above the mat");
  }
});
