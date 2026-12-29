import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parse,stringify} from 'yaml';
import {mkdtempSync,rmSync,readFileSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {compileEpisode,loadAssetRegistry,loadPlugins} from '../../core/src/index';
import {evaluatePerformance} from '../src/performance/evaluate';
import type {PerformanceManifest} from '../src/performance/types';

test('resale pickup keeps the cup visible through a knees-out squat',async t=>{
  const dir=mkdtempSync(join(tmpdir(),'resale-study-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const root=join(dir,'draft'),lib=join(root,'library');
  execFileSync(process.execPath,['tools/comedy-study/prepare.mjs',root,'--resale','--record']);
  const path=join(root,'episodes/resale/episode.yml');
  const registry=await loadAssetRegistry(lib),plugins=await loadPlugins(lib);
  const opening=await compileEpisode(path,{
    registry,plugins,
    speechTiming:({statementIndex})=>({durationSec:[.55,.55,2.827732,.497823,1.551905][statementIndex]??.55,markers:{}}),
  });
  const motor=opening.sceneTrack[0]!.motor!;
  assert.deepEqual(motor.diagnostics??[],[]);
  const clerk=motor.actors.awei!, finder=motor.actors.lin!;
  assert.equal(clerk[0]!.holds,'thermos');
  const drop=clerk.findIndex(f=>!f.holds);
  const cup=motor.props.thermos!;
  assert.ok(drop>0 && cup[drop]!.falling);
  const landed=cup.findIndex((f,i)=>i>drop && !f.falling);
  const pickup=finder.findIndex(f=>f.holds==='thermos');
  assert.ok(landed>drop && landed<pickup);
  const impacts=opening.performanceTracks.flatMap(track=>track.events.flatMap(e=>
    e.kind==='call'?(e.tracks as {events:{cue?:string,at:number}[]}[]??[]).flatMap(tr=>
      tr.events.filter(item=>item.cue==='stamp').map(item=>Math.round((e.start+item.at)*24))):[]));
  assert.deepEqual(impacts,[landed], "only the initial drop sounds, not the later placement");
  assert.ok(cup[landed]!.y>cup[drop]!.y+200);
  assert.equal(cup[landed]!.x,cup[pickup-1]!.x);
  const transfer=clerk.findIndex((f,i)=>i>pickup && f.holds==='thermos');
  assert.ok(Math.abs(transfer-(1.1+2.827732)*24)<=1);
  assert.equal(finder[transfer-1]!.holds,'thermos');
  assert.equal(finder[transfer]!.holds,undefined);

  // Keep the original center-placement depth regression independent of the drop.
  const story=parse(readFileSync(path,'utf8'));
  story.scenes[0].objects.thermos='center';
  story.scenes[0].script.splice(0,2);
  writeFileSync(path,stringify(story));
  const film=await compileEpisode(path,{
    registry,plugins,
    speechTiming:({statementIndex})=>({durationSec:[2.827732,.247823,1.551905][statementIndex]??.55,markers:{}}),
  });
  const scene=film.sceneTrack[0]!;
  const manifest={...film,version:1,timebase:"seconds",duration:film.totalDuration,
    total:film.totalDuration,video:{width:1280,height:720,fps:24}} as unknown as PerformanceManifest;
  const plane=(n:number)=>evaluatePerformance(manifest,n).props.find(p=>p.id==='thermos')!.z;
  assert.equal(plane(31),50);
  const frames=scene.motor!.actors.lin!;
  const bind=frames.findIndex(f=>f.holds==='thermos');
  assert.ok(bind>31);
  assert.deepEqual(scene.motor!.diagnostics??[],[]);
  assert.ok(frames.every(f=>Math.abs(f.waist??0)<67));
  assert.ok(scene.motor!.actors.awei!.every(f=>Math.abs(f.waist??0)<25));
  const pose=frames[bind]!.skeletonPose!;
  assert.ok(pose.legR!.lower>100 && pose.legL!.lower< -100);
  const receiver=scene.motor!.actors.awei!;
  const release=receiver.findIndex((f,i)=>i>0 && receiver[i-1]!.holds==="thermos" && !f.holds);
  assert.ok(release>bind);
  for(let n=release;n<frames.length-1;n++) {
    assert.notEqual(receiver[n]!.reachInfluence,undefined);
    assert.equal(plane(n),40,"cup must stay in front of the clerk's withdrawing arm at "+n);
  }
  const end=frames.length-2;
  const last=receiver[end]!;
  const influence=last.reachInfluence;
  delete last.reachInfluence;
  assert.equal(plane(end),35,"finished withdrawal restores staged depth");
  last.reachInfluence=influence;
  const held=receiver[release-1]!;
  delete held.holds;
  assert.equal(plane(release+1),35,"a cue alone is not a placement");
  held.holds="thermos";
  const free=JSON.parse(JSON.stringify(manifest,(key,value)=>
    key==="releaseMode" && value==="place" ? "free" : value));
  assert.equal(evaluatePerformance(free,release).props.find(p=>p.id==="thermos")!.z,35);
  const laterHold=structuredClone(manifest);
  delete laterHold.sceneTrack![0]!.motor!.actors.awei![release-2]!.holds;
  assert.equal(evaluatePerformance(laterHold,release).props.find(p=>p.id==="thermos")!.z,35,
    "an older placement cannot control a subsequent hold");
  const between=structuredClone(manifest);
  Object.assign(between.sceneTrack![0]!.staging!.objects.thermos!,{relation:"between"});
  assert.equal(evaluatePerformance(between,release).props.find(p=>p.id==="thermos")!.z,35);
  assert.equal(evaluatePerformance(between,31).props.find(p=>p.id==="thermos")!.z,35);
});
