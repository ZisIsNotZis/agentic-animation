import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync, mkdtempSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {parse} from 'yaml';

import {expressiveMaster, thirtyYears} from './master-expression.mjs';
import {costume} from './costume.mjs';

test('the excitement draft changes visible pupils while retaining every physical declaration and other expression',()=>{
  const source=JSON.parse(readFileSync(new URL('../../library/figure/lin_b_draft/artwork.json',import.meta.url),'utf8'));
  const frozen=JSON.stringify(source);
  const draft=expressiveMaster(source);
  for(const [name,view] of Object.entries(draft.views)) {
    const old=source.views[name];
    assert.deepEqual(view.skeleton,old.skeleton,`${name} physical geometry changed`);
    assert.deepEqual(view.parts,old.parts,`${name} body artwork changed`);
    assert.deepEqual(view.mouths,old.mouths,`${name} speech shapes changed`);
    for(const family of Object.keys(old.expressions)) if(family!=='excited') assert.equal(view.expressions[family],old.expressions[family]);
    const pupils=(old.expressions.shock.match(/data-gaze-pupil="true"/g)||[]).length;
    assert.equal((view.expressions.excited.match(/<polygon/g)||[]).length,pupils,`${name} lost pupils instead of replacing them`);
  }
  assert.equal(JSON.stringify(source),frozen,'the production source was mutated');
});

test('bow study keeps every spoken take and clears the hand before the bow', t => {
  const root = mkdtempSync(join(tmpdir(), 'bow-study-'));
  t.after(() => rmSync(root, {recursive:true, force:true}));
  const draft = join(root, 'draft');
  execFileSync(process.execPath, [fileURLToPath(new URL('./prepare.mjs',import.meta.url)), draft, '--bow']);
  const read = path => parse(readFileSync(path, 'utf8'));
  const original = read(new URL('../../episodes/comedy-checkin/episode.yml',import.meta.url));
  const candidate = read(join(draft,'episodes/comedy-checkin/episode.yml'));
  const takes = episode => episode.scenes[0].script.map(line =>
    Object.entries(line).map(([actor, text]) => [actor, text.slice(text.lastIndexOf('}') + 1)]));
  assert.deepEqual(takes(candidate), takes(original));
  const script = candidate.scenes[0].script;
  assert.match(script[4].master, /action\.bow\(master\)/);
  assert.doesNotMatch(script[3].master, /action\.think/);
  assert.equal(candidate.actors.apprentice.use, 'figure/gymnast_b');
});

test('voice study binds recordings by speaker and text across the silent beat', async () => {
  const {planTakes} = await import('./voices.mjs');
  const line = (actor, text) => ({[actor]:text});
  const source = [line('master','不要。'), line('master','教我。'), line('apprentice','好。')];
  const edit = [source[0],line('master','…'),source[1],source[2]];
  assert.deepEqual(planTakes(source,edit),[
    {from:0,to:0,pitch:0.78}, {from:1,to:2,pitch:0.78}, {from:2,to:3,pitch:1},
  ]);
  assert.throws(()=>planTakes(source,[...edit,line('master','再来。')]),/mismatch/);
  assert.throws(()=>planTakes(source,[line('apprentice','不要。'),...edit.slice(1)]),/mismatch/);
});


test('costume study keeps mouths registered and makes the apprentice distinct',async()=>{
  const {costume}=await import('./costume.mjs');
  const source=JSON.parse(readFileSync(new URL('../../library/figure/lin_b_draft/artwork.json',import.meta.url)));
  const master=costume(source,'master'), disciple=costume(source,'apprentice');
  for(const actor of [master,disciple]) {
    assert.deepEqual(actor.views.front.mouths,source.views.front.mouths);
    assert.deepEqual(actor.views.front.skeleton,source.views.front.skeleton);
  }
  assert.deepEqual(master.views.front.expressions,source.views.front.expressions);
  assert.notEqual(master.views.front.parts.head,disciple.views.front.parts.head);
  assert.notEqual(master.views.front.parts.torso,disciple.views.front.parts.torso);
});

