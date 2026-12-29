import {nap} from './nap.mjs';
import {matronHead} from "./matron.mjs";
import {verifyPayrollArchive} from './archive.mjs';
import {execFileSync} from 'node:child_process';
import {cpSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs';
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
const boss=join(library,'figure/supervisor');
cpSync(join(library,'figure/lin_b_draft'),boss,{recursive:true});
write(join(boss,'manifest.json'),{notes:['Disposable supervisor costume on the repository lin_b_draft rig.']});
const art=join(boss,'artwork.json');
const figure=JSON.parse(readFileSync(art,'utf8').replaceAll('#477c7b','#873b46')
  .replaceAll('#355f63','#52293b').replaceAll('#587f7a','#a94f50').replaceAll('#648f82','#b34947'));
const front=figure.views.front;
front.parts.head=front.parts.head.replace('</g></svg>',`
  <g stroke="#3e2631" stroke-width="2">
    <path d="M98 51L105 7L120 16L144 1L168 16L185 7L191 51Z" fill="#482e42"/>
    <path d="M97 46Q142 30 192 46L193 59Q144 44 97 59Z" fill="#dba553"/>
    <path d="M145 16L158 38L145 53L132 38Z" fill="#f9d877"/>
    <circle cx="145" cy="36" r="6" fill="#bf3542"/>
    <path d="M100 56L93 99M188 55L194 99" stroke="#edbb62" stroke-width="4"/>
    <circle cx="93" cy="104" r="5" fill="#b93540"/><circle cx="194" cy="104" r="5" fill="#b93540"/>
  </g></g></svg>`);
if(silver){
  front.parts.head=front.parts.head.replaceAll('#344545','#f1e7ce').replace('</g></svg>',`
    <g id="silver-beard" stroke-linejoin="round">
      <path d="M114 106Q119 123 135 132L146 136L158 132Q175 123 182 105L179 131L172 128Q175 152 160 167L159 159Q154 176 142 184L145 174Q130 166 124 144L121 148Z"
        fill="#efe4c8" stroke="#48473e" stroke-width="2"/>
      <path d="M129 137Q132 152 142 162M149 144Q153 155 148 169M162 137L161 148"
        fill="none" stroke="#bca987" stroke-width="2"/>
      <path d="M122 119L126 125M171 122L176 114" stroke="#fff9df" stroke-width="3"/>
    </g></g></svg>`);
}
if(matron) front.parts.head=matronHead;
front.expressions.desperate=front.expressions.shock.replace('</g></svg>',`
  <path d="M110 65V84M116 65V76M122 64V73" stroke="#523c55" stroke-width="3"/>
  <path d="M179 77Q160 107 181 108Q198 107 179 77" fill="#90d4e0" stroke="#38303b" stroke-width="2"/>
</g></svg>`);
front.emotionMouths.desperate=front.emotionMouths.shock;
write(art,figure);
const prop=join(library,'prop/scroll');
const scroll=JSON.parse(readFileSync(join(prop,'manifest.json')));
scroll.placement.stageWidth=148;
scroll.placement.grip={at:[150,52],radius:2,depth:"front"};
write(join(prop,'manifest.json'),scroll);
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
