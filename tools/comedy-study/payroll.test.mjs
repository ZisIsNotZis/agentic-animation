import {test} from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtempSync,readFileSync,rmSync,readdirSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {parse} from 'yaml';

test('payroll stages four clean dialogue clips or an empty recording directory',t=>{
  const root=mkdtempSync(join(tmpdir(),'payroll-'));
  t.after(()=>rmSync(root,{recursive:true,force:true}));
  for(const mode of ['--record','--archive']){
    const draft=join(root,mode);
    execFileSync(process.execPath,['tools/payroll-study/prepare.mjs',draft,mode]);
    const episode=join(draft,'episodes/payroll');
    if(mode==="--record")assert.equal(JSON.parse(readFileSync(join(draft,"anim.config.json"))).tts.speed,1);
    const script=parse(readFileSync(join(episode,'episode.yml'),'utf8')).scenes[0].script;
    const lines=script.flatMap((row,i)=>/[。！]$/.test(Object.values(row)[0])?[`yaml-audit.${i}.0.wav`]:[]);
    assert.equal(lines.length,4);
    assert.deepEqual(readdirSync(join(episode,mode==='--archive'?'audio':'voice')).sort(),mode==='--archive'?lines:[]);
  }
});

test('unexpected voice source options fail before creating a project',t=>{
  const root=mkdtempSync(join(tmpdir(),'payroll-mode-'));
  t.after(()=>rmSync(root,{recursive:true,force:true}));
  assert.throws(()=>execFileSync(process.execPath,['tools/payroll-study/prepare.mjs',join(root,'film'),'--typo'],{stdio:'pipe'}),/Choose --archive or --record/);
  assert.deepEqual(readdirSync(root),[]);
});
