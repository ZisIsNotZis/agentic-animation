import {execFileSync} from 'node:child_process';
import {mkdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {editDraft} from '../stage-study.mjs';

export function installFoley(root){
  const sound=join(root,'library/sound');
  // Short floor impulse, then inharmonic shell modes. Decay before the first consonant.
  const modes=[[176,.38,88],[441,.32,61],[1030,.24,36],[2543,.19,45],[3837,.16,56],[5850,.13,105]];
  const wave=modes.map(([hz,level,decay])=>
    level+'*sin(2*PI*'+hz+'*t)*exp(-'+decay+'*t)').join('+');
  execFileSync('ffmpeg',['-nostdin','-v','error','-f','lavfi','-i',
    'aevalsrc='+wave+':s=44100:d=0.105','-af','afade=t=out:st=0.085:d=0.02',
    '-c:a','pcm_s16le',join(sound,'cues/steel.wav')]);
  // Two folds when offered, one softer catch on withdrawal. Shape the friction
  // around each fold so there is no sustained broadband hiss.
  const creases=[
    ['offer',[[.028,.43,87],[.053,.25,96],[.102,.64,54],[.126,.25,110]]],
    ['take',[[.014,.54,49],[.041,.33,70],[.079,.16,60]]],
  ];
  for(const [name,folds] of creases){
    const env=folds.map(([at,gain,k])=>{
      const dt='(t-'+at+')';
      return gain+'*if(gt(t,'+at+'),exp(-'+k+'*'+dt+')*(1-exp(-1600*'+dt+')),0)';
    }).join('+');
    execFileSync('ffmpeg',['-nostdin','-v','error','-f','lavfi','-i',
      'anoisesrc=color=white:seed=371:s=44100:d=0.3',
      '-af',"highpass=f=550,lowpass=f=6400,equalizer=f=1450:t=q:w=1:g=6,aeval='val(0)*("+env+")'",
      '-c:a','pcm_s16le',join(sound,'cues/'+name+'.wav')]);
  }
  for(const [name,param,events] of [
    ['steel','prop','{at:0,onDrop:prop.id,duration:.105,cue:"steel",gain:.52}'],
    ['voucher','',`{at:.01,duration:.30,cue:"offer",gain:.39},
      {at:0.32,duration:.78,cue:"till",gain:.46},
      {at:.78,duration:.30,cue:"take",gain:.27}`],
  ]){
    const dir=join(sound,name);
    mkdirSync(dir);
    writeFileSync(join(dir,'index.js'),`import {track} from "@anim/core/stdlib";
export default function ${name}(${param}){
  return {durationSec:0,mode:"nonblock",*run(world){
    track(world,"sfx",undefined,[${events}].map(event=>({...event,kind:"sfx",operation:"play"})));
  }};
}
`);
  }
  editDraft(join(root,'episodes/resale/episode.yml'),[
    ['sound.drop(thermos)','sound.steel(thermos)'],['sound.till()','sound.voucher()'],
  ]);
}
