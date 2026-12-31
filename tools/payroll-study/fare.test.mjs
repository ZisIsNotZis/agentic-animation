import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {parse} from 'yaml';

test('fare stages a full story with three recording roles and a separate final reveal',t=>{
  const dir=mkdtempSync(join(tmpdir(),'fare-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const root=join(dir,'draft');
  execFileSync(process.execPath,['tools/fare-study/prepare.mjs',root]);
  const script=parse(readFileSync(join(root,'episodes/fare/episode.yml'),'utf8'));
  assert.deepEqual(Object.keys(script.actors),['elder','clerk','chief']);
  const location=id=>script.scenes.find(scene=>scene.id===id).location;
  assert.notEqual(location("snore"),location("repeat"));
  assert.notEqual(location("behind"),location("call"));
  const last=script.scenes.at(-1);
  assert.match(last.script.at(-1).chief,/船/);
  for(const scene of script.scenes.slice(0,-1)){
    for(const {chief} of scene.script)if(chief)assert.match(chief,/^\{sound\.rumble\(\)\}…+$/);
  }
  const layersFor=id=>{
    const {use}=script.locations[location(id)];
    return JSON.parse(readFileSync(join(root,'library',use,'manifest.json'))).layers;
  };
  assert.ok(!layersFor('repeat').some(l=>l.id==='reach'));
  assert.ok(!layersFor('behind').some(l=>l.id==='east'));
  const reach=layersFor('snore').find(l=>l.id==='reach');
  assert.equal(reach.offsetX.filter(([,x])=>x===0).length,3);
  const reveal=layersFor('call');
  const motion=id=>reveal.find(l=>l.id===id).offsetX;
  // The eyes must remain hidden through the approach, then the leaves part symmetrically.
  const east=motion('east');
  assert.equal(east[0][1],0);
  assert.deepEqual(motion('west'),east.map(([t,x])=>[t,-x||0]));
  for(const name of ['master','pupil']){
    const hand=motion(name);
    assert.ok(hand.some(([t,x])=>t<=1 && Math.abs(x)<100));
    assert.ok(hand.at(-1)[0]<=east.find(([,x])=>x>=170)[0]);
    assert.ok(Math.abs(hand.at(-1)[1])>800);
  }
  for(const {use} of Object.values(script.locations)){
    const manifest=JSON.parse(readFileSync(join(root,'library',use,'manifest.json')));
    assert.doesNotMatch(readFileSync(join(root,'library',use,manifest.source),'utf8'),/批阅超时|限一刻/);
  }
});

test('fare direction follows the recording sheet across staging edits',async()=>{
  const {verifyDirection}=await import('../fare-study/direction.mjs');
  const dir=mkdtempSync(join(tmpdir(),'fare-lines-'));
  try{
    const root=join(dir,'reading');
    execFileSync(process.execPath,['tools/fare-study/prepare.mjs',root]);
    const sheet=execFileSync('npm',['run','--silent','anim','--','--cwd',root,'check','episodes/fare/episode.yml','--recording-sheet'],{encoding:'utf8'});
    assert.doesNotThrow(()=>verifyDirection(sheet.replaceAll('\n','\r\n')));
    for(const [before,after] of [['二两','三两'],['\tclerk\t','\telder\t'],['yaml-ferry','yaml-port']])
      assert.throws(()=>verifyDirection(sheet.replace(before,after)),/recording sheet/);
  }finally{rmSync(dir,{recursive:true,force:true});}
});