test('standalone studies share an offline project without importing another story', async t=>{
  const {stageStudy}=await import('../stage-study.mjs');
  const parent=mkdtempSync(join(tmpdir(),'study-stage-'));
  t.after(()=>rmSync(parent,{recursive:true,force:true}));
  const draft=join(parent,'separate');
  assert.throws(()=>stageStudy(parent,'tea'),/Existing/);
  assert.throws(()=>stageStudy(process.cwd(),'tea'),/outside/);
  execFileSync(process.execPath,[fileURLToPath(new URL('../tea-study/prepare.mjs',import.meta.url)),draft]);
  const figure = name => JSON.parse(readFileSync(join(draft,'library/figure',name,'artwork.json')));
  const guest = figure('tea_visitor'), original = figure('lin_b_draft');
  assert.notEqual(original.views.front.expressions.relief,guest.views.front.expressions.relief);
  for(const view of Object.values(guest.views)) assert.equal(view.expressions.relief,view.eyes.closed);
  assert.deepEqual(guest.views.front.skeleton,original.views.front.skeleton);
  const config=JSON.parse(readFileSync(join(draft,'anim.config.json')));
  assert.equal(config.adapters.tts,'dir');
  assert.equal(config.render.concurrency,1);
  assert.match(readFileSync(join(draft,'episodes/tea/episode.yml'),'utf8'),/action\.pour/);
  assert.throws(()=>stageStudy(draft,'bar'),/Existing/);
});

test('till cue has a latch, a separate bell strike and a fading tail', () => {
  const wav = readFileSync(new URL('../../library/sound/cues/till.wav',import.meta.url));
  const rate = wav.readUInt32LE(24);
  assert.equal(wav.length - 44, rate * .88 * 2);
  function peak(ms) {
    let max = 0;
    for (let i = rate * ms / 1000; i < rate * (ms + 10) / 1000; i++)
      max = Math.max(max, Math.abs(wav.readInt16LE(44 + 2 * i)));
    return max;
  }
  assert.ok(peak(0) > 5 * peak(60));
  assert.ok(peak(80) > 5 * peak(60));
  assert.ok(peak(850) < peak(80) / 30);
});

test('tea stream is audible only during the tilted pour, followed by the visitor reaction', () => {
  const script = parse(readFileSync(new URL('../tea-study/episode.yml',import.meta.url),'utf8')).scenes[0].script;
  assert.match(script[1].host,/sound\.water\(\).*action\.pour/);
  assert.match(script.at(-2).visitor,/camera\.cut\(visitor.*emotion\.relief.*action\.nod/);
  assert.match(script.at(-1)?.visitor ?? "",/emotion\.calm\(visitor\)/);
  const wav = readFileSync(new URL('../../library/sound/cues/water.wav',import.meta.url));
  const rate = wav.readUInt32LE(24);
  function energy(frame) {
    const from = Math.round((frame / 24 - .55) * rate);
    let sum = 0;
    for(let i = from; i < from + rate / 24; i++) sum += wav.readInt16LE(44 + 2*i) ** 2;
    return Math.sqrt(sum / (rate / 24));
  }
  assert.equal(energy(26),0);
  for(let frame = 27; frame < 58; frame++) assert.ok(energy(frame) > 60);
  assert.equal(energy(58),0);
});

test('the master weighs thirty years during the existing silent beat alone', () => {
  const story=parse(readFileSync(new URL('./cast/episode.yml',import.meta.url),'utf8'));
  const script=story.scenes[0].script;
  assert.match(script[4].master,/emotion\.confused\(master\).*nonblock.*}…$/);
  assert.match(script[5].master,/emotion\.excited\(master\)/);
  const original=JSON.parse(readFileSync(new URL('../../library/figure/lin_b_draft/artwork.json',import.meta.url)));
  const master=thirtyYears(costume(original,'master'));
  assert.match(master.views.front.expressions.confused,/thirty-years/);
  assert.match(master.views.front.expressions.confused,/translate\(131 0\) scale\(-1 1\)/);
  delete master.views.front.expressions.confused;
  assert.doesNotMatch(JSON.stringify(master),/thirty-years/);
  assert.doesNotMatch(JSON.stringify(original),/thirty-years/);
});

