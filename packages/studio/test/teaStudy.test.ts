import {createElement} from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {PerformanceProp} from "../src/components/performance/Prop";
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {compileEpisode,loadAssetRegistry,loadPlugins} from '../../core/src/index';
import {evaluatePerformance} from '../src/performance/evaluate';
import type {PerformanceManifest} from '../src/performance/types';

test('tea insert shows the rising surface and lingers after the stream stops',async t=>{
  const dir=mkdtempSync(join(tmpdir(),'tea-study-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const root=join(dir,'draft'),lib=join(root,'library');
  execFileSync(process.execPath,['tools/tea-study/prepare.mjs',root]);
  const film=await compileEpisode(join(root,'episodes/tea/episode.yml'),{
    registry:await loadAssetRegistry(lib),plugins:await loadPlugins(lib),
    speechTiming:()=>({durationSec:.55,markers:{}}),
  });
  const manifest={...film,version:1,timebase:'seconds',duration:film.totalDuration,
    total:film.totalDuration,video:{width:1280,height:720,fps:24}} as unknown as PerformanceManifest;
  const shot=(n:number)=>evaluatePerformance(manifest,n).camera;
  const sounds=film.performanceTracks.flatMap(track=>track.events.flatMap(event=>
    event.kind==="call" ? (event.tracks as {kind:string,events:{cue:string,at:number}[]}[]??[])
      .filter(tr=>tr.kind==="sfx").flatMap(tr=>tr.events.map(e=>[e.cue,event.start+e.at])) : []));
  assert.deepEqual(sounds,[["water",.55],["sniff",3.3],["till",4.4],["gasp",6.6],["till",7.15]]);
  const receipt=(id:string)=>readFileSync(join(lib,"set",id,"scene.svg"),"utf8");
  assert.match(receipt("tea_bill"),/茶水.*免费[\s\S]*闻香 × 2.*¥ 98/);
  assert.match(receipt("tea_extra"),/倒吸凉气.*49[\s\S]*已扣款.*147/);
  assert.match(receipt("tea_extra"),/y="610"[^>]*>¥ 147/);
  assert.deepEqual(film.sceneTrack.map(s=>s.id),["welcome","bill","reaction","extra"]);
  const guest=(n:number)=>evaluatePerformance(manifest,n).actors.find(a=>a.id==="visitor")!;
  assert.equal(guest(83).expression.name,"relief");
  assert.equal(guest(102).expression.name,"calm");
  assert.equal(guest(165).expression.name,"shocked");
  assert.equal(guest(165).flip,guest(83).flip);
  const cup=film.sceneTrack[0]!.motor!.props.cup!;
  assert.ok(cup[30]!.tea!.stream);
  assert.ok(shot(30).z<1.5);
  assert.ok(cup[40]!.tea!.stream);
  assert.ok(cup[60]!.tea!.level>cup[40]!.tea!.level);
  assert.equal(cup[60]!.tea!.stream,undefined);
  for(const n of [40,57,60,74]){
    const {x,y,z}=shot(n);
    const {x:cx,y:cy}=cup[n]!;
    assert.ok(z>=4,'cup should fill at least 40 CSS pixels on a phone');
    assert.ok(x<cx-40 && x+1280/z>cx+40 && y<cy-60 && y+720/z>cy);
  }
  assert.ok(shot(82).z<3);
  const draw=(n:number)=>{
    const prop=evaluatePerformance(manifest,n).props.find(p=>p.id==="cup")!;
    return renderToStaticMarkup(createElement(PerformanceProp,{prop,seconds:n/24}));
  };
  assert.notEqual(draw(60),draw(74),"steam should rise after the pour");
  assert.equal(draw(60),draw(60));
  assert.ok(draw(50).indexOf("#fff8de")<draw(50).indexOf("#b56322"));
});

test('the tea guest keeps facing left across motor, static and tray shots',async t=>{
  const dir=mkdtempSync(join(tmpdir(),'tea-facing-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const root=join(dir,'draft'),lib=join(root,'library');
  execFileSync(process.execPath,['tools/tea-study/prepare.mjs',root]);
  const file=join(root,'episodes/tea/episode.yml');
  const source=readFileSync(file,'utf8').replace('objects: {pot: held-by(host)}','objects: {}');
  writeFileSync(file,source+`
  - id: tray
    location: room
    actors:
      visitor: {facing: cup}
    objects:
      cup: on(tray)
    script:
      - visitor: '…'
`);
  const film=await compileEpisode(file,{
    registry:await loadAssetRegistry(lib),plugins:await loadPlugins(lib),
    speechTiming:()=>({durationSec:.55,markers:{}}),
  });
  const manifest={...film,version:1,timebase:'seconds',duration:film.totalDuration,
    total:film.totalDuration,video:{width:1280,height:720,fps:24}} as unknown as PerformanceManifest;
  const guest=(n:number)=>evaluatePerformance(manifest,n).actors.find(a=>a.id==="visitor")!;
  assert.ok(film.sceneTrack[0]!.motor);
  assert.equal(film.sceneTrack[2]!.motor,undefined);
  assert.equal(guest(83).flip,true);
  assert.equal(guest(165).flip,true);
  const tray=film.sceneTrack[4]!.staging;
  assert.ok(tray.objects.cup!.at[0]<tray.actors.visitor!.at[0]);
  assert.equal(tray.actors.visitor!.facing,-1);
  assert.equal(guest(215).flip,true);
});
