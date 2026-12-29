import {test} from 'node:test';
import assert from 'node:assert/strict';
import {evaluatePerformance} from '../src/performance/evaluate';
import {detectPropDiscontinuities} from '../src/performance/teleports';
import type {PerformanceManifest} from '../src/performance/types';

function cut(): PerformanceManifest {
  const scene = (start:number,positions:number[],first:boolean) => ({
    start,end:start+.3,staging:{actors:first?{hero:{},extra:{}}:{hero:{}},objects:first?{cup:{},spare:{}}:{cup:{}}},
    motor:{actors:{hero:positions.map(x=>({x,lean:0,facing:1,walk:0}))},
      props:{cup:positions.map(x=>({x,y:600}))}},
  });
  return {
    video:{width:1280,height:720,fps:10},durationInFrames:6,
    actors:['hero','extra'].map(id=>({id,placement:{at:[500,650],scale:.6}})),
    props:['cup','spare'].map(id=>({id,x:400,y:600,size:[80,80]})),
    sceneTrack:[scene(0,[400,410,420,430],true),scene(.3,[850,860,950],false)],
  } as unknown as PerformanceManifest;
}

test('a short scene ends at the cut for both bodies and props, even with a terminal sample',()=>{
  const before=evaluatePerformance(cut(),2);
  const after=evaluatePerformance(cut(),3);
  assert.equal(before.actors[0]!.x,420);
  assert.equal(after.actors[0]!.x,850);
  assert.equal(after.props[0]!.x,850);
  assert.deepEqual(after.actors.map(a=>a.id),['hero']);
  assert.deepEqual(after.props.map(p=>p.id),['cup']);
});

test('a cut clears motion history but the next in-shot jump is still reported',()=>{
  const warnings=detectPropDiscontinuities(cut());
  assert.deepEqual(warnings.filter(w=>w.id==='cup').map(w=>w.frame),[5]);
});

test('a fractional final scene holds its baked endpoint through the last presentation frame',()=>{
  const manifest=cut();
  manifest.durationInFrames=7;
  const last=evaluatePerformance(manifest,6);
  assert.equal(last.actors[0]!.x,950);
  assert.equal(last.props[0]!.x,950);
});
