import assert from 'node:assert/strict';
import {test} from 'node:test';
import {mkdtempSync,rmSync,writeFileSync,existsSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {verifyTakes} from '../prepare-screening-d.mjs';

test('the D archive pins the index before trusting names and checks even the replacement request',t=>{
  const dir=mkdtempSync(join(tmpdir(),'d-input-'));
  t.after(()=>rmSync(dir,{force:true,recursive:true}));
  const name='yaml-loophole.5.1.wav';
  const sha=s=>createHash('sha256').update(s).digest('hex');
  const index=sha('first')+'  '+name+'\n';
  writeFileSync(join(dir,'SHA256SUMS'),index);
  writeFileSync(join(dir,name),'first');
  verifyTakes(dir,sha(index));
  writeFileSync(join(dir,name),'changed');
  assert.throws(()=>verifyTakes(dir,sha(index)),/yaml-loophole.5.1.wav/);
  const root=join(dir,'new');
  const r=spawnSync(process.execPath,['tools/prepare-screening-d.mjs',root,dir],{encoding:'utf8'});
  assert.notEqual(r.status,0);
  assert.match(r.stderr,/Screening D.*SHA256SUMS/);
  assert.equal(existsSync(root),false);
  for(const flag of ['--edition-f','--edition-g','--edition-h','--edition-i','--edition-j','--edition-k']){
    const f=spawnSync(process.execPath,['tools/prepare-screening-d.mjs',flag,root,dir],{encoding:'utf8'});
    assert.match(f.stderr,/Screening D.*SHA256SUMS/);
  }
  assert.equal(existsSync(root),false);
});

test('re-running setup refuses to replace an edited project',t=>{
  const dir=mkdtempSync(join(tmpdir(),'d-preserve-'));
  t.after(()=>rmSync(dir,{force:true,recursive:true}));
  const r=spawnSync(process.execPath,['tools/prepare-screening-d.mjs',dir,join(dir,'missing')],{encoding:'utf8'});
  assert.notEqual(r.status,0);
  assert.match(r.stderr,/preserve existing projects/);
});

test('a late failure publishes nothing and the same destination can be retried',async t=>{
  const {assembleScreening}=await import('../prepare-screening-d.mjs');
  const {mkdirSync,readdirSync,readFileSync,symlinkSync}=await import('node:fs');
  const dir=mkdtempSync(join(tmpdir(),'screening retry '));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const dest=join(dir,'edition I'),original=join(dir,'source');
  mkdirSync(original);
  writeFileSync(join(original,'keep'),'protected');
  assert.throws(()=>assembleScreening(dest,root=>{
    writeFileSync(join(root,'partial'),'incomplete');
    symlinkSync(original,join(root,'link'),'junction');
    throw Error('failed on fourth project');
  }),/failed on fourth/);
  assert.deepEqual(readdirSync(dir),['source']);
  assert.equal(readFileSync(join(original,'keep'),'utf8'),'protected');
  assembleScreening(dest,root=>writeFileSync(join(root,'ready'),'done'));
  assert.equal(readFileSync(join(dest,'ready'),'utf8'),'done');
  const other=join(dir,'other');
  assert.throws(()=>assembleScreening(other,()=>writeFileSync(other,'edited')),/preserve existing/);
  assert.equal(readFileSync(other,'utf8'),'edited');
  assert.deepEqual(readdirSync(dir).sort(),['edition I','other','source']);
});

test('missing recordings explain how to supply a relocated bundle',()=>{
  assert.throws(()=>verifyTakes('/missing/bundle'),/SHA256SUMS.*NEW_ROOT.*TAKES/);
});

test('register source errors identify the original before project assembly',async t=>{
  const {verifyPayrollArchive}=await import('../payroll-study/archive.mjs');
  const dir=mkdtempSync(join(tmpdir(),'register-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const film=join(dir,'source.mp4');
  for(const changed of [false,true]){
    if(changed)writeFileSync(film,'rerender');
    assert.throws(()=>verifyPayrollArchive(film),/source.mp4.*59247a58/);
  }
});
