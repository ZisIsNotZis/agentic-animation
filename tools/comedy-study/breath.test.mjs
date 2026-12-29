import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {generateCues} from '../audio-qa/generate-cues.mjs';

test('tea breath cues keep two nasal pulls and a separate swelling gasp',t=>{
  const dir=mkdtempSync(join(tmpdir(),'breath-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  generateCues(dir);
  function cue(name,ms){
    const wav=readFileSync(join(dir,'library/sound/cues',name+'.wav'));
    assert.equal(wav.readUInt32LE(24),48000);
    assert.equal(wav.length,44+ms*96);
    const samples=Array.from({length:ms*48},(_,i)=>wav.readInt16LE(44+2*i)/32768);
    assert.ok(samples.every(s=>Math.abs(s)<.9));
    return (a,b)=>Math.sqrt(samples.slice(a*48,b*48).reduce((power,s)=>power+s*s,0)/((b-a)*48));
  }
  const sniff=cue('sniff',550),gasp=cue('gasp',460);
  assert.equal(sniff(190,250),0);
  assert.ok(sniff(50,140)>.05 && sniff(300,400)>sniff(50,140));
  assert.ok(gasp(120,210)>2*gasp(0,50),'let the inhalation build as the mouth opens');
  assert.ok(gasp(120,210)>.08 && gasp(420,460)<.03);
});
