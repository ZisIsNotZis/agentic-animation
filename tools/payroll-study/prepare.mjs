import {nap} from './nap.mjs';
import {installSupervisor} from './supervisor.mjs';
import {verifyPayrollArchive} from './archive.mjs';
import {execFileSync} from 'node:child_process';
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {stageStudy,editDraft} from '../stage-study.mjs';
import {office,ruling,deadline,stroke} from './sets.mjs';

const [, ,dest,mode,cut,...extra]=process.argv;
const silver=cut==='--silver';
const brush=cut==='--brush';
const asleep=cut==='--nap';
const register=asleep || brush || cut==='--register';
const enforce=register || cut==='--enforce';
const matron=enforce || cut==='--matron';
const strike=matron || silver || cut==='--strike';
if((cut!==undefined && !strike)||extra.length) throw Error('Expected only --strike, --silver, --matron, --enforce, --register, --nap or --brush');
if(!['--archive','--record'].includes(mode))throw Error('Choose --archive or --record');
const film=mode==='--archive'?verifyPayrollArchive():undefined;
const root=stageStudy(dest,'payroll');
const library=join(root,'library');
if(mode==='--record'){
  const path=join(root,'anim.config.json');
  const config=JSON.parse(readFileSync(path));
  config.tts={...config.tts,speed:1};
  writeFileSync(path,JSON.stringify(config,null,2)+'\n');
}
const audio=join(root,'episodes/payroll',mode==='--record'?'voice':'audio');
mkdirSync(audio);
if(mode==='--archive'){
  // Audio time, not the old subtitle track. Stop before the overlapped voices.
  for(const [idx,start,end] of [[1,.69,2.61],[2,6.95,8.47],[3,10.56,11.49],[5,12.87,13.64]]){
    execFileSync('ffmpeg',['-nostdin','-v','error','-i',film,'-map','0:a:0','-ss',String(start),'-to',String(end),
      '-ar','44100','-ac','1','-c:a','pcm_s16le',join(audio,brush && idx===5?'yaml-answer.0.0.wav':`yaml-audit.${idx}.0.wav`)]);
  }
}
const write=(path,data)=>writeFileSync(path,JSON.stringify(data,null,2));
installSupervisor(library,{matron,silver});
const sets=[['accounts',office(strike)],['ruling',ruling(true,enforce,brush)]];
if(register){
  sets.push(['deadline',asleep?nap:deadline(brush)]);
  editDraft(join(root,'episodes/payroll/episode.yml'),[
    ['locations:', 'locations:\n  desk: {use: set/deadline}'],
    ['  - id: audit',`  - id: deadline
    location: desk
    actors:
      elder: {facing: audience}
    objects: {}
    script:
      - elder: '……'
  - id: audit`],
    ['{camera.cut(),','{camera.cut(elder, 1.38),'],
    ['{camera.cut(elder, 1.38), {...prop.handover','{{...prop.handover'],
  ]);
}
if(enforce) editDraft(join(root,'episodes/payroll/episode.yml'),[
  ['captionName: 弟子','captionName: 执律弟子'],
]);
if(strike){
  sets.push(['allowance',ruling(false)]);
  editDraft(join(root,'episodes/payroll/episode.yml'),[
    ['  page: {use: set/ruling}', '  page: {use: set/ruling}\n  allowance: {use: set/allowance}'],
    ['  - id: ruling',`  - id: allowance
    location: allowance
    actors:
      elder: {facing: audience}
    objects: {}
    script:
      - elder: '…'
  - id: ruling`],
    ['{sound.till()}…………','{sound.till()}………'],
  ]);
}
if(brush){
  sets.push(['ink',stroke()]);
  editDraft(join(root,'episodes/payroll/episode.yml'),[
    ['  desk: {use: set/deadline}', '  desk: {use: set/deadline}\n  ink: {use: set/ink}'],
    [`      - clerk: '{...gaze.at(clerk, register), mode: "nonblock"}…'`,`  - id: stroke
    location: ink
    actors:
      clerk: {facing: audience}
    objects: {}
    script:
      - clerk: '{sound.brush()}…'
  - id: answer
    location: office
    actors:
      clerk: {lane: right, facing: audience}
    objects: {}
    script:`],
  ]);
  const sound=join(library,'sound/brush');
  mkdirSync(sound);
  writeFileSync(join(sound,'index.js'),`import {track} from "@anim/core/stdlib";
export default function brush(){
  return {durationSec:.4,mode:"nonblock",*run(world){
    track(world,"sfx",undefined,[{at:.04,duration:.36,cue:"brush",kind:"sfx",gain:.46,operation:"play"}]);
    yield .4;
  }};
}`);
  execFileSync('ffmpeg',['-v','error','-f','lavfi','-i',
    'anoisesrc=color=pink:seed=98:sample_rate=44100:duration=0.36,highpass=f=750,lowpass=f=7200,volume=2.2,afade=t=in:d=0.055,afade=t=out:st=0.18:d=0.18',
    join(library,'sound/cues/brush.wav')]);
}
for(const [id,svg] of sets){
  const dir=join(library,'set',id);
  mkdirSync(dir);
  writeFileSync(join(dir,'scene.svg'),svg);
  write(join(dir,'manifest.json'),{source:'scene.svg',coordinateSpace:'1920x1080',
    layers:id==='deadline' && asleep?['wood',{id:'page',foreground:true},{id:'sleep',foreground:true,offsetX:[[0,25],[.5,-92],[1.1,25]]}]:id==='ink'?['wood',{id:'page',foreground:true},
      {id:'brush',foreground:true,offsetX:[[0,-380],[.06,-90],[.14,330],[.28,1510],[.39,2100]]}]:
      id==='accounts'?['wood','floor']:['wood',{id:'page',foreground:true}],
    safeActorArea:{x:300,y:120,width:1320,height:930},
    ...(id==='accounts'?{supports:[{name:'ground',paint:'standing',x:[300,1620],y:870,actorScale:.80}]}:{}),
    provenance:{artwork:'Original payroll office and deduction slip.',license:'Repository license',styleAnchor:'Warm dusk, dark plum wood, vermilion seal.'}});
}
