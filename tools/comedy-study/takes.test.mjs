import test from 'node:test';
import assert from 'node:assert/strict';
import {parse} from "yaml";
import {readFileSync,cpSync,existsSync,mkdirSync,mkdtempSync,rmSync,symlinkSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {spawnSync,execFileSync} from 'node:child_process';
import {repo} from '../stage-study.mjs';

test('voiced studies report all unavailable takes before staging and accept a retry', t=>{
  const dir=mkdtempSync(join(tmpdir(),'takes-')),source=join(dir,'source'),draft=join(dir,'draft');
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const tools=join(source,'tools');
  mkdirSync(tools,{recursive:true});
  cpSync(join(repo,'tools/comedy-study'),join(tools,'comedy-study'),{recursive:true});
  cpSync(join(repo,'tools/stage-study.mjs'),join(tools,'stage-study.mjs'));
  cpSync(join(repo,'tools/audio-qa/generate-cues.mjs'),join(source,'tools/audio-qa/generate-cues.mjs'));
  symlinkSync(join(repo,'node_modules'),join(source,'node_modules'),'junction');
  const run=variant=>spawnSync(process.execPath,[join(tools,'comedy-study/prepare.mjs'),draft,variant],{encoding:'utf8'});
  for(const [variant,name,last] of [['--cast','loophole',4],['--voices','loophole',4],['--resale','props',2]]){
    const r=run(variant);
    assert.notEqual(r.status,0);
    assert.ok(r.stderr.includes('yaml-'+name+'.0.0.wav'),r.stderr);
    assert.ok(r.stderr.includes('yaml-'+name+'.'+last+'.0.wav'));
    assert.equal(existsSync(draft),false);
  }
  const audio=join(source,'episodes/showcase-props/audio');
  mkdirSync(audio,{recursive:true});
  const wav=i=>join(audio,'yaml-props.'+i+'.0.wav');
  writeFileSync(wav(0),'corrupt');
  assert.match(run('--resale').stderr,/yaml-props\.0\.0\.wav/);
  assert.equal(existsSync(draft),false);
  for(const item of ['library','anim.config.json'])cpSync(join(repo,item),join(source,item),{recursive:true});
  execFileSync('ffmpeg',['-v','error','-y','-f','lavfi','-i','sine=duration=0.25',wav(0)]);
  for(const i of [1,2])cpSync(wav(0),wav(i));
  const retry=run('--resale');
  assert.equal(retry.status,0,retry.stderr);
  assert.ok(existsSync(join(draft,'episodes/resale/audio/yaml-props.4.0.wav')));
  assert.deepEqual(readFileSync(join(draft,"episodes/resale/audio/yaml-props.3.0.wav")),readFileSync(wav(1)));
  const read = path => parse(readFileSync(path,'utf8'));
  const story = read(join(draft,'episodes/resale/episode.yml'));
  assert.equal(story.actors.lin.captionName,"红衣人");
  assert.equal(story.actors.awei.captionName,"店员");
  const base = read(new URL('../../episodes/showcase-props/episode.yml',import.meta.url));
  assert.equal(story.scenes[0].objects.thermos,'held-by(awei)');
  assert.match(story.scenes[0].script[1].awei,/movement\.to.*prop\.release/);
  const actions = story.scenes[0].script.slice(2).map(line => Object.fromEntries(
    Object.entries(line).map(([actor,text]) => [actor,text.replace(/camera\.cut\([^)]*\), /,'')])));
  assert.match(story.scenes[0].script[3].lin,/camera\.cut\(lin, 1\.24\)/);
  const original=base.scenes[0].script;
  assert.deepEqual(actions.slice(0,2),original.slice(0,2));
  assert.equal(actions[2].awei,original[2].awei.replace('prop.putdown(awei, thermos)','...prop.putdown(awei, thermos), settle: 1'));
  assert.match(story.scenes[1].script[0].awei,/sound\.till\(\)/);
  assert.match(story.scenes[2].script[0].lin,/sound\.double_take/);
  assert.match(story.scenes[2].script[0].lin,/action.blink.*emotion.embarrassed/);
  const expressions=read(join(draft,"library/figure/finder/artwork.json")).views.front.expressions;
  assert.match(expressions.embarrassed,/进货价 ¥0/);
  assert.match(expressions.embarrassed,/你掉的[\s\S]*你还卖？/);
  assert.doesNotMatch(expressions.embarrassed,/金牌供货商/);
  assert.match(expressions.embarrassed,/data-reaction="cold-sweat"/);
  assert.match(expressions.embarrassed,/data-reaction="me"/);
  assert.doesNotMatch(expressions.shock,/data-reaction="me"/);
  const finder=JSON.parse(readFileSync(join(draft,"library/figure/finder/artwork.json"))).views.front;
  assert.match(finder.emotionMouths.embarrassed,/data-reaction="wince"/);
  assert.doesNotMatch(finder.expressions.shock,/cold-sweat/);
  assert.doesNotMatch(expressions.shock,/进货价 ¥0/);
  const owner = JSON.parse(readFileSync(join(draft,'library/figure/lin_b_draft/artwork.json'),'utf8'));
  assert.match(owner.views.front.parts.head,/shop-cap/);
  assert.match(owner.views.front.parts.torso,/#fff0cb/);
  assert.equal(story.scenes[1].location,'stock');
  assert.match(readFileSync(join(draft,'library/set/resale_stock/scene.svg'),'utf8'),/现捡现卖/);
});

test('handoff shaping keeps the lead-in and waits six frames before the reply',async t=>{
  const {shapeHandoff}=await import('./resale.mjs');
  const dir=mkdtempSync(join(tmpdir(),'handoff-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const src=join(dir,'in.wav'),out=join(dir,'out.wav');
  execFileSync('ffmpeg',['-v','error','-f','lavfi','-i','sine=f=200:r=44100:d=0.25',
    '-af','atrim=end_sample=10929',src]);
  shapeHandoff(src,out);
  const bytes=execFileSync('ffmpeg',['-v','error','-i',out,'-f','s16le','-']);
  assert.equal(bytes.length,(10929+11025)*2);
  shapeHandoff(src,out,true);
  const raised=execFileSync('ffmpeg',['-v','error','-i',out,'-f','s16le','-']);
  assert.equal(raised.length,bytes.length);
  const peak=pcm=>Math.max(...new Int16Array(pcm.buffer,pcm.byteOffset,pcm.length/2));
  assert.ok(Math.abs(20*Math.log10(peak(raised)/peak(bytes))-3)<.05);
  assert.ok(raised.subarray(10929*2).every(b=>b===0));
  assert.ok(bytes.subarray(10929*2).every(v=>v===0));
  assert.ok(bytes.subarray(0,1800*2).every(v=>v===0));
  const samples=Array.from({length:8500},(_,i)=>bytes.readInt16LE((i+2000)*2));
  const cycles=samples.filter((v,i)=>v>0 && samples[i-1]<=0).length;
  assert.ok(cycles>=45 && cycles<=47);
  assert.ok(Math.abs(Math.max(...samples)-2293)<50);
});

test('recording drafts include the cast and timed reveals without archived episodes', t=>{
  const root=mkdtempSync(join(tmpdir(),'new-cast-'));
  t.after(()=>rmSync(root,{recursive:true,force:true}));
  const source=join(root,'source');
  for(const item of ['tools/comedy-study','tools/stage-study.mjs','anim.config.json','library'])
    cpSync(join(repo,item),join(source,item),{recursive:true});
  cpSync(join(repo,'tools/audio-qa/generate-cues.mjs'),join(source,'tools/audio-qa/generate-cues.mjs'));
  symlinkSync(join(repo,'node_modules'),join(source,'node_modules'),'junction');
  const stamp='library/sound/cues/stamp.wav', music='library/music/cues/ending-cadence.wav';
  rmSync(join(source,'library/sound/cues'),{recursive:true,force:true});
  rmSync(join(source,music),{force:true});
  const custom='library/sound/cues/till.wav';
  mkdirSync(join(source,'library/sound/cues'));
  writeFileSync(join(source,custom),'preserve');
  for(const [variant,slug,actor] of [['--cast','comedy-voices','disciple'],['--resale','resale','finder']]){
    const draft=join(root,slug);
    const result=spawnSync(process.execPath,[join(source,'tools/comedy-study/prepare.mjs'),draft,variant,'--record'],{encoding:'utf8'});
    assert.equal(result.status,0,result.stderr);
    assert.match(result.stdout,/--recording-sheet/);
    for(const cue of [stamp,music]){
      assert.equal(readFileSync(join(draft,cue)).toString('ascii',0,4),'RIFF');
      assert.ok(!existsSync(join(source,cue)));
    }
    assert.equal(readFileSync(join(draft,custom),'utf8'),'preserve');
    const dir=join(draft,'episodes',slug);
    assert.ok(existsSync(join(dir,'voice')));
    assert.ok(!existsSync(join(dir,'audio')));
    assert.ok(!existsSync(join(draft,'episodes/comedy-checkin')));
    assert.ok(existsSync(join(draft,'library/figure',actor,'artwork.json')));
    assert.equal(JSON.parse(readFileSync(join(draft,'anim.config.json'))).tts.speed,1);
    const yaml=readFileSync(join(dir,'episode.yml'),'utf8');
    if(variant==='--cast'){
      assert.match(yaml,/我一晚上，\{camera\.cut\(apprentice, .*zoom: 2\.85.*\}涨了三十年/);
      assert.match(yaml,/每日签到，[\s\S]*stamp: true.*apprentice\.say\("改成每秒/);
      assert.match(yaml,/那……\{.*excited.*\}教为师/);
    }else assert.match(yaml,/captionName: 红衣人/);
  }
});

test('resale opening moves two pauses without moving the handoff or changing voiced samples',async t=>{
  const {paceOpening}=await import('./resale.mjs');
  const dir=mkdtempSync(join(tmpdir(),'opening-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const src=join(dir,'src.wav'),out=join(dir,'out.wav');
  const pcm=Buffer.alloc(124703*2);
  for(const i of [100,55000,110000])pcm.writeInt16LE(i%30000,i*2);
  execFileSync('ffmpeg',['-v','error','-f','s16le','-ar','44100','-ac','1','-i','-',src],{input:pcm});
  paceOpening(src,out);
  const result=execFileSync('ffmpeg',['-v','error','-i',out,'-f','s16le','-']);
  const expected=Buffer.alloc(pcm.length);
  for(const [i,shift] of [[100,14553],[55000,3087],[110000,-5733]])
    expected.writeInt16LE(i%30000,(i+shift)*2);
  assert.ok(result.equals(expected));
});

test('archived cast and counter use only verified external takes, without copying old episodes',async t=>{
  const {createHash}=await import('node:crypto');
  const root=mkdtempSync(join(tmpdir(),'archive-')),source=join(root,'source'),archive=join(root,'takes');
  t.after(()=>rmSync(root,{recursive:true,force:true}));
  for(const file of ['library','anim.config.json','tools/comedy-study','tools/stage-study.mjs',
    'tools/audio-qa/generate-cues.mjs','episodes/comedy-checkin/episode.yml'])
    cpSync(join(repo,file),join(source,file),{recursive:true});
  symlinkSync(join(repo,'node_modules'),join(source,'node_modules'),'junction');
  mkdirSync(archive);
  const data=readFileSync(join(repo,'library/sound/cues/stamp.wav'));
  const hash=createHash('sha256').update(data).digest('hex');
  const sums=[];
  for(const [scene,count] of [['loophole',5],['props',3]])for(let i=0;i<count;i++){
    const name='yaml-'+scene+'.'+i+'.0.wav';
    writeFileSync(join(archive,name),data);
    sums.push(hash+'  '+name);
  }
  writeFileSync(join(archive,'SHA256SUMS'),sums.join('\n')+'\n');
  const run=(variant,dir)=>spawnSync(process.execPath,[join(source,'tools/comedy-study/prepare.mjs'),
    dir,variant,'--takes',archive],{encoding:'utf8'});
  const first=join(archive,'yaml-loophole.0.0.wav');
  writeFileSync(first,Buffer.concat([data,Buffer.from('x')]));
  const draft=join(root,'--cast');
  assert.match(run('--cast',draft).stderr,/checksum.*yaml-loophole\.0\.0\.wav/i);
  assert.ok(!existsSync(draft));
  const last=join(archive,'yaml-loophole.4.0.wav');
  rmSync(last);
  const missing=run('--cast',draft);
  assert.match(missing.stderr,/checksum.*yaml-loophole\.0\.0\.wav[\s\S]*yaml-loophole\.4\.0\.wav/i);
  assert.ok(!existsSync(draft));
  writeFileSync(last,data);
  writeFileSync(first,data);
  for(const [variant,slug] of [['--cast','comedy-voices'],['--resale','resale']]){
    const dir=join(root,variant);
    const result=run(variant,dir);
    assert.equal(result.status,0,result.stderr);
    assert.ok(existsSync(join(dir,'episodes',slug,'episode.yml')));
    assert.ok(!existsSync(join(dir,'episodes/comedy-checkin')));
  }
});
