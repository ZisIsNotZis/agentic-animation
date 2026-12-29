import {evaluatePerformance} from '../src/performance/evaluate';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,writeFileSync,rmSync,readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {compileEpisode,loadAssetRegistry,loadPlugins} from '../../core/src/index';

test('rally taps follow actual strikes and disappear on a missed return',async t=>{
  const dir=mkdtempSync(join(tmpdir(),'rally-study-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const root=join(dir,'draft'),lib=join(root,'library');
  execFileSync(process.execPath,['tools/rally-study/prepare.mjs',root]);
  const file=join(root,'episodes/rally/episode.yml');
  const options={speechTiming:()=>({durationSec:.55,markers:{}}),registry:await loadAssetRegistry(lib),plugins:await loadPlugins(lib)};
  const returner=JSON.parse(readFileSync(join(lib,'figure/returner/artwork.json'),'utf8'));
  const hands=returner.views.front.hands;
  for(const svg of Object.values(hands.r)) assert.match(String(svg),/glove-cuff/);
  assert.doesNotMatch(hands.l.fist,/glove-cuff/);
  const original=readFileSync(file,'utf8');
  // A silent lead-in tests scene-relative motor times. The racket never strikes.
  const staged=original.replace('scenes:',`scenes:
  - id: lead
    location: hall
    actors:
      server:
        facing: left
    script:
      - server: "…"`).replace('{sound.shuttle(shuttle)}','{sound.shuttle(racket)}{sound.shuttle(shuttle)}');
  writeFileSync(file,staged);
  for(const count of [2,1]){
    if(count===1) writeFileSync(file,readFileSync(file,'utf8').replace(/, \{\.\.\.action.push\(receiver.*?\}/,''));
    const film=await compileEpisode(file,options);
    const scene=film.sceneTrack[1]!;
    assert.ok(scene.start>0);
    const strikes=scene.motor!.events!.filter(e=>e.kind==='projectile.struck');
    assert.equal(strikes.length,count);
    const view={...film,version:1,timebase:'seconds',duration:film.totalDuration,
      total:film.totalDuration,video:{width:1280,height:720,fps:24}} as const;
    const plane=(n:number)=>evaluatePerformance(view,Math.round(scene.start*24)+n)
      .props.find(p=>p.id==='shuttle')!.z;
    assert.equal(plane(53),35,'a lone server push cannot lift the free shuttle above the net');
    assert.equal(plane(61),count===2?40:35,'only a two-player exchange moves to the rear plane');
    const mark=(n:number)=>evaluatePerformance(view,Math.round(scene.start*24)+n)
      .props.find(p=>p.id==='shuttle')!.returnMark;
    assert.equal(mark(53),undefined);
    assert.equal(mark(60),undefined);
    if(count===2){
      const base=scene.motor!.props.shuttle![61]!;
      assert.deepEqual(mark(61),{x:base.x,y:base.y,age:0});
      assert.deepEqual(mark(63),{x:base.x,y:base.y,age:2/24});
    }else assert.equal(mark(61),undefined);
    assert.equal(mark(64),undefined);
    const taps=film.performanceTracks.flatMap(track=>track.events.flatMap(e=>
      e.kind==='call'?(e.tracks as {events:{cue?:string,at:number}[]}[]??[]).flatMap(tr=>
        tr.events.filter(item=>item.cue==='shuttle-hit').map(item=>e.start+item.at)):[]));
    assert.deepEqual(taps,strikes.map(s=>scene.start+s.at));
    const source=readFileSync(file,'utf8');
    writeFileSync(file,source.replace('recover: true','recover: true, returnInFront: true'));
    const near=await compileEpisode(file,options);
    writeFileSync(file,source);
    assert.deepEqual(near.sceneTrack[1]!.motor,scene.motor);
    const nearPlane=(n:number)=>evaluatePerformance({...view,...near},Math.round(scene.start*24)+n)
      .props.find(p=>p.id==='shuttle')!.z;
    for(const frame of [53,60,61,111]) assert.equal(nearPlane(frame),plane(frame));
    for(const frame of [66,69,72,75]) {
      if(count===2) assert.ok(nearPlane(frame)>50,`hidden return at ${frame}`);
      else assert.equal(nearPlane(frame),plane(frame));
    }
  }
});

test('an early return cue cannot crowd the pending serve on the training court',async t=>{
  const dir=mkdtempSync(join(tmpdir(),'rally-cue-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const root=join(dir,'draft'),lib=join(root,'library');
  execFileSync(process.execPath,['tools/rally-study/prepare.mjs',root]);
  const file=join(root,'episodes/rally/episode.yml');
  const options={speechTiming:({text}:{text:string})=>({durationSec:text.length*.55,markers:{}}),
    registry:await loadAssetRegistry(lib),plugins:await loadPlugins(lib)};
  const original=readFileSync(file,'utf8');
  const baseline=(await compileEpisode(file,options)).sceneTrack[0]!.motor!;
  writeFileSync(file,original.replace(', {recover: true}',''));
  const control=(await compileEpisode(file,options)).sceneTrack[0]!.motor!;
  assert.deepEqual(baseline.props.shuttle!.slice(0,62),control.props.shuttle!.slice(0,62));
  assert.deepEqual(baseline.events!.slice(0,2),control.events!.slice(0,2));
  assert.equal(control.events![1]!.at,2.547);
  assert.deepEqual(baseline.actors.server!.slice(0,57),control.actors.server!.slice(0,57));
  const push=(actor:string)=>`action.push(${actor}, shuttle, 1.0, 0.16${actor==='server'?', {recover: true}':''})`;
  for(const cue of [1.90,1.96,2,2.04,2.08,2.12,2.16,2.20,2.26,2.32,2.40]){
    // Three pauses consume 1.65 s. The first push blocks only until the
    // other actor's cue. The physical impulse still lasts 0.16 s.
    const [first,second]: [string,string]=cue<2.2?['receiver','server']:['server','receiver'];
    const prep=(Math.min(2.2,cue)-1.65).toFixed(2);
    const gap=Math.abs(2.2-cue).toFixed(2);
    writeFileSync(file,original.split('    script:')[0]+`    script:
      - server: '{sound.shuttle(shuttle)}{pose.orient(server, "left")}{prop.pickup(server, shuttle)}{...pose.orient(receiver, "front"), mode: "block", durationSec: ${prep}}'
      - server: "………"
      - ${first}: "{...${push(first)}, durationSec: ${gap}}"
      - ${second}: "{...${push(second)}, mode: 'nonblock'}………………"
`);
    const film=await compileEpisode(file,options);
    const motor=film.sceneTrack[0]!.motor!;
    for(const [actor,time] of [['receiver',cue],['server',2.2]] as const){
      const track=film.performanceTracks.find(t=>t.subject===actor)!;
      assert.equal(track.events.find(e=>e.kind==='call' && e.call.raw.includes('action.push'))?.start,time);
    }
    assert.deepEqual(motor.diagnostics??[],[],String(cue));
    assert.deepEqual(motor.events![0],baseline.events![0]);
    assert.equal(motor.events![1]?.kind,'projectile.struck');
    assert.deepEqual(motor.props.shuttle!.slice(0,60),baseline.props.shuttle!.slice(0,60));
    const hit=motor.events![1]!;
    const frame=Math.round(hit.at*24);
    const state=evaluatePerformance({...film,version:1,timebase:'seconds',duration:film.totalDuration,
      total:film.totalDuration,video:{width:1280,height:720,fps:24}} as const,frame);
    const rear=state.actors.find(a=>a.id==='receiver')!;
    const ballPlane=state.props.find(p=>p.id==='shuttle')!.z;
    assert.equal(ballPlane,rear.z,`cue ${cue}: skirt behind forearm`);
    assert.ok(ballPlane<45,'net still occludes the shuttle');
    const hand=motor.actors.receiver![frame]!.reach!;
    const ball=motor.props.shuttle![frame]!;
    assert.ok(Math.abs(hand[0]-ball.x)<20, `cue ${cue} misses the cork horizontally`);
    assert.ok(Math.abs(hand[1]-ball.y)<10, `cue ${cue} misses the cork vertically`);
    const server=motor.actors.server!;
    for(let n=frame+1;n<=frame+5;n++){
      assert.ok(Math.abs(server[n]!.x-server[frame+1]!.x)<2,`cue ${cue} drags server at ${n}`);
    }
    // Once the cork leaves the glove, a second apparent touch by the
    // serving hand would make the direction change ambiguous.
    for(let n=frame+2;n<=frame+7;n++){
      const wrist=server[n]!.reach!;
      const cork=motor.props.shuttle![n]!;
      assert.ok(Math.hypot(wrist[0]-cork.x,wrist[1]-cork.y)>35,`cue ${cue} crosses at ${n}`);
    }
    if(cue===2.32){
      assert.deepEqual(motor.events,baseline.events);
      assert.equal(hit.at,2.547);
    }
  }
});

test('a flight strike zone can only narrow an instant projectile body',async ()=>{
  const {PropPlacementSchema}=await import('../../core/src/schemas/libraryMeta');
  const body=[52,12,148,146];
  const placement=(strikeBody:number[],struck='instant')=>({
    base:142,body,kind:'projectile',projectile:{mass:.05,restitution:.5,struck,strikeBody},
  });
  const cork=[84,111,116,145];
  assert.ok(PropPlacementSchema.safeParse(placement(cork)).success);
  for(const bad of [[51,111,116,145],[84,111,116,147],[116,111,84,145],[84,111,116,111]]){
    assert.ok(!PropPlacementSchema.safeParse(placement(bad)).success);
  }
  assert.ok(!PropPlacementSchema.safeParse(placement(cork,'sustained')).success);
  assert.ok(!PropPlacementSchema.safeParse({...placement(cork),body:undefined}).success);
});