test('rebuke retains a side glance before the smile without replacing speech mouths', () => {
  const script=parse(readFileSync(new URL('./cast/episode.yml',import.meta.url),'utf8')).scenes[0].script;
  assert.match(script[3].master,/action\.think.*emotion\.skeptical/);
  const source=JSON.parse(readFileSync(new URL('../../library/figure/lin_b_draft/artwork.json',import.meta.url)));
  const view=thirtyYears(source).views.front;
  assert.match(view.expressions.skeptical,/data-gaze-pupil/);
  assert.match(view.expressions.confused,/#d9aa44/);
  assert.notEqual(view.emotionMouths.confused,source.views.front.emotionMouths.confused);
  assert.deepEqual(view.mouths,source.views.front.mouths);
});

test('the disciple answers the second pluck with his opening look', () => {
  const script=parse(readFileSync(new URL('./cast/episode.yml',import.meta.url),'utf8')).scenes[0].script;
  const reaction=script.at(-1).apprentice;
  assert.match(script[0].apprentice,/emotion\.proud/);
  assert.match(reaction,/sound\.double_take\(\).*emotion\.shocked\(apprentice\).*action\.blink\(apprentice\), durationSec: 0\.21}}{.*gaze\.at\(apprentice, master\).*emotion\.proud\(apprentice\)/);
});

test('screening cuts stage the chosen beats in disposable projects',t=>{
  const root=mkdtempSync(join(tmpdir(),'screening-'));
  t.after(()=>rmSync(root,{recursive:true,force:true}));
  const stage=(name,...args)=>{
    const dir=join(root,name);
    const tool=name==='club'?'../club-study/prepare.mjs':'./prepare.mjs';
    execFileSync(process.execPath,[fileURLToPath(new URL(tool,import.meta.url)),dir,...args]);
    return path=>readFileSync(join(dir,path),'utf8');
  };
  for(const cut of ['--trial','--chin']){
    const read=stage(cut,'--cast',cut,'--record');
    const script=parse(read('episodes/comedy-voices/episode.yml')).scenes[0].script;
    const lines=script.map(line=>Object.values(line)[0]);
    const holds=lines.flatMap(line=>[...line.matchAll(/durationSec: (\d)\/24, mode: "block"/g)].map(m=>m[1]));
    assert.deepEqual(holds,['4','2','3']);
    assert.ok(lines.some(line=>line.includes('2/24, mode: "block"}, {...action.mark(')));
    assert.equal(lines.some(line=>line.includes('action.think(master, {chin: true})')),cut==='--chin');
  }
  const stock=stage('resale','--resale','--trial','--record')('library/set/resale_stock/scene.svg');
  assert.match(stock,/捡杯人专享价/);
  assert.match(stock,/只要¥99/);
  const coupon=stage("coupon","--resale","--coupon","--record");
  assert.match(coupon("library/set/resale_stock/scene.svg"),/好心人专享[\s\S]*百元券/);
  const face=coupon("library/figure/finder/artwork.json");
  assert.match(face,/满一亿可用/);
  assert.match(face,/花一亿？/);
  assert.doesNotMatch(face,/进货价|你还卖/);
  const club=stage('club','--trial')('episodes/club/episode.yml');
  assert.match(club,/recover: true, returnInFront: true/);
});

test('a stale or ambiguous study edit leaves the draft untouched',async t=>{
  const {editDraft}=await import('../stage-study.mjs');
  const {writeFileSync}=await import('node:fs');
  const dir=mkdtempSync(join(tmpdir(),'stale-cut-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const file=join(dir,'episode.yml');
  const before='title: test\nscript: [first, repeat, repeat]\n';
  writeFileSync(file,before);
  for(const stale of ['missing','repeat']){
    assert.throws(()=>editDraft(file,[['first','changed'],[stale,'wrong']]),/Expected exactly one/);
    assert.equal(readFileSync(file,'utf8'),before);
  }
});

test('counter foley keeps the reply cut and ties effects to impact and coupon stops',t=>{
  const dir=mkdtempSync(join(tmpdir(),'foley-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const make=cut=>{
    const root=join(dir,cut);
    execFileSync(process.execPath,['tools/comedy-study/prepare.mjs',root,'--resale',cut,'--record']);
    return readFileSync(join(root,'episodes/resale/episode.yml'),'utf8');
  };
  const reply=make('--reply'), foley=make('--foley');
  assert.match(foley,/sound\.steel\(thermos\)/);
  assert.match(foley,/sound\.voucher\(\)/);
  assert.equal(foley.replace('sound.steel','sound.drop').replace('sound.voucher','sound.till'),reply);
  const file=name=>readFileSync(join(dir,'--foley/library/sound',name));
  assert.match(file('steel/index.js').toString(),/onDrop:prop.id/);
  assert.match(file('voucher/index.js').toString(),/at:0.32.*till/);
  assert.equal(file('cues/steel.wav').toString('ascii',0,4),'RIFF');
});
