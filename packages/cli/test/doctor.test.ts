import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,writeFileSync,mkdirSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {loadConfig} from '@anim/core';
import {resolveCorpusRoot} from '../../adapters/corpus-hindu-timeline/src/root';
import corpus from '../../adapters/corpus-hindu-timeline/src/index';
import {corpusCheck} from '../../../tools/doctor-checks/index';
import {adapterReadiness} from '../src/commands/doctor';

test('no corpus by default, including existing draft placeholders',async t=>{
  const dir=mkdtempSync(join(tmpdir(),'doctor-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const saved=process.env.ANIM_CORPUS_ROOT;
  t.after(()=>{if(saved===undefined) delete process.env.ANIM_CORPUS_ROOT;else process.env.ANIM_CORPUS_ROOT=saved});
  delete process.env.ANIM_CORPUS_ROOT;
  const set=(corpus:string)=>writeFileSync(join(dir,'anim.config.json'),JSON.stringify({paths:{corpus}}));
  const check=()=>corpusCheck(dir,loadConfig(dir).config);
  for(const path of ['', 'ANIM_CORPUS_ROOT_REQUIRED']){
    set(path);
    assert.throws(()=>resolveCorpusRoot(dir),/not configured/);
    assert.equal(check().ok,true);
    assert.match((await corpus.adapter.doctor(dir))[0]!.detail,/disabled/);
  }
  set('missing');
  assert.equal(check().ok,false);
  assert.match((await corpus.adapter.doctor(dir))[0]!.detail,/missing/);
  mkdirSync(join(dir,'local'));
  process.env.ANIM_CORPUS_ROOT='local';
  assert.equal(resolveCorpusRoot(dir),join(dir,'local'));
  assert.equal(check().ok,true);
  const [result]=await corpus.adapter.doctor(dir);
  assert.equal(result!.ok,false);
  assert.ok(result!.detail.includes(join(dir,'local')));
});

test('readiness counts adapters, keeps all findings, and passes the selected root',async()=>{
  const failed={name:'model',detail:'absent',ok:false};
  const seen:string[]=[];
  const report=await adapterReadiness([
    {id:'two probes',async doctor(root?:string){seen.push(root!);return [failed,{...failed,name:'server'}]}},
    {id:'ready',async doctor(){return [{...failed,ok:true}]}},
    {id:'broken',async doctor(){throw new Error('oops')}},
  ],'/selected');
  assert.deepEqual(seen,['/selected']);
  assert.equal(report.notReady,2);
  assert.equal(report.checks.length,4);
  assert.match(report.checks.at(-1)!.detail,/oops/);
});
