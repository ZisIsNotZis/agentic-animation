import {intakePhase} from '../src/components/performance/ArtFigure';
import {evaluatePerformance} from '../src/performance/evaluate';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,readFileSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {compileEpisode,loadAssetRegistry,loadPlugins} from '../../core/src/index';

test('free club keeps the same athlete, two hits, the full turn and a rising cup in one episode',async t=>{
  const dir=mkdtempSync(join(tmpdir(),'club-study-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const root=join(dir,'draft'),lib=join(root,'library');
  execFileSync(process.execPath,['tools/club-study/prepare.mjs',root,'--intake']);
  const art=JSON.parse(readFileSync(join(lib,'figure/athlete_a/artwork.json'),'utf8')).views;
  assert.match(art.front.expressions.confused,/spiral/);
  assert.equal(art.front.expressions.relief,art.front.eyes.closed);
  assert.equal(art.side.parts.torso,art.front.parts.torso);
  assert.match(art.front.expressions.shock,/wide-eyes/);
  assert.match(art.front.emotionMouths.embarrassed,/puffed-cheeks/);
  const script=join(root,'episodes/club/episode.yml');
  writeFileSync(script,readFileSync(script,'utf8').replace('sniff()','sniff(player)').replace('gasp()','gasp(player)'));
  const film=await compileEpisode(script,{
    registry:await loadAssetRegistry(lib),plugins:await loadPlugins(lib),
    speechTiming:({text}:{text:string})=>({durationSec:text.length*.55,markers:{}}),
  });
  assert.deepEqual(film.sceneTrack.map(s=>s.id),['serve','giant_swing','welcome','bill','reaction','extra','hold','freeze']);
  for(const scene of film.sceneTrack) assert.deepEqual(scene.motor?.diagnostics??[],[]);
  const [court,bar,tea]=film.sceneTrack;
  assert.equal(court!.motor!.events!.filter(e=>e.kind==='projectile.struck').length,2);
  const view={...film,version:1,timebase:'seconds',duration:film.totalDuration,
    total:film.totalDuration,video:{width:1280,height:720,fps:24}} as const;
  const breaths=(frame:number)=>evaluatePerformance(view,frame).actors.flatMap(actor=>
    actor.tracks.filter(track=>track.kind==='sfx').flatMap(track=>track.events
      .filter(event=>event.active && ['sniff','gasp'].includes(String(event.cue)))
      .map(event=>[actor.id,event.cue])));
  assert.deepEqual(breaths(315),[['player','sniff']]);
  assert.deepEqual(breaths(396),[['player','gasp']]);
  assert.deepEqual(breaths(465),[]);
  const air=(frame:number)=>intakePhase(evaluatePerformance(view,frame).actors.find(a=>a.id==='player')!);
  assert.equal(air(314)?.cue,'sniff');
  assert.equal(air(317),undefined);
  assert.equal(air(320)?.cue,'sniff');
  assert.equal(air(396)?.cue,'gasp');
  assert.equal(air(465),undefined);
  const marks=(frame:number)=>evaluatePerformance(view,frame).props
    .filter(prop=>prop.returnMark).map(prop=>prop.id);
  for(const frame of [61,62,63]) assert.deepEqual(marks(frame),['shuttle']);
  for(const frame of [53,60,64,...film.sceneTrack.slice(1).map(s=>Math.round(s.start*24))])
    assert.deepEqual(marks(frame),[]);
  assert.ok(bar!.start>4.125 && bar!.start<4.6);
  const last=film.sceneTrack.at(-2)!;
  const freeze=film.sceneTrack.at(-1)!;
  assert.equal(freeze.location,'meter');
  assert.match(art.front.emotionMouths.fear,/#d35e57/);
  assert.match(JSON.stringify(freeze.performanceTracks),/fearful/);
  assert.doesNotMatch(JSON.stringify(freeze.performanceTracks),/gasp|sniff|till/);
  const set=(name:string)=>readFileSync(join(lib,'set',name,'scene.svg'),'utf8');
  assert.doesNotMatch(set('tea_room'),/已暂停/);
  assert.match(set('tea_meter'),/呼吸计费[\s\S]*已暂停/);
  assert.equal(last.location,'room');
  assert.match(JSON.stringify(last.performanceTracks),/embarrassed/);
  assert.doesNotMatch(JSON.stringify(last.performanceTracks),/gasp|sniff|till/);
  assert.equal(bar!.motor!.actors.gymnast!.at(-1)!.rotation,-360);
  const cup=tea!.motor!.props.cup!;
  assert.ok(cup[57]!.tea!.level>cup[40]!.tea!.level);
  for(const scene of [court,bar,tea])assert.ok(scene!.motor!.actors.player);
});

test('court cut hits twice with two rackets, clears the tape and charges for the pause',async t=>{
  const dir=mkdtempSync(join(tmpdir(),'club-court-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const root=join(dir,'draft'),lib=join(root,'library');
  execFileSync(process.execPath,['tools/club-study/prepare.mjs',root,'--court']);
  assert.match(readFileSync(join(lib,"set/outdoor_bar/scene.svg"),"utf8"),/单杠表演[\s\S]*免费围观/);
  const file=join(root,'episodes/club/episode.yml');
  const opts={registry:await loadAssetRegistry(lib),plugins:await loadPlugins(lib),
    speechTiming:()=>({durationSec:.55,markers:{}})};
  const film=await compileEpisode(file,opts);
  assert.deepEqual(film.sceneTrack.map(s=>s.id),['serve','giant_swing','welcome','bill','reaction','extra','hold','freeze','pause_fee']);
  for(const scene of film.sceneTrack) assert.deepEqual(scene.motor?.diagnostics??[],[]);
  const [court,bar]=film.sceneTrack;
  const m=court!.motor!,bird=m.props.shuttle!;
  const view={...film,version:1,timebase:'seconds',duration:film.totalDuration,
    total:film.totalDuration,video:{width:1280,height:720,fps:24}} as const;
  for(let frame=39;frame<=62;frame++){
    const {camera,actors,props}=evaluatePerformance(view,frame);
    for(const subject of [...actors,...props]){
      const x=(subject.x-camera.x)*camera.z;
      assert.ok(x>35 && x<1245, `${subject.id} clipped at ${frame}`);
    }
  }
  const hits=m.events!.filter(e=>e.kind==='projectile.struck');
  assert.equal(m.failedActions,undefined);
  assert.equal(hits.length,2);
  assert.ok(hits[0]!.velocity![0]<0 && hits[1]!.velocity![0]>0);
  for(const [i,id,actor] of [[0,'racket','player'],[1,'spare','receiver']] as const){
    const k=Math.round(hits[i]!.at*24);
    const gear=m.props[id]![k]!,r=gear.rotation!*Math.PI/180;
    assert.equal(m.actors[actor]![k]!.holdsL,id);
    const face=[gear.x+115*.83*Math.sin(r),gear.y-115*.83*Math.cos(r)];
    assert.ok(Math.hypot(bird[k]!.x-face[0]!,bird[k]!.y-6-face[1]!)<32,'contact visible at presentation rate');
    assert.notEqual(gear.rotation,m.props[id]![k-4]!.rotation);
  }
  const over=bird.filter(p=>p.x>=917 && p.x<=1003);
  assert.ok(over.length>=2 && over.every(p=>p.y<383));
  assert.equal(bar!.motor!.actors.gymnast!.at(-1)!.rotation,-360);
  assert.match(JSON.stringify(bar!.performanceTracks),/excited/);
  const source=readFileSync(file,'utf8');
  writeFileSync(file,source.replace('{...prop.release(player, shuttle), mode: "nonblock"}',''));
  const held=(await compileEpisode(file,opts)).sceneTrack[0]!.motor!;
  assert.equal(held.events?.filter(e=>e.kind==='projectile.struck').length??0,0);
  assert.equal(held.failedActions?.length,2);
  for(const id of ['receiver','player']) assert.ok(held.diagnostics?.some(d=>d.includes('racket missed: '+id)));
  const serve=source.split('\n').find(line=>line.includes('action.push(player, shuttle'))!;
  writeFileSync(file,source.replace(serve,serve.replace('…', '')+'\n'+serve));
  const replaced=(await compileEpisode(file,opts)).sceneTrack[0]!.motor!;
  assert.ok(replaced.failedActions?.some(reason=>reason.includes('started another stroke')));
  const short=source.replace('      - receiver: \'{camera.cut()}………\'\n','')
    .replace('{...prop.release(player, shuttle), mode: "nonblock"}','');
  writeFileSync(file,short);
  const missed=(await compileEpisode(file,opts)).sceneTrack[0]!.motor!;
  assert.ok(missed.failedActions?.some(d=>d.includes('racket missed: receiver')));
  writeFileSync(file,source.replace('racket: spare','racket: racket'));
  await assert.rejects(compileEpisode(file,opts),/left-held racket/);
});

test('encore links the turn and tea to the same guest before the charges',async t=>{
  const dir=mkdtempSync(join(tmpdir(),'club-encore-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const root=join(dir,'draft'),lib=join(root,'library');
  execFileSync(process.execPath,['tools/club-study/prepare.mjs',root,'--encore']);
  assert.match(readFileSync(join(lib,'set/outdoor_bar/scene.svg'),'utf8'),/bar-pictogram/);
  const art=JSON.parse(readFileSync(join(lib,'figure/athlete_a/artwork.json'),'utf8')).views.front;
  assert.match(art.expressions.excited,/再来一圈/);
  assert.match(art.expressions.relief,/花了0元/);
  const script=readFileSync(join(root,"episodes/club/episode.yml"),"utf8");
  assert.match(script,/id: welcome[\s\S]*emotion\.calm\(player\)[\s\S]*sound\.water\(\)[\s\S]*sound\.sniff\(player\)/);
  const film=await compileEpisode(join(root,'episodes/club/episode.yml'),{
    registry:await loadAssetRegistry(lib),plugins:await loadPlugins(lib),
    speechTiming:()=>({durationSec:.55,markers:{}})});
  assert.equal(film.sceneTrack.at(-1)?.id,'pause_fee');
  assert.equal(film.sceneTrack[1]!.motor!.actors.gymnast!.at(-1)!.rotation,-360);
  assert.match(JSON.stringify(film.sceneTrack[2]!.performanceTracks),/relief/);
  for(const scene of film.sceneTrack) assert.deepEqual(scene.motor?.diagnostics??[],[]);
});

import {actorTurn,rotateAboutPivot} from '../src/performance/actorTurn';
import {HangingGripSchema} from '../../core/src/schemas/libraryMeta';
import {renderToStaticMarkup} from 'react-dom/server';
import React from 'react';
import {PerformanceActor} from '../src/components/performance/Actor';

test('oblique view keeps both hands on the inclined bar through inversion',async t=>{
  const oblique={yaw:30,elevation:12};
  assert.ok(HangingGripSchema.safeParse({x:[0,200],y:10,oblique}).success);
  assert.ok(!HangingGripSchema.safeParse({x:[0,200],y:10,oblique:{...oblique,yaw:90}}).success);
  const dir=mkdtempSync(join(tmpdir(),'club-angle-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const root=join(dir,'draft'),lib=join(root,'library');
  execFileSync(process.execPath,['tools/club-study/prepare.mjs',root,'--oblique']);
  const film=await compileEpisode(join(root,'episodes/club/episode.yml'),{
    registry:await loadAssetRegistry(lib),plugins:await loadPlugins(lib),
    speechTiming:({text}:{text:string})=>({durationSec:text.length*.55,markers:{}})});
  const view={...film,version:1,timebase:'seconds',duration:film.totalDuration,
    total:film.totalDuration,video:{width:1280,height:720,fps:24}} as const;
  const bar=film.sceneTrack[1]!;
  const start=Math.round(bar.start*24);
  let count=0;
  for(let i=0;i<bar.motor!.actors.gymnast!.length;i++){
    const actor=evaluatePerformance(view,start+i).actors.find(a=>a.id==='gymnast');
    if(!actor?.grip) continue;
    const turn=actorTurn(actor);
    const [x,y]=turn.pivot;
    assert.ok(Math.hypot(x-1260,y-529)<.01);
    const [u,v]=rotateAboutPivot(turn,[x,y+100],-90);
    assert.ok(Math.abs(u-x-50*Math.sqrt(3))<.001 && Math.abs(v-y+50*Math.tan(Math.PI/15))<.001);
    const html=renderToStaticMarkup(React.createElement(PerformanceActor,{actor,props:[]}));
    assert.match(html,/matrix\(0\.866/);
    const arms=[...html.matchAll(/data-art-chain="arm_([lr])" transform="translate\(([^ ]+) ([^)]+)\)/g)];
    assert.equal(arms.length,2);
    for(const [,side,dx,dy] of arms){
      const [hx,hy]=rotateAboutPivot(turn,[x+Number(dx),y+Number(dy)],actor.rotation);
      assert.ok(Math.abs(hx-x-(side==='l'?-21:21))<.001);
      assert.ok(Math.abs(hy-y-(hx-x)*Math.sqrt(3)*Math.tan(Math.PI/15))<.001);
    }
    count++;
  }
  assert.ok(count>40);
});

test('the smaller shuttle leads with its cork in both directions, then rests on its side',async t=>{
  const dir=mkdtempSync(join(tmpdir(),'flight-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const root=join(dir,'draft'),lib=join(root,'library');
  execFileSync(process.execPath,['tools/club-study/prepare.mjs',root,'--flight']);
  const film=await compileEpisode(join(root,'episodes/club/episode.yml'),{
    registry:await loadAssetRegistry(lib),plugins:await loadPlugins(lib),
    speechTiming:()=>({durationSec:.55,markers:{}}),
  });
  const scene=film.sceneTrack[0]!,m=scene.motor!;
  const view={...film,version:1,timebase:'seconds',duration:film.totalDuration,
    total:film.totalDuration,video:{width:1280,height:720,fps:24}} as const;
  const angle=(n:number)=>evaluatePerformance(view,n).props.find(p=>p.id==='shuttle')!.flightAngle;
  const hits=m.events!.filter(e=>e.kind==='projectile.struck');
  assert.deepEqual(hits.map(e=>Math.round(e.at*24)),[42,53]);
  for(const [n,id] of [[42,'racket'],[53,'spare']] as const){
    const gear=m.props[id]![n]!,r=gear.rotation!*Math.PI/180;
    const bird=m.props.shuttle![n]!;
    const distance=Math.hypot(bird.x-gear.x-115*.83*Math.sin(r),bird.y-14*.24-gear.y+115*.83*Math.cos(r));
    assert.ok(distance < 27*.83,'cork inside the painted head at the nearest frame');
  }
  assert.equal(angle(42),undefined);
  assert.ok(angle(43)!>90 && angle(53)!>0);
  assert.ok(angle(54)! < -90 && angle(67)!<0);
  assert.equal(angle(99),-72);
  assert.ok(m.events!.some(e=>e.kind==='projectile.settled' && e.at<3.4));
  assert.deepEqual(m.diagnostics??[],[]);
});

for(const cut of ["--landing","--follow"]) test(cut+" holds the rally in frame through the right sideline before the insert",async t=>{
  const dir=mkdtempSync(join(tmpdir(),'landing-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const root=join(dir,'draft'),lib=join(root,'library');
  execFileSync(process.execPath,['tools/club-study/prepare.mjs',root,cut]);
  const film=await compileEpisode(join(root,'episodes/club/episode.yml'),{
    registry:await loadAssetRegistry(lib),plugins:await loadPlugins(lib),
    speechTiming:()=>({durationSec:.55,markers:{}}),
  });
  const view={...film,version:1,timebase:'seconds',duration:film.totalDuration,
    total:film.totalDuration,video:{width:1280,height:720,fps:24}} as const;
  const events=film.sceneTrack[0]!.motor!.events!;
  const hit=events.filter(e=>e.kind==='projectile.struck')[1]!;
  if(cut==='--follow'){
    const head=(id:string,n:number)=>{
      const g=film.sceneTrack[0]!.motor!.props[id]![n]!,r=g.rotation!*Math.PI/180;
      return {x:g.x+115*.83*Math.sin(r),y:g.y-115*.83*Math.cos(r)};
    };
    const n=Math.round(hit.at*24);
    const travel=(id:string)=>{
      const a=head(id,n),b=head(id,n+6);
      return Math.hypot(a.x-b.x,a.y-b.y);
    };
    assert.ok(travel('spare')>55 && travel('spare')>2*travel('racket'),
      'return stroke must read above server recovery '+[travel('spare'),travel('racket')]);
    assert.ok(head('spare',n+6).x>head('spare',n).x);
  }
  const rest=events.find(e=>e.kind==='projectile.settled')!;
  const [x,y]=rest.position!;
  assert.deepEqual([rest.at,x,y],[3.058,1505.92,691],"recovery must preserve the landing");
  assert.ok(x>1178.8+(y-493)*1.43+30,'cork clearly outside the painted right sideline');
  const player=film.sceneTrack[0]!.motor!.actors.player!;
  assert.ok(player[65]!.skeletonPose!.waistPitch!>20,'player ducks under return');
  const frame=(n:number)=>{
    const {camera:c,props}=evaluatePerformance(view,n);
    const bird=props.find(p=>p.id==='shuttle')!;
    return {x:(bird.x-c.x)*c.z,y:(bird.y-c.y)*c.z,z:c.z};
  };
  let prior=-Infinity;
  for(let i=Math.round(hit.at*24);i<=Math.round(rest.at*24);i++){
    const {x,y}=frame(i);
    assert.ok(x>prior && x<1240 && y>40 && y<680,'flight continuity at '+i);
    prior=x;
  }
  const insert=frame(93);
  assert.ok(insert.z>2 && insert.x>180 && insert.x<1100 && insert.y>80 && insert.y<630);
  assert.equal(Math.round(film.sceneTrack[1]!.start*24),106);
});

test('trap keeps the guest in view through the two charges and separates the intake',async t=>{
  const dir=mkdtempSync(join(tmpdir(),'trap-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const root=join(dir,'draft'),lib=join(root,'library');
  execFileSync(process.execPath,['tools/club-study/prepare.mjs',root,'--trap']);
  const film=await compileEpisode(join(root,'episodes/club/episode.yml'),{
    registry:await loadAssetRegistry(lib),plugins:await loadPlugins(lib),
    speechTiming:()=>({durationSec:.55,markers:{}}),
  });
  const first=readFileSync(join(lib,'set/tea_stopped/scene.svg'),'utf8');
  const last=readFileSync(join(lib,'set/tea_resume/scene.svg'),'utf8');
  assert.match(first,/暂停费[^]*合计 ¥196/);
  assert.doesNotMatch(first,/恢复费/);
  assert.match(last,/暂停费[^]*已扣款[^]*恢复费[^]*合计 ¥245/);
  assert.equal(last.match(/合计/g)?.length,1);
  const [freeze,pause,resume]=film.sceneTrack.slice(-3);
  assert.deepEqual([freeze!.id,pause!.id,resume!.id],['freeze','pause_fee','resume_fee']);
  const cues=film.performanceTracks.flatMap(t=>t.events).flatMap(e=>e.kind==='call' && e.start>=pause!.start
    ? (e.tracks??[]).flatMap((track:any)=>track.events.filter((i:any)=>i.cue).map((i:any)=>[i.cue,Math.round((e.start+i.at-pause!.start)*24)])) : []);
  assert.deepEqual(cues.sort((a,b)=>a[1]-b[1]),[['till',0],['gasp',26],['till',40]]);
  const view={...film,version:1,timebase:'seconds',duration:film.totalDuration,
    total:film.totalDuration,video:{width:1280,height:720,fps:24}} as const;
  for(const n of [470,490,513,540]){
    const {actors,camera}=evaluatePerformance(view,n);
    const guest=actors.find(a=>a.id==='player')!;
    assert.ok(Math.abs((guest.x-camera.x)*camera.z-640)<2 && camera.z===3.4);
  }
});

test('stung holds the breath after the single final fee',async t=>{
  const dir=mkdtempSync(join(tmpdir(),'stung-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const root=join(dir,'draft'),lib=join(root,'library');
  execFileSync(process.execPath,['tools/club-study/prepare.mjs',root,'--stung']);
  const film=await compileEpisode(join(root,'episodes/club/episode.yml'),{
    registry:await loadAssetRegistry(lib),plugins:await loadPlugins(lib),
    speechTiming:()=>({durationSec:.55,markers:{}}),
  });
  const last=film.sceneTrack.at(-1)!;
  assert.equal(last.id,'pause_fee');
  assert.equal(Math.round(last.end*24),522);
  assert.match(JSON.stringify(last.performanceTracks),/desperate/);
  assert.doesNotMatch(JSON.stringify(last.performanceTracks),/sniff|gasp/);
  const face=JSON.parse(readFileSync(join(lib,'figure/athlete_a/artwork.json'),'utf8')).views.front;
  assert.match(face.emotionMouths.desperate,/puffed-cheeks[^]*#b8ebf4/);
});

test('cork adds one softer landing after the two strikes only when requested',async t=>{
  const dir=mkdtempSync(join(tmpdir(),'club-cork-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const root=join(dir,'draft'),lib=join(root,'library');
  execFileSync(process.execPath,['tools/club-study/prepare.mjs',root,'--cork']);
  const file=join(root,'episodes/club/episode.yml');
  const opts={registry:await loadAssetRegistry(lib),plugins:await loadPlugins(lib),
    speechTiming:()=>({durationSec:.55,markers:{}})};
  const film=await compileEpisode(file,opts);
  const flight=film.sceneTrack[0]!.motor!.props.shuttle!;
  const rest=flight.findIndex((p,i)=>i>0&&flight[i-1]!.falling&&!p.falling);
  const taps=film.performanceTracks.flatMap(track=>track.events.flatMap(e=>
    e.kind==='call'?(e.tracks as {events:{cue?:string,at:number,gain:number}[]}[]??[]).flatMap(tr=>
      tr.events.filter(x=>x.cue?.startsWith('shuttle-')).map(x=>({...x,frame:Math.round((e.start+x.at)*24)}))):[]));
  assert.deepEqual(taps.map(x=>x.cue),['shuttle-hit','shuttle-hit','shuttle-land']);
  assert.equal(taps[2]!.frame,rest);
  assert.ok(rest>taps[1]!.frame && taps[2]!.gain<taps[1]!.gain);
  assert.ok(readFileSync(join(lib,'sound/cues/shuttle-land.wav')).length>44);
  writeFileSync(file,readFileSync(file,"utf8").replace("shuttle, {landing: true}","shuttle"));
  const original=await compileEpisode(file,opts);
  assert.doesNotMatch(JSON.stringify(original.performanceTracks),/shuttle-land/);
  assert.deepEqual(original.sceneTrack[0]!.motor,film.sceneTrack[0]!.motor);
});

test('paired racket accents mark baked hits only, without changing the rally',async t=>{
  const dir=mkdtempSync(join(tmpdir(),'club-pair-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const root=join(dir,'draft'),lib=join(root,'library');
  execFileSync(process.execPath,['tools/club-study/prepare.mjs',root,'--pair']);
  const file=join(root,'episodes/club/episode.yml');
  const opts={registry:await loadAssetRegistry(lib),plugins:await loadPlugins(lib),
    speechTiming:()=>({durationSec:.55,markers:{}})};
  const film=await compileEpisode(file,opts);
  const mark=(source:typeof film,n:number)=>evaluatePerformance({...source,version:1,timebase:'seconds',
    duration:source.totalDuration,total:source.totalDuration,video:{width:1280,height:720,fps:24}},n)
    .props.find(p=>p.id==='shuttle')!.returnMark;
  for(const hit of [42,53]){
    const point=film.sceneTrack[0]!.motor!.props.shuttle![hit]!;
    for(const n of [0,1,2]) assert.deepEqual(mark(film,hit+n),{x:point.x,y:point.y,age:n/24});
  }
  for(const n of [41,45,52,56,74,80]) assert.equal(mark(film,n),undefined);
  writeFileSync(file,readFileSync(file,'utf8').replace(', serveAccent: true',''));
  const base=await compileEpisode(file,opts);
  assert.deepEqual(film.sceneTrack[0]!.motor,base.sceneTrack[0]!.motor);
  assert.equal(mark(base,42),undefined);
  assert.deepEqual(mark(base,53),mark(film,53));
});

test('serve insert establishes possession, releases the frame before contact and preserves both hits',async t=>{
  const dir=mkdtempSync(join(tmpdir(),'club-server-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const root=join(dir,'draft'),lib=join(root,'library');
  execFileSync(process.execPath,['tools/club-study/prepare.mjs',root,'--server']);
  const file=join(root,'episodes/club/episode.yml');
  const film=await compileEpisode(file,{registry:await loadAssetRegistry(lib),plugins:await loadPlugins(lib),
    speechTiming:()=>({durationSec:.55,markers:{}})});
  const view={...film,locationScenes:{},version:1,timebase:'seconds',duration:film.totalDuration,
    total:film.totalDuration,video:{width:1280,height:720,fps:24}} as const;
  const at=(n:number)=>evaluatePerformance(view,n);
  for(const n of [0,13,25]){
    const {camera,props}=at(n),ball=props.find(p=>p.id==='shuttle')!;
    assert.ok(camera.z>=2);
    assert.ok(Math.abs((ball.x-camera.x)*camera.z-640)<160);
    assert.ok((ball.y-camera.y)*camera.z<470);
  }
  const wide=at(27).camera;
  assert.equal(wide.z,1.06);
  assert.ok(wide.x<570,'leave room on the receiver side');
  for(const n of [27,41,42,53,64,74,78]){
    const {camera,props}=at(n),ball=props.find(p=>p.id==='shuttle')!;
    assert.equal(camera.z,wide.z);
    assert.equal(camera.x,wide.x);
    assert.ok((ball.x-camera.x)*camera.z>100 && (ball.x-camera.x)*camera.z<1180);
  }
  assert.ok(at(80).camera.z>3);
  assert.deepEqual(film.sceneTrack[0]!.motor!.events!.filter(e=>e.kind==='projectile.struck').map(e=>Math.round(e.at*24)),[42,53]);
});
