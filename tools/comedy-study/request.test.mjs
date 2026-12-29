import {parse} from 'yaml';
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {shapeRequest} from './voices.mjs';

test('request retains both voiced spans, with a pause and a slower second phrase',t=>{
  const dir=mkdtempSync(join(tmpdir(),'request-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const input=join(dir,'in.wav'),output=join(dir,'out.wav');
  execFileSync('ffmpeg',['-v','error','-f','lavfi','-i',
    'aevalsrc=0.1*sin(2*PI*300*t)*(lt(t\\,0.24)+gt(t\\,0.6)):s=44100:d=1.604',input]);
  shapeRequest(input,output);
  const data=execFileSync('ffmpeg',['-v','error','-i',output,'-f','s16le','-']);
  const rms=(start,end)=>{
    let sum=0;
    for(let i=start;i<end;i++)sum+=data.readInt16LE(i*2)**2;
    return Math.sqrt(sum/(end-start));
  };
  assert.ok(Math.abs(data.length/88200-1.837)<.002);
  assert.ok(rms(2000,12000)>1000);
  assert.equal(rms(16000,23000),0);
  assert.ok(rms(28000,79000)>1000);
});

test('the hesitation hides the request without changing a sample',async t=>{
  const {splitRequest}=await import('./voices.mjs');
  const dir=mkdtempSync(join(tmpdir(),'hesitation-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const a=join(dir,'a.wav'),b=join(dir,'b.wav');
  execFileSync('ffmpeg',['-v','error','-f','lavfi','-i','sine=duration=1.837:sample_rate=44100',a]);
  const pcm=path=>execFileSync('ffmpeg',['-v','error','-i',path,'-f','s16le','-']);
  const before=pcm(a);
  const {readFileSync}=await import('node:fs');
  const yaml=readFileSync(new URL('./cast/episode.yml',import.meta.url),'utf8');
  const result=splitRequest(yaml,a,b);
  const script=parse(result).scenes[0].script;
  assert.match(script[5].master,/skeptical\(master\).*}那……\{\{/);
  assert.match(script[5].master,/excited\(master\).*}教为师一下。$/);
  for(const version of [result,splitRequest(yaml)]){
    const line=parse(version).scenes[0].script[5].master;
    assert.match(line,/那……\{\{\.\.\.action\.nod\(master\), mode: "nonblock"\}, \{\.\.\.emotion\.excited\(master\).*\}\}教为师一下。$/);
    assert.equal(line.match(/action\.nod/g)?.length,1);
  }
  assert.equal(pcm(a).length,2*25578);
  assert.deepEqual(Buffer.concat([pcm(a),pcm(b)]),before);
});

test('one daily stamp holds until the seven rapid stamps, preserving both halves of the take',async t=>{
  const {splitLedger}=await import('./voices.mjs');
  const dir=mkdtempSync(join(tmpdir(),'ledger-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const a=join(dir,'a.wav'),b=join(dir,'b.wav');
  execFileSync('ffmpeg',['-v','error','-f','lavfi','-i','sine=duration=2.936:sample_rate=44100',a]);
  const pcm=path=>execFileSync('ffmpeg',['-v','error','-i',path,'-f','s16le','-']);
  const before=pcm(a);
  const {readFileSync}=await import('node:fs');
  const yaml=readFileSync(new URL('./cast/episode.yml',import.meta.url),'utf8');
  const script=parse(splitLedger(yaml,a,b)).scenes[0].script;
  assert.match(script[2].apprentice,/count: 1, stamp: true\}.*\}我把每日签到，\{.*count: 7, intervalSec: 0.16, stamp: true\}.*\}改成每秒签到了。$/);
  assert.equal(pcm(a).length,2*65268);
  assert.deepEqual(Buffer.concat([pcm(a),pcm(b)]),before);
});

test('opening close-up keeps every sample outside the two verified pauses',async t=>{
  const {splitBoast}=await import('./voices.mjs');
  const {readFileSync}=await import('node:fs');
  const dir=mkdtempSync(join(tmpdir(),'boast-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const first=join(dir,'a.wav'),second=join(dir,'b.wav');
  execFileSync('ffmpeg',['-v','error','-f','lavfi','-i','sine=duration=3.34:sample_rate=44100',first]);
  const pcm=file=>execFileSync('ffmpeg',['-v','error','-i',file,'-f','s16le','-']);
  const input=pcm(first);
  const yaml=readFileSync(new URL('./cast/episode.yml',import.meta.url),'utf8');
  const script=parse(splitBoast(yaml,first,second)).scenes[0].script;
  assert.match(script[0].apprentice,/我一晚上，\{camera\.cut\(apprentice, .*\)\}涨了三十年修为！$/);
  const bytes=t=>Math.round(t*44100)*2;
  assert.deepEqual(pcm(first),Buffer.concat([input.subarray(0,bytes(.49)),
    input.subarray(bytes(.73),bytes(1.56)),input.subarray(bytes(1.68),bytes(1.84))]));
  assert.deepEqual(pcm(second),input.subarray(bytes(1.84)));
});

test('the reprimand stretches the accented vowels and keeps its ending',async()=>{
  const {shapeReprimand}=await import('./voices.mjs');
  const source=Float32Array.from({length:48688},(_,i)=>.5*Math.sin(2*Math.PI*300*i/44100));
  const audio=shapeReprimand(source);
  assert.ok(Math.abs(audio.length/44100-1.447)<.002);
  const cycles=t=>{
    const start=Math.round(t*44100);
    let n=0;
    for(let i=start;i<start+4410;i++)if(audio[i]<=0&&audio[i+1]>0)n++;
    return n;
  };
  assert.ok(cycles(.54)<cycles(.84));
  assert.ok(cycles(1.32)>18);
  assert.ok(audio.every(v=>Number.isFinite(v)&&Math.abs(v)<=1));
  assert.ok(shapeReprimand(source.map(x=>x*2)).every(v=>Math.abs(v)<=1));
});
