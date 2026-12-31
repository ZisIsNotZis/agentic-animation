import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,readdirSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {parse} from 'yaml';

test('the counter and the court share a single customer, bill and coupon',t=>{
  const dir=mkdtempSync(join(tmpdir(),'quota-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const root=join(dir,'film');
  execFileSync(process.execPath,['tools/quota-study/prepare.mjs',root]);
  assert.deepEqual(readdirSync(join(root,'episodes')),['quota']);
  const script=parse(readFileSync(join(root,'episodes/quota/episode.yml'),'utf8'));
  const scenes=script.scenes;
  for(const id of ['pickup','serve','giant_swing','welcome','pause_fee','deal'])
    assert.ok(scenes.find(s=>s.id===id)?.actors.player,id);
  const read=name=>readFileSync(join(root,'library/set',name,'scene.svg'),'utf8');
  assert.match(read('resale_stock'),/满200减100/);
  assert.match(read('tea_stopped'),/合计 ¥196/);
  assert.match(read('final_sale'),/实付 100/);
  assert.match(read('final_sale'),/196.*保温杯 4/s);
  const original=join(dir,'silent');
  execFileSync(process.execPath,['tools/club-study/prepare.mjs',original,'--savor']);
  const k=parse(readFileSync(join(original,'episodes/club/episode.yml'),'utf8'));
  for(const beat of k.scenes){
    const scene=scenes.find(s=>s.id===beat.id);
    if(beat.id==="giant_swing")beat.script.at(-1).player=beat.script.at(-1).player.replace(/……$/, "再来一圈！");
    assert.deepEqual(scene,beat,beat.id);
  }
});
