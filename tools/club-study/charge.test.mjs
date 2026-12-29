import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {test} from 'node:test';
import {compileEpisode,loadAssetRegistry,loadPlugins} from '../../packages/core/src/index.ts';
import {installCharge} from './charge.mjs';

test('pause fee follows the frozen meter hold with one till cue and a readable receipt',async t=>{
  const dir=mkdtempSync(join(tmpdir(),'club-charge-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const root=join(dir,'draft');
  execFileSync(process.execPath,['tools/club-study/prepare.mjs',root],{cwd:process.cwd()});
  installCharge(root);

  const script=join(root,'episodes/club/episode.yml');
  const yaml=readFileSync(script,'utf8');
  assert.match(yaml,/  - id: freeze[\s\S]*?location: meter[\s\S]*?  - id: pause_fee\n    location: pause_fee/);
  const svg=readFileSync(join(root,'library/set/tea_pause_fee/scene.svg'),'utf8');
  assert.match(svg,/y="228">呼吸费[\s\S]*¥ 147[\s\S]*y="380">暂停费[\s\S]*\+ ¥ 49[\s\S]*y="610">已扣款/);
  assert.match(svg,/已扣款[\s\S]*¥ 196/);
  assert.doesNotMatch(svg,/闻香|倒吸凉气/);

  const film=await compileEpisode(script,{
    registry:await loadAssetRegistry(join(root,'library')),
    plugins:await loadPlugins(join(root,'library')),
    speechTiming:({text})=>({durationSec:text.length*.5,markers:{}}),
  });
  assert.deepEqual(film.sceneTrack.slice(-2).map(scene=>scene.id),['freeze','pause_fee']);
  const final=film.sceneTrack.at(-1);
  assert.equal(final.location,'pause_fee');
  const sounds=film.performanceTracks.flatMap(track=>track.events.flatMap(event=>
    event.kind==='call' && event.start>=final.start && event.start<final.end
      ? (event.tracks??[]).filter(inner=>inner.kind==='sfx').flatMap(inner=>inner.events.map(item=>item.cue)) : []));
  assert.deepEqual(sounds,['till']);
});

test('cheer answers the upswing before the original encore without another breath',t=>{
  const dir=mkdtempSync(join(tmpdir(),'club-cheer-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const script=flag=>{
    const root=join(dir,flag);
    execFileSync(process.execPath,['tools/club-study/prepare.mjs',root,flag]);
    return readFileSync(join(root,'episodes/club/episode.yml'),'utf8');
  };
  const original=script('--oblique');
  const cheer=script('--cheer');
  const beat="      - player: '…'\n";
  const answer="      - player: '{...action.raise_hand(player), mode: \"nonblock\"}…'\n";
  assert.ok(original.includes(beat.repeat(3)));
  assert.equal(cheer,original.replace(beat.repeat(3),beat+answer+beat).replaceAll("action.raise_hand(player)", "action.raise_hand(player, {sweep: true})"));
});

test('takeaway changes only the last charge card, keeping the breath hold and reaction',t=>{
  const dir=mkdtempSync(join(tmpdir(),'club-takeaway-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const read=(flag)=>{
    const root=join(dir,flag);
    execFileSync(process.execPath,['tools/club-study/prepare.mjs',root,flag]);
    return ['episodes/club/episode.yml','library/set/tea_stopped/manifest.json','library/set/tea_stopped/scene.svg']
      .map(file=>readFileSync(join(root,file),'utf8'));
  };
  const [script,set,art]=read('--cork');
  const [next,config,revised]=read('--takeaway');
  assert.equal(next,script);
  assert.equal(config,set);
  assert.match(revised,/空气打包费/);
  assert.equal(revised,art.replace('font-size="20" fill="#fff3d4">暂停费','font-size="17" fill="#fff3d4">空气打包费'));
});

test('savor keeps the boast off the two sniffs and delivers it before the first bill',t=>{
  const dir=mkdtempSync(join(tmpdir(),'club-savor-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const root=join(dir,'draft');
  execFileSync(process.execPath,['tools/club-study/prepare.mjs',root,'--savor']);
  const front=JSON.parse(readFileSync(join(root,'library/figure/athlete_a/artwork.json'))).views.front;
  assert.doesNotMatch(front.expressions.relief,/花了0元/);
  assert.match(front.expressions.proud,/花了0元/);
  assert.notEqual(front.emotionMouths.proud,front.emotionMouths.relief);
  const script=readFileSync(join(root,'episodes/club/episode.yml'),'utf8');
  assert.match(script,/sound\.sniff\(player\).*emotion\.relief\(player\).*…'\n +- player: '.*emotion\.proud\(player\).*…'\n  - id: bill/);
  assert.match(script,/sound\.shuttle\(shuttle, \{landing: true\}\)/);
});
