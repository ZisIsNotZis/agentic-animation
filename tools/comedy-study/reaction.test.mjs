import {svgGroupElement} from "../../packages/core/src/assets/setWorld.ts";
import {execFileSync} from 'node:child_process';
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {parse,stringify} from 'yaml';
import {compileEpisode,loadAssetRegistry,loadPlugins} from '../../packages/core/src/index.ts';
import {evaluatePerformance} from '../../packages/studio/src/performance/evaluate.ts';

test('the second pluck changes the expression during the blink, then the eyes recover',async t=>{
  const dir=mkdtempSync(join(tmpdir(),'reaction-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const path=join(dir,'episode.yml');
  const story=parse(readFileSync(new URL('./cast/episode.yml',import.meta.url),'utf8'));
  // Isolate the last line with the base rig so CI needs no recorded takes.
  story.actors.apprentice.use='figure/lin_b_draft';
  story.scenes[0].script=story.scenes[0].script.slice(-1);
  writeFileSync(path,stringify(story));
  const lib=resolve(import.meta.dirname,'../../library');
  const compiled=await compileEpisode(path,{
    registry:await loadAssetRegistry(lib),plugins:await loadPlugins(lib),
    speechTiming:()=>({durationSec:.55,markers:{}}),
  });
  const film={...compiled,version:1,timebase:'seconds',duration:compiled.totalDuration,
    total:compiled.totalDuration,video:{width:1280,height:720,fps:24}};
  const face=n=>evaluatePerformance(film,n).actors.find(a=>a.id==='apprentice').expression;
  assert.equal(face(0).name,'shocked');
  assert.equal(face(4).name,'shocked');
  assert.equal(face(5).name,'proud');
  assert.ok(face(6).eyeOpen<.2);
  assert.equal(face(12).eyeOpen,1);
  assert.equal(face(19).name,'proud');
});

test('the apprentice raises a hand on the opening call without delaying speech',async t=>{
  const dir=mkdtempSync(join(tmpdir(),'opening-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const path=join(dir,'episode.yml');
  const story=parse(readFileSync(new URL('./cast/episode.yml',import.meta.url),'utf8'));
  story.actors.apprentice.use='figure/lin_b_draft';
  story.scenes[0].script=story.scenes[0].script.slice(0,1);
  writeFileSync(path,stringify(story));
  const lib=resolve(import.meta.dirname,'../../library');
  const film=await compileEpisode(path,{
    registry:await loadAssetRegistry(lib),plugins:await loadPlugins(lib),
    speechTiming:()=>({durationSec:3,markers:{}}),
  });
  const speech=film.performanceTracks.flatMap(t=>t.events).find(e=>e.kind==='speech');
  assert.equal(speech.start,0);
  const arm=film.sceneTrack[0].motor.actors.apprentice;
  assert.ok(arm[24].reach[1]<arm[0].reach[1]-150);
  const rest=arm[0].reach;
  // Bound the elbow snap through the visible lift before the close-up.
  const bend=arm.slice(0,36).map(f=>f.skeletonPose.armR.lower);
  assert.ok(bend.slice(1).every((angle,i)=>Math.abs(angle-bend[i])<18));
  for(const leg of [arm.slice(0,24),arm.slice(24)]) {
    assert.ok(leg.some(f=>f.reach && f.reach[0]>rest[0]+50 && Math.abs(f.reach[1]-rest[1]+150)<40));
  }
  const end=arm.at(-1).reach;
  assert.ok(!end || Math.hypot(end[0]-rest[0],end[1]-rest[1])<2);
});

test('the price slip expression follows the shock and persists after the blink',async t=>{
  const dir=mkdtempSync(join(tmpdir(),'award-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const path=join(dir,'episode.yml');
  const story=parse(readFileSync(new URL('./resale/episode.yml',import.meta.url),'utf8'));
  story.actors.lin.use='figure/lin_b_draft';
  story.scenes=story.scenes.slice(-1);
  delete story.locations.stock;
  writeFileSync(path,stringify(story));
  const lib=resolve(import.meta.dirname,'../../library');
  const compiled=await compileEpisode(path,{
    registry:await loadAssetRegistry(lib),plugins:await loadPlugins(lib),
    speechTiming:()=>({durationSec:1.65,markers:{}}),
  });
  const film={...compiled,version:1,timebase:'seconds',duration:compiled.totalDuration,
    total:compiled.totalDuration,video:{width:1280,height:720,fps:24}};
  const face=n=>evaluatePerformance(film,n).actors.find(a=>a.id==='lin').expression;
  assert.equal(face(4).name,'shocked');
  assert.equal(face(5).name,'embarrassed');
  assert.ok(face(6).eyeOpen<.2);
  assert.equal(face(32).name,'embarrassed');
  assert.equal(face(32).eyeOpen,1);
});

test('caption names follow the speaker without changing speech or unlabelled lines',async t=>{
  const dir=mkdtempSync(join(tmpdir(),'speaker-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const path=join(dir,'episode.yml');
  const story=parse(readFileSync(new URL('./cast/episode.yml',import.meta.url),'utf8'));
  story.actors.apprentice.use='figure/lin_b_draft';
  story.scenes[0].script=[{apprentice:'师父！'},{master:'嗯？'}];
  const lib=resolve(import.meta.dirname,'../../library');
  const options={registry:await loadAssetRegistry(lib),plugins:await loadPlugins(lib),
    speechTiming:()=>({durationSec:1,markers:{}})};
  async function render(){
    writeFileSync(path,stringify(story));
    const film=await compileEpisode(path,options);
    return {...film,version:1,timebase:'seconds',duration:film.totalDuration,
      total:film.totalDuration,video:{width:1280,height:720,fps:24}};
  }
  const plain=await render();
  story.actors.apprentice.captionName='徒弟';
  const labelled=await render();
  assert.deepEqual(labelled.performanceTracks.map(t=>t.events),plain.performanceTracks.map(t=>t.events));
  const cue=(film,n)=>evaluatePerformance(film,n).subtitles[0];
  assert.equal(cue(labelled,5).captionName,'徒弟');
  assert.equal(cue(labelled,5).text,'师父！');
  assert.equal(cue(plain,5).captionName,undefined);
  assert.deepEqual(cue(labelled,26),cue(plain,26));
  for(const name of ['  ','甲\n乙','一二三四五六七']){
    story.actors.apprentice.captionName=name;
    await assert.rejects(render(),/captionName/);
  }
});

test('rapid marks leave the completed ledger on screen before cutting away',async t=>{
  const dir=mkdtempSync(join(tmpdir(),'mark-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const path=join(dir,'episode.yml');
  const story=parse(readFileSync(new URL('./cast/episode.yml',import.meta.url),'utf8'));
  story.actors.apprentice.use='figure/lin_b_draft';
  const lib=resolve(import.meta.dirname,'../../library');
  const options={registry:await loadAssetRegistry(lib),plugins:await loadPlugins(lib),
    speechTiming:()=>({durationSec:1.46,markers:{}})};
  async function marks(extra) {
    story.scenes[0].script=[{apprentice:'{{...action.mark(apprentice, ledger, {count: 7'+extra+'}), mode: "nonblock"}}改成每秒签到了。'}];
    writeFileSync(path,stringify(story));
    const film=await compileEpisode(path,options);
    const tracks=film.performanceTracks.flatMap(t=>t.events.flatMap(e=>e.tracks??[]));
    const taps=tracks.flatMap(t=>t.events.filter(e=>e.cue==='stamp').map(e=>e.at));
    const strokes=tracks.flatMap(t=>t.events.filter(e=>e.operation==='mark').map(e=>e.at));
    assert.equal(strokes.length,7);
    assert.deepEqual(taps,extra.includes('stamp: true') ? strokes : []);
    return n=>evaluatePerformance({...film,version:1,timebase:'seconds',duration:film.totalDuration,
      total:film.totalDuration,video:{width:1280,height:720,fps:24}},n).props.find(p=>p.id==='ledger').marks;
  }
  const normal=await marks('');
  assert.equal(normal(23),5);
  const rapid=await marks(', intervalSec: 0.16, stamp: true');
  assert.equal(rapid(22),6);
  assert.equal(rapid(23),7);
  await assert.rejects(marks(', intervalSec: 0'),/intervalSec/);
});

test('recorded ledger cut waits for both the last stamp and the spoken line',async t=>{
  const {splitLedger}=await import('./voices.mjs');
  const dir=mkdtempSync(join(tmpdir(),'ledger-pace-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const path=join(dir,'episode.yml');
  const story=parse(splitLedger(readFileSync(new URL('./cast/episode.yml',import.meta.url),'utf8')));
  story.actors.apprentice.use='figure/lin_b_draft';
  writeFileSync(path,stringify(story,{lineWidth:0}));
  const lib=resolve(import.meta.dirname,'../../library');
  const options={registry:await loadAssetRegistry(lib),plugins:await loadPlugins(lib)};
  for(const pace of [.83,1.46]){
    const film=await compileEpisode(path,{...options,speechTiming:({text})=>({
      durationSec:text.startsWith('改成')?pace:1,markers:{'action.mark':1},
    })});
    const events=film.performanceTracks.flatMap(t=>t.events);
    const line=events.find(e=>e.text==='改成每秒签到了。');
    const scold=events.find(e=>e.text?.includes('歪门邪道'));
    const marks=events.find(e=>e.call?.path==='action.mark' && e.start===line.start);
    const view={...film,version:1,timebase:'seconds',duration:film.totalDuration,
      total:film.totalDuration,video:{width:1280,height:720,fps:24}};
    const ledger=n=>evaluatePerformance(view,n).props.find(p=>p.id==='ledger');
    const turn=Math.round(line.start*24);
    // Seek out of order to catch leaked future marks and stale headings.
    assert.equal(ledger(turn+24).marks,8);
    assert.equal(ledger(turn+24).checkIn,'perSecond');
    assert.equal(ledger(turn-1).checkIn,'daily');
    assert.equal(ledger(turn-1).marks,1);
    assert.equal(ledger(turn).checkIn,'perSecond');
    assert.equal(ledger(turn).marks,2);
    assert.equal(scold.start,Math.max(line.end,marks.end));
    assert.ok(Math.abs(scold.start-line.start-Math.max(1.12,pace))<1e-6);
  }
});

test('recorded opening cuts to the number at the second take for different deliveries',async t=>{
  const {splitBoast}=await import('./voices.mjs');
  const dir=mkdtempSync(join(tmpdir(),'opening-pace-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const path=join(dir,'episode.yml');
  const story=parse(splitBoast(readFileSync(new URL('./cast/episode.yml',import.meta.url),'utf8')));
  story.actors.apprentice.use='figure/lin_b_draft';
  story.scenes[0].script=story.scenes[0].script.slice(0,1);
  writeFileSync(path,stringify(story));
  const lib=resolve(import.meta.dirname,'../../library');
  const options={registry:await loadAssetRegistry(lib),plugins:await loadPlugins(lib)};
  for(const duration of [1.15,1.84]){
    const film=await compileEpisode(path,{...options,speechTiming:({text})=>({
      durationSec:text.startsWith('师父')?duration:1.5,markers:{'camera.cut':duration},
    })});
    const view={...film,version:1,timebase:'seconds',duration:film.totalDuration,
      total:film.totalDuration,video:{width:1280,height:720,fps:24}};
    const frame=Math.round(duration*24);
    const before=evaluatePerformance(view,frame-1),after=evaluatePerformance(view,frame);
    assert.equal(before.subtitles[0]?.text,'师父，我一晚上，');
    assert.equal(after.subtitles[0]?.text,'涨了三十年修为！');
    assert.ok(after.camera.z>before.camera.z);
  }
});

test('fine print lets the finder smile before the threshold without repeating it',async t=>{
  const dir=mkdtempSync(join(tmpdir(),'fine-print-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const root=join(dir,'draft');
  execFileSync(process.execPath,['tools/comedy-study/prepare.mjs',root,'--resale','--fine-print','--record']);
  const front=JSON.parse(readFileSync(join(root,'library/figure/finder/artwork.json'))).views.front;
  assert.match(front.emotionMouths.excited,/data-reaction="grin"/);
  assert.match(front.expressions.embarrassed,/满一亿可用/);
  assert.doesNotMatch(front.expressions.embarrassed,/花一亿|我得先/);
  const story=parse(readFileSync(join(root,'episodes/resale/episode.yml'),'utf8'));
  const library=join(root,'library');
  const compile=async()=>compileEpisode(join(root,'episodes/resale/episode.yml'),{
    registry:await loadAssetRegistry(library),plugins:await loadPlugins(library),
    speechTiming:({text})=>({durationSec:text.length*.55,markers:{}}),
  });
  const result=await compile();
  const scene=result.sceneTrack.at(-1);
  const film={...result,version:1,timebase:'seconds',duration:result.totalDuration,
    total:result.totalDuration,video:{width:1280,height:720,fps:24}};
  const face=n=>evaluatePerformance(film,Math.ceil(scene.start*24)+n).actors.find(a=>a.id==='lin').expression.name;
  assert.equal(story.scenes.at(-2).script[0].awei.match(/…/g).length,2);
  assert.equal(face(1),'excited');
  assert.equal(face(15),'excited');
  assert.equal(face(21),'embarrassed');
});

test('gift insert identifies the finder and keeps the coupon out of the stock display',t=>{
  const dir=mkdtempSync(join(tmpdir(),'gift-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const root=join(dir,'draft');
  execFileSync(process.execPath,['tools/comedy-study/prepare.mjs',root,'--resale','--gift','--record']);
  const art=readFileSync(join(root,'library/set/resale_stock/scene.svg'),'utf8');
  assert.match(art,/id="clerk-cuff"/);
  assert.match(art,/id="finder-cuff"/);
  assert.match(art,/谢你捡杯[\s\S]*百元券/);
  assert.doesNotMatch(art,/好心人专享|满一亿/);
});

for(const cut of ['--thanks','--owner','--pass']) test(cut+' keeps the handover and fresh recording text aligned',async t=>{
  const dir=mkdtempSync(join(tmpdir(),'thanks-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const root=join(dir,'draft');
  execFileSync(process.execPath,['tools/comedy-study/prepare.mjs',root,'--resale',cut,'--record']);
  const script=readFileSync(join(root,'episodes/resale/episode.yml'),'utf8');
  assert.match(script,/你的保温杯，掉地上了。/);
  assert.match(script,/handover.*给。[^]*谢了。[^]*- awei: '…'/);
  assert.doesNotMatch(script,/捡到了|放柜台上/);
  assert.match(readFileSync(join(root,'library/set/resale_stock/scene.svg'),'utf8'),/谢你捡杯/);
  const lib=join(root,'library');
  const film=await compileEpisode(join(root,'episodes/resale/episode.yml'),{
    registry:await loadAssetRegistry(lib),plugins:await loadPlugins(lib),
    speechTiming:({text})=>({durationSec:text.includes('保温杯')?2.09:text.includes('给') ? .497823 : .73,markers:{}}),
  });
  const motor=film.sceneTrack[0].motor;
  assert.deepEqual(motor.diagnostics??[],[]);
  if(cut==='--pass'){
    const long=await compileEpisode(join(root,'episodes/resale/episode.yml'),{
      registry:await loadAssetRegistry(lib),plugins:await loadPlugins(lib),
      speechTiming:({text})=>({durationSec:text.includes('保温杯') ? 3.4 : .55,markers:{}}),
    });
    assert.deepEqual(long.sceneTrack[0].motor.diagnostics??[],[]);
    assert.ok(long.performanceTracks.flatMap(t=>t.events).some(e=>e.kind==='speech' && e.text==='给。' && e.start===4.5));
  }
  const spoken=film.performanceTracks.flatMap(track=>track.events).filter(e=>e.kind==='speech');
  assert.ok(spoken.some(e=>e.text==='给。' && Math.abs(e.start-3.93)<.01));
  const cup=motor.props.thermos;
  assert.ok(cup[55].y>680 && cup[90].y<480);
  if(cut!=='--thanks'){
    assert.doesNotMatch(script,/putdown/);
    assert.match(script,/camera.cut\(awei[^]*emotion.shocked\(awei[^]*emotion.relief\(awei/);
    assert.ok(cup.slice(110).every(p=>p.x<cup[95].x && Math.abs(p.y-cup[0].y)<5),
      'cup stays at the clerk’s original carrying height after the transfer');
    const view={...film,version:1,timebase:'seconds',duration:film.totalDuration,
      total:film.totalDuration,video:{width:1280,height:720,fps:24}};
    const clerk=n=>evaluatePerformance(view,n).actors.find(a=>a.id==='awei');
    assert.equal(clerk(22).expression.name,'shocked');
    assert.equal(clerk(125).expression.name,'relief');
    return;
  }
  assert.ok(cup.at(-1).x>750);
  assert.equal(cup.at(-1).y,cup.at(-5).y);
});

test('pass keeps the coupon in one grip before and after shared contact',t=>{
  const dir=mkdtempSync(join(tmpdir(),'pass-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const root=join(dir,'draft');
  execFileSync(process.execPath,['tools/comedy-study/prepare.mjs',root,'--resale','--pass','--record']);
  const set=join(root,'library/set/resale_stock');
  const {layers}=JSON.parse(readFileSync(join(set,'manifest.json'),'utf8'));
  const [, ,shadow,left,right,paper,thumb,other]=layers;
  assert.deepEqual(shadow.offsetX,paper.offsetX);
  assert.deepEqual(thumb.offsetX,left.offsetX);
  assert.deepEqual(other.offsetX,right.offsetX);
  assert.deepEqual(paper.offsetX.slice(0,2),left.offsetX.slice(0,2));
  assert.deepEqual(paper.offsetX.slice(-2),right.offsetX.slice(-2));
  assert.ok(left.offsetX[2][0]>right.offsetX[1][0]);
  assert.ok(left.offsetX[0][1]<0 && right.offsetX.at(-1)[1]>0);
  const svg=readFileSync(join(set,'scene.svg'),'utf8');
  for(const {id} of layers.slice(1)) assert.ok(svgGroupElement(svg,id));
  assert.match(svgGroupElement(svg,'ticket'),/谢你捡杯[^]*百元券/);
});

test('return keeps red grip as the clerk dodges the same coupon',t=>{
  const dir=mkdtempSync(join(tmpdir(),'return-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const root=join(dir,'draft');
  execFileSync(process.execPath,['tools/comedy-study/prepare.mjs',root,'--resale','--return','--record']);
  const set=join(root,'library/set/resale_return');
  const {layers}=JSON.parse(readFileSync(join(set,'manifest.json'),'utf8'));
  const [, ,shadow,left,right,paper,thumb,other]=layers;
  for(const layer of [shadow,right,other]) assert.deepEqual(layer.offsetX,paper.offsetX);
  assert.deepEqual(left.offsetX,thumb.offsetX);
  assert.ok(paper.offsetX.at(-1)[1]<0);
  assert.ok(left.offsetX.at(-1)[1]<paper.offsetX.at(-1)[1]-600);
  assert.match(readFileSync(join(set,'scene.svg'),'utf8'),/满一亿可用/);
  assert.match(readFileSync(join(root,'episodes/resale/episode.yml'),'utf8'),/location: refused/);
});

test('speaker shows impact before the finder speaks and waits for each recorded clause',async t=>{
  const root=mkdtempSync(join(tmpdir(),'speaker-'));
  t.after(()=>rmSync(root,{recursive:true,force:true}));
  const draft=join(root,'draft');
  execFileSync(process.execPath,['tools/comedy-study/prepare.mjs',draft,'--resale','--speaker','--record']);
  const lib=join(draft,'library');
  const {emotionMouths}=JSON.parse(readFileSync(join(lib,'figure/lin_b_draft/artwork.json'),'utf8')).views.front;
  assert.equal(emotionMouths.shock,emotionMouths.somber);
  const registry=await loadAssetRegistry(lib),plugins=await loadPlugins(lib);
  for(const [first,second] of [[.7,.8],[1.04,1.8]]){
    const film=await compileEpisode(join(draft,'episodes/resale/episode.yml'),{registry,plugins,
      speechTiming:({text})=>({durationSec:text.includes('保温杯')?first:text.includes('掉地')?second:.55,markers:{}})});
    assert.deepEqual(film.sceneTrack[0].motor.diagnostics??[],[]);
    const spoken=film.performanceTracks.flatMap(t=>t.events).filter(e=>e.kind==='speech');
    for(const [text,start] of [['你的保温杯，',1.43],['掉地上了。',1.43+Math.max(first,.88)],['给。',1.43+Math.max(first,.88)+Math.max(second,1.62)]])
      assert.ok(spoken.some(e=>e.text===text && Math.abs(e.start-start)<.001),text);
  }
});

test('pair frames both faces while the clerk gives the finder one coupon',t=>{
  const dir=mkdtempSync(join(tmpdir(),'pair-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const root=join(dir,'draft');
  execFileSync(process.execPath,['tools/comedy-study/prepare.mjs',root,'--resale','--pair','--record']);
  const set=join(root,'library/set/resale_stock');
  const svg=readFileSync(join(set,'scene.svg'),'utf8');
  assert.match(svgGroupElement(svg,'stock'),/shop-cap[^]*data-portrait="finder"/);
  assert.match(svgGroupElement(svg,'ticket'),/谢你捡杯[^]*百元券/);
  assert.doesNotMatch(svg,/满一亿/);
  const {layers}=JSON.parse(readFileSync(join(set,'manifest.json'),'utf8'));
  const [, ,shadow,left,right,paper,thumb,other]=layers;
  assert.deepEqual(shadow.offsetX,paper.offsetX);
  assert.deepEqual(thumb.offsetX,left.offsetX);
  assert.deepEqual(other.offsetX,right.offsetX);
  assert.deepEqual(paper.offsetX.slice(0,2),left.offsetX.slice(0,2));
  assert.deepEqual(paper.offsetX.slice(-2),right.offsetX.slice(-2));
  assert.ok(left.offsetX[2][0]>right.offsetX[1][0]);
  assert.match(readFileSync(join(root,'episodes/resale/episode.yml'),'utf8'),/lin.say\("你的保温杯，"\)/);
});

test('lift keeps a continuous handoff close shot across short and long finder takes',async t=>{
  const base=mkdtempSync(join(tmpdir(),'lift-'));
  t.after(()=>rmSync(base,{recursive:true,force:true}));
  const root=join(base,'draft');
  execFileSync(process.execPath,['tools/comedy-study/prepare.mjs',root,'--resale','--lift','--record']);
  const lib=join(root,'library');
  const registry=await loadAssetRegistry(lib),plugins=await loadPlugins(lib);
  for(const duration of [.8,1.45]){
    const film=await compileEpisode(join(root,'episodes/resale/episode.yml'),{registry,plugins,
      speechTiming:({text})=>({durationSec:text.includes('掉地')?duration:.5,markers:{}})});
    const give=film.performanceTracks.flatMap(t=>t.events).find(e=>e.text==='给。');
    assert.ok(Math.abs(give.start-(2.31+Math.max(duration,1.05)+.57))<.001);
    assert.deepEqual(film.sceneTrack[0].motor.diagnostics??[],[]);
    const view={...film,version:1,timebase:'seconds',duration:film.totalDuration,
      total:film.totalDuration,video:{width:1280,height:720,fps:24}};
    for(let frame=Math.ceil((give.start-.55)*24);frame<(give.start+.45)*24;frame++){
      const {camera,props:[cup]}=evaluatePerformance(view,frame);
      assert.equal(camera.z,1.24);
      assert.ok((cup.y+47-camera.y)*camera.z<720);
    }
  }
});
