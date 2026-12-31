import {wake,reveal,gestures} from './business.mjs';
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {join} from 'node:path';
import {stageStudy} from '../stage-study.mjs';
import {installSupervisor} from '../payroll-study/supervisor.mjs';
import {office} from '../payroll-study/sets.mjs';
import {nap} from '../payroll-study/nap.mjs';
import {inserts} from './sets.mjs';

const root=stageStudy(process.argv[2],'fare');
const library=join(root,'library');
const config=join(root,'anim.config.json');
const settings=JSON.parse(readFileSync(config));
settings.tts={...settings.tts,speed:1};
settings.render.concurrency=3;
writeFileSync(config,JSON.stringify(settings,null,2));
mkdirSync(join(root,'episodes/fare/voice'));
installSupervisor(library,{matron:true});
const room=office(true).replace('考核名册','执律堂').replace('限一刻批完','除夕当值');
const hall=room.replace('执律堂','外廊').replace('除夕当值','掌门值房')
  .replaceAll('#edb67e','#57638f').replaceAll('#ffe5a4','#fffbd8');
const sets={duty_room:room,outer_hall:hall,duty_sleep:nap.replace('待批名册','当班长老').replace('限一刻','值守中'),...inserts};
sets.wake_up=wake(sets.duty_sleep);
sets.impatient=reveal(sets.closed_door);
for(const [id,svg] of Object.entries(sets)){
  const dir=join(library,'set',id);
  mkdirSync(dir);
  writeFileSync(join(dir,'scene.svg'),svg);
  const stage=svg===room || svg===hall;
  const layers=stage?['wood','floor']:['wood',{id:'page',foreground:true}];
  if(svg.includes('id="sleep"'))layers.push({id:'sleep',foreground:true,offsetX:[[0,25],[.5,-60],[1.1,25]]});
  for(const [name,offsetX] of Object.entries(gestures[id]??{})){
    layers.push({id:name,foreground:true,...(offsetX.length?{offsetX}:{})});
  }
  if(svg.includes('id="drift"'))layers.push({id:'drift',foreground:true,offsetX:[[0,-52],[5,58]]});
  writeFileSync(join(dir,'manifest.json'),JSON.stringify({
    source:'scene.svg',coordinateSpace:'1920x1080',layers,
    safeActorArea:{x:300,y:120,width:1320,height:930},
    ...(stage?{supports:[{name:'ground',paint:'standing',x:[300,1620],y:870,actorScale:.80}]}:{}),
    provenance:{artwork:'Original ferry story, based on payroll study office.',license:'Repository license',styleAnchor:'Plum wood, cinnabar and gold.'}
  }));
}
for(const [cue,duration,f] of [['bell',1.25,510],['snore',.8,103],['rumble',1,69]]){
  const dir=join(library,'sound',cue);
  mkdirSync(dir);
  writeFileSync(join(dir,'index.js'),`import {track} from "@anim/core/stdlib";
export default function ${cue}(){
  return {durationSec:${duration},mode:"nonblock",*run(world){
    track(world,"sfx",undefined,[{at:0,duration:${duration},cue:"${cue}",kind:"sfx",gain:.6,operation:"play"}]);
    yield ${duration};
  }};
}`);
  const phase=`(2*PI*${f}*t*(1+.12*t)+.5*sin(94*t))`;
  const wave=cue==='bell'?'.35*exp(-3*t)*(sin(3204*t)+.5*sin(6498*t))':
    `.44*sin(PI*t/${duration})*(.7+.3*sin(121*t))*(sin(${phase})+.55*sin(3*${phase})+.42*sin(4*${phase}))`;
  execFileSync('ffmpeg',['-v','error','-f','lavfi','-i',`aevalsrc=${wave}:s=44100:d=${duration}`,join(library,'sound/cues',cue+'.wav')]);
}
