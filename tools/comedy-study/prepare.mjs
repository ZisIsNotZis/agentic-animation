import {installFoley} from './foley.mjs';
import {returnGift,pairGift} from './pass.mjs';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {costume} from './costume.mjs';
/** Assemble a disposable library overlay for the original comedy probe. */
import {unlinkSync,cpSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {repo,stageStudy,editDraft} from '../stage-study.mjs';
import {courtyardSvg, manifest} from './courtyard.mjs';
import {expressiveMaster, thirtyYears, inkHold} from './master-expression.mjs';
import {prepareVoices,splitRequest,splitLedger,splitBoast} from './voices.mjs';
import {prepareResale} from './resale.mjs';

const [, ,destination,variant,...args]=process.argv;
const returns=variant==="--resale" && args[0]==="--return";
const foley=variant==="--resale" && args[0]==="--foley";
const reply=foley || variant==="--resale" && args[0]==="--reply";
const lift=reply || variant==="--resale" && args[0]==="--lift";
const pair=lift || variant==="--resale" && args[0]==="--pair";
const speaker=pair || variant==="--resale" && args[0]==="--speaker";
if(returns || speaker) args[0]="--pass";
const cut=['--ink','--trial','--chin','--coupon','--fine-print','--gift','--thanks','--owner','--pass'].includes(args[0]) ? args.shift() : undefined;
if(cut && !(variant==='--cast' && ['--ink','--trial','--chin'].includes(cut)) && !(variant==='--resale' && ['--trial','--coupon','--fine-print','--gift','--thanks','--owner','--pass'].includes(cut)))
  throw new Error('Use --cast --ink, --cast --trial, --cast --chin, --resale --trial, --resale --coupon, --resale --fine-print or --resale --gift/--thanks/--owner/--pass');
const [mode,...extra]=args;
const record=mode==='--record';
const archive=mode==='--takes' && extra.length===1 ? extra[0] : undefined;
if(mode!==undefined && (!['--cast','--resale'].includes(variant) || !(record && !extra.length || archive)))
  throw new Error('After --cast or --resale use --record or --takes DIR');
if(![undefined,'--cast','--voices','--resale','--bow'].includes(variant)) throw new Error('Unknown comedy study');
if(!record && ['--voices','--cast','--resale'].includes(variant)) {
  const [episode,scene,count]=variant==='--resale'
    ? ['showcase-props','props',3] : ['comedy-checkin','loophole',5];
  const sums=archive ? readFileSync(join(archive,'SHA256SUMS'),'utf8').split(/\r?\n/) : undefined;
  const failed=[];
  for(let i=0;i<count;i++){
    const name=`yaml-${scene}.${i}.0.wav`;
    const path=join(archive || join(repo,'episodes',episode,'audio'),name);
    if(sums){
      const entries=sums.filter(line=>line.endsWith('  '+name));
      let bytes;
      try { bytes=readFileSync(path); }
      catch { failed.push('Missing or unreadable: '+path); continue; }
      const digest=createHash('sha256').update(bytes).digest('hex');
      if(entries.length!==1 || entries[0]!==digest+'  '+name){
        failed.push('Checksum mismatch for '+path);
        continue;
      }
    }
    const result=spawnSync('ffmpeg',['-nostdin','-v','error','-xerror','-abort_on','empty_output',
      '-i',path,'-map','0:a:0','-f','null','-'],{encoding:'utf8'});
    if(result.error) throw result.error;
    if(result.status!==0) failed.push('Missing or undecodable: '+path);
  }
  if(failed.length){
    console.error('Recording verification failed. Restore these files and retry the same command.\n'+failed.join('\n'));
    process.exit(1);
  }
}
const target=stageStudy(destination,'comedy');
if(variant==='--resale') {
  const owner=cut==='--owner' || cut==='--pass';
  const short=cut==='--thanks' || owner;
  const gift=cut==='--gift' || short;
  const finePrint=cut==='--fine-print' || gift;
  const coupon=finePrint || cut==='--coupon';
  prepareResale(repo,target,record,archive,cut==='--pass'?cut:gift?'--gift':cut,short,reply);
  if(short) editDraft(join(target,'episodes/resale/episode.yml'),[
    ['掉地上了，捡到了。','掉地上了。'],
    ['谢了，放柜台上。"',`谢了。"
      - awei: '…'`],
  ]);
  if(short && record && !speaker) editDraft(join(target,'episodes/resale/episode.yml'),[
    ['"{camera.cut(lin, 0.86), prop.pickup(lin, thermos)}你的保温杯，掉地上了。"',
      `'{{...camera.cut(lin, 0.86), durationSec: 2.83, mode: "block"}, prop.pickup(lin, thermos), lin.say("你的保温杯，掉地上了。")}'`],
  ]);
  if(owner) editDraft(join(target,'episodes/resale/episode.yml'),[
    ['{camera.cut(lin, 0.86)}…','{camera.cut(awei, 1.62)}…'],
    ['{sound.drop(thermos)}','{camera.cut(lin, 0.86)}{sound.drop(thermos)}{...emotion.shocked(awei), mode: "nonblock"}'],
    ['{...prop.putdown(awei, thermos), settle: 1}',"{...emotion.relief(awei), mode: 'nonblock'}"],
  ]);
  if(speaker){
    // Leave the startled eyes, but keep the listener's lips together.
    const path=join(target,'library/figure/lin_b_draft/artwork.json');
    const clerk=JSON.parse(readFileSync(path,'utf8'));
    const mouths=clerk.views.front.emotionMouths;
    mouths.shock=mouths.somber;
    writeFileSync(path,JSON.stringify(clerk));
    const dir=join(target,'episodes/resale');
    editDraft(join(dir,'episode.yml'),[
      ['"{camera.cut(lin, 0.86), prop.pickup(lin, thermos)}你的保温杯，掉地上了。"',
       `'{{...camera.cut(lin, 0.86), durationSec: 0.33, mode: "block"}, {...prop.pickup(lin, thermos), mode: "nonblock"}}{{...camera.cut(lin, {shot: "close", zoom: 2.45}), durationSec: 0.88, mode: "block"}, lin.say("你的保温杯，")}{{...camera.cut(lin, 0.86), durationSec: 1.62, mode: "block"}, lin.say("掉地上了。")}'`],
      ['{...emotion.relief(awei)', '{camera.cut(awei, 1.62)}{...emotion.relief(awei)'],
    ]);
    if(lift) editDraft(join(dir,'episode.yml'),[
      ['durationSec: 1.62, mode: "block"}, lin.say("掉地上了。")}',
       'durationSec: 1.05, mode: "block"}, lin.say("掉地上了。")}{{...camera.cut(lin, 1.24), durationSec: 0.57, mode: "block"}}'],
      ['{camera.cut(lin, 1.24), prop.handover','{prop.handover'],
    ]);
    if(!record){
      const base=join(dir,'audio/yaml-props.2.');
      const input=readFileSync(base+'0.wav');
      for(const [suffix,trim] of [['interrupt','start=0.33:end=1.21'],['interrupt.1',lift?'start=1.21:end=2.26':'start=1.21']]){
        const bytes=spawnSync('ffmpeg',['-v','error','-i','-','-af','atrim='+trim,'-y',base+suffix+'.wav'],{input});
        if(bytes.status!==0) throw Error(String(bytes.stderr));
      }
      unlinkSync(base+'0.wav');
    }
  }
  if(finePrint) editDraft(join(target,'episodes/resale/episode.yml'),[
    ['sound.till(), mode: "nonblock"}………','sound.till(), mode: "nonblock"}……'],
    ['zoom: 2.6}), sound.double_take(), emotion.shocked(lin),',
     `zoom: 2.6}), {...emotion.excited(lin), mode: "nonblock"}}…'
      - lin: '{sound.double_take(), emotion.excited(lin),`],
  ]);
  if(pair) pairGift(target);
  if(foley) installFoley(target);
  if(returns){
    returnGift(target);
    editDraft(join(target,'episodes/resale/episode.yml'),[
      ['locations:', 'locations:\n  refused: {use: set/resale_return}'],
      ["}}………'", `}}……'
  - id: refund
    location: refused
    actors:
      lin: {facing: audience}
    objects: {}
    script:
      - lin: '{...sound.paper_snap(), mode: "nonblock"}……'`],
    ]);
  }
  if(coupon){
    editDraft(join(target,'episodes/resale/episode.yml'),[['title: 现捡现卖','title: 好心有好报']]);
    if(!gift) editDraft(join(target,'library/set/resale_stock/scene.svg'),[
      ['二手保温杯','好心人专享'],['现捡现卖','百元券'],
    ]);
  } else if(cut==="--trial") editDraft(join(target,'library/set/resale_stock/scene.svg'),[
    ['二手保温杯','捡杯人专享价'],['现捡现卖','只要¥99'],
  ]);
} else {
  if(record) {
    const dir=join(target,'episodes/comedy-voices');
    mkdirSync(join(dir,'voice'),{recursive:true});
    const source=readFileSync(new URL('./cast/episode.yml',import.meta.url),'utf8');
    writeFileSync(join(dir,'episode.yml'),splitRequest(splitLedger(splitBoast(source))));
  } else if(['--voices','--cast'].includes(variant)) {
    const original=join(repo,'episodes/comedy-checkin');
    prepareVoices(join(target,'episodes'),variant.slice(2),original,archive || join(original,'audio'));
  } else cpSync(join(repo,'episodes/comedy-checkin'),join(target,'episodes/comedy-checkin'),{
    recursive:true, filter: path => !path.endsWith('dist') && !path.endsWith('performance.json'),
  });
  if(cut && cut!=='--ink') {
    const hold=(call,frames)=>[call,`{...${call}, durationSec: ${frames}/24, mode: "block"}`];
    const changes=[
      hold('camera.cut(master, 2.1)',4),
      hold('camera.cut(ledger, {shot: "close", zoom: 3.6})',2),
      hold('camera.cut(master, {shot: "close", zoom: 1.94})',3),
    ];
    if(cut==='--chin') changes.push(['action.think(master)','action.think(master, {chin: true})']);
    editDraft(join(target,'episodes/comedy-voices/episode.yml'),changes);
  }
  if(variant==='--bow') cpSync(join(repo,'tools/comedy-study/bow/episode.yml'),join(target,'episodes/comedy-checkin/episode.yml'));
  const asset=join(target,'library/set/qingyun_courtyard');
  writeFileSync(join(asset,'scene.svg'),courtyardSvg());
  writeFileSync(join(asset,'manifest.json'),JSON.stringify(manifest,null,2)+'\n');
  const figure=join(target,'library/figure/lin_b_draft');
  const sourceArt=JSON.parse(readFileSync(join(repo,'library/figure/lin_b_draft/artwork.json'),'utf8'));
  let master=expressiveMaster(sourceArt);
  if(variant==='--cast') {
    const learner=join(target,'library/figure/disciple');
    cpSync(figure,learner,{recursive:true});
    writeFileSync(join(learner,'artwork.json'),JSON.stringify(costume(sourceArt,'apprentice')));
    writeFileSync(join(learner,'manifest.json'),JSON.stringify({notes:['Red disciple study based on lin_b_draft.']}));
    master=thirtyYears(costume(master,'master'));
    if(cut==='--ink') master=inkHold(master);
  }
  writeFileSync(join(figure,'artwork.json'),JSON.stringify(master,null,2)+'\n');
  writeFileSync(join(figure,'manifest.json'),JSON.stringify({notes:['Disposable master excitement study: widened eyes and gold star pupils; skeleton, parts and original production asset unchanged. Not approved as a replacement.']},null,2)+'\n');
}
console.log(`Draft: ${target}`);
if(record) {
  const path=join(target,'anim.config.json');
  const config=JSON.parse(readFileSync(path,'utf8'));
  config.tts={...config.tts,speed:1};
  writeFileSync(path,JSON.stringify(config,null,2)+'\n');
  const slug=variant==='--cast'?'comedy-voices':'resale';
  console.log(`npm run anim -- --cwd '${target.replaceAll("'","'\\''")}' check episodes/${slug}/episode.yml --recording-sheet`);
} else console.log('Use the normal anim --cwd <draft> check/make/preview/render-yaml commands.');
