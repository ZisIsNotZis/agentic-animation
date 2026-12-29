import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {parse} from 'yaml';

test('payroll strike withholds the penalty and debits on the second beat',t=>{
  const dir=mkdtempSync(join(tmpdir(),'payroll-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const root=join(dir,'draft');
  execFileSync(process.execPath,['tools/payroll-study/prepare.mjs',root,'--record','--strike']);
  const story=parse(readFileSync(join(root,'episodes/payroll/episode.yml'),'utf8'));
  const original=parse(readFileSync(new URL('./episode.yml',import.meta.url),'utf8'));
  assert.deepEqual(story.scenes.slice(0,2),original.scenes.slice(0,2));
  assert.deepEqual(story.scenes.at(-1),original.scenes.at(-1));
  const sets=story.scenes.map(s=>readFileSync(join(root,'library',story.locations[s.location].use,'scene.svg'),'utf8'));
  assert.match(sets[0],/考核名册.*限一刻批完/s);
  assert.doesNotMatch(sets[0],/俸/);
  assert.match(sets[2],/长老.*百两/s);
  assert.doesNotMatch(sets[2],/零|批阅超时/);
  assert.match(sets[3],/百两.*零.*长老批阅超时/s);
  assert.equal(story.scenes[2].script[0].elder,'…');
  assert.equal(story.scenes[3].script[0].elder,'{sound.till()}………');
});

test('silver only changes the supervisor head, keeping the student and talking mouth intact',t=>{
  const dir=mkdtempSync(join(tmpdir(),'silver-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const read=(cut)=>{
    const root=join(dir,cut);
    execFileSync(process.execPath,['tools/payroll-study/prepare.mjs',root,'--record',cut]);
    const art=name=>JSON.parse(readFileSync(join(root,'library/figure',name,'artwork.json'))).views.front;
    return {elder:art('supervisor'),clerk:art('lin_b_draft'),script:readFileSync(join(root,'episodes/payroll/episode.yml'),'utf8')};
  };
  const old=read('--strike'),silver=read('--silver');
  const matron=read('--matron');
  assert.match(matron.elder.parts.head,/silver-bun/);
  assert.doesNotMatch(matron.elder.parts.head,/silver-beard/);
  matron.elder.parts.head=old.elder.parts.head;
  assert.deepEqual(matron,old);
  assert.match(silver.elder.parts.head,/id="silver-beard"/);
  assert.doesNotMatch(silver.clerk.parts.head,/silver-beard/);
  silver.elder.parts.head=old.elder.parts.head;
  assert.deepEqual(silver,old);
});

test('enforcement identifies the clerk but withholds the sanction until the crossed page',t=>{
  const dir=mkdtempSync(join(tmpdir(),'enforce-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const root=join(dir,'draft');
  execFileSync(process.execPath,['tools/payroll-study/prepare.mjs',root,'--record','--enforce']);
  const story=parse(readFileSync(join(root,'episodes/payroll/episode.yml'),'utf8'));
  assert.equal(story.actors.clerk.captionName,'执律弟子');
  const sets=story.scenes.map(s=>readFileSync(join(root,'library',story.locations[s.location].use,'scene.svg'),'utf8'));
  assert.match(sets[0],/限一刻批完/);
  assert.doesNotMatch(sets[0]+sets[1],/俸|百两/);
  assert.doesNotMatch(sets[2],/零|停俸/);
  assert.match(sets[3],/长老.*百两.*零.*批阅超时，依规停俸/s);
  assert.match(readFileSync(join(root,'library/figure/supervisor/artwork.json'),'utf8'),/silver-bun/);
});

test('register establishes the deadline and holds both sides of the handoff',t=>{
  const dir=mkdtempSync(join(tmpdir(),'register-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const root=join(dir,'draft');
  execFileSync(process.execPath,['tools/payroll-study/prepare.mjs',root,'--record','--register']);
  const story=parse(readFileSync(join(root,'episodes/payroll/episode.yml'),'utf8'));
  const [intro,audit]=story.scenes;
  assert.equal(intro.id,'deadline');
  const svg=readFileSync(join(root,'library',story.locations[intro.location].use,'scene.svg'),'utf8');
  assert.match(svg,/待批名册[\s\S]*限一刻批完/);
  assert.doesNotMatch(svg,/俸|百两/);
  assert.equal(audit.objects.register,'held-by(elder)');
  assert.match(audit.script[0].elder,/camera.cut\(elder, 1.38\)/);
  assert.match(audit.script[2].elder,/handover\(elder, register, clerk\)/);
  assert.doesNotMatch(audit.script[2].elder,/camera/);
  assert.equal(story.actors.clerk.captionName,'执律弟子');
});

test('the brush crosses the page before the clerk confirms, without revealing the penalty',t=>{
  const dir=mkdtempSync(join(tmpdir(),'payroll-brush-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const root=join(dir,'draft');
  execFileSync(process.execPath,['tools/payroll-study/prepare.mjs',root,'--record','--brush']);
  const story=parse(readFileSync(join(root,'episodes/payroll/episode.yml'),'utf8'));
  assert.deepEqual(story.scenes.map(s=>s.id),['deadline','audit','stroke','answer','approval','allowance','ruling','recoil']);
  assert.match(story.scenes[2].script[0].clerk,/sound\.brush\(\).*…$/);
  assert.match(story.scenes[3].script[0].clerk,/划掉了/);
  const card=key=>readFileSync(join(root,'library',story.locations[key].use,'scene.svg'),'utf8');
  assert.match(card('desk'),/待批名册[\s\S]*长老亲批.*限一刻/);
  assert.doesNotMatch(card('desk'),/俸|百两|超时/);
  assert.match(card('page'),/超时三刻，依规停俸/);
  const set=join(root,'library',story.locations[story.scenes[2].location].use);
  const art=readFileSync(join(set,'scene.svg'),'utf8');
  assert.doesNotMatch(art,/长老|俸|百两|停薪/);
  const layer=JSON.parse(readFileSync(join(set,'manifest.json'))).layers.at(-1);
  assert.ok(layer.foreground&&layer.offsetX[0][1]<0&&layer.offsetX.at(-1)[1]>1920);
  assert.match(art,/id="brush"/);
  assert.ok(readFileSync(join(root,'library/sound/cues/brush.wav')).length>1000);
});

test('nap shows the responsible elder before the handover without naming the penalty',t=>{
  const dir=mkdtempSync(join(tmpdir(),'nap-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const root=join(dir,'draft');
  execFileSync(process.execPath,['tools/payroll-study/prepare.mjs',root,'--record','--nap']);
  const page=readFileSync(join(root,'library/set/deadline/scene.svg'),'utf8');
  assert.match(page,/silver-bun/);
  assert.match(page,/待批名册.*限一刻/s);
  assert.doesNotMatch(page,/俸|两|扣/);
  const story=parse(readFileSync(join(root,'episodes/payroll/episode.yml'),'utf8'));
  assert.equal(story.scenes[1].objects.register,'held-by(elder)');
});
