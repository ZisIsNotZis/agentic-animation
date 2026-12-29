import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {copyFileSync, mkdirSync, writeFileSync, readFileSync} from 'node:fs';
import {join} from 'node:path';
import {parse,stringify} from 'yaml';

// Only for this single-scene study with prefix calls and one chunk per line.
function spoken(script) {
  return script.flatMap((line,index) => {
    const [[actor,raw]] = Object.entries(line);
    const text = raw.slice(raw.lastIndexOf('}') + 1);
    return /^…+$/.test(text) ? [] : [{actor,text,index}];
  });
}

export function planTakes(source, edit) {
  const originals = spoken(source);
  const lines = spoken(edit);
  if (originals.length !== lines.length) throw new Error('take count mismatch');
  return lines.map(({actor,text,index},i) => {
    const take = originals[i];
    if (actor !== take.actor || text !== take.text) throw new Error('take mismatch at line ' + index);
    return {from:take.index, to:index, pitch:actor === 'master' ? 0.78 : 1};
  });
}

export function prepareVoices(episodes,variant,original,recordings) {
  const target = join(episodes,'comedy-voices');
  const script = dir => parse(readFileSync(join(dir,'episode.yml'),'utf8')).scenes[0].script;
  mkdirSync(join(target,'audio'),{recursive:true});
  copyFileSync(new URL('./'+variant+'/episode.yml',import.meta.url),join(target,'episode.yml'));
  const wav = (dir,i) => join(dir,`yaml-loophole.${i}.0.wav`);
  for (const {from,to,pitch} of planTakes(script(original),script(target))) {
    const input = wav(recordings,from);
    const output = wav(join(target,'audio'),to);
    const digest=variant==='cast' ? createHash('sha256').update(readFileSync(input)).digest('hex') : '';
    const path=join(target,'episode.yml');
    const second=join(target,'audio',`yaml-loophole.${to}.1.wav`);
    if (pitch === 1) {
      copyFileSync(input,output);
      if (digest==='9b01ba6b881d2cda784c90eb996dd729e581de8859f5621c5cf9b5344907332e') {
        writeFileSync(path,splitBoast(readFileSync(path,'utf8'),output,second));
      }
      if (digest==='0e5b17a2c5d3846f15f700655780486aa01e03b7a59ffc39ea4233b4b9360feb') {
        writeFileSync(path,splitLedger(readFileSync(path,'utf8'),output,second));
      }
      continue;
    }
    if (digest==='3a13b45584c8c689199a19fbdb791899d20b5d0a3b0e4998ff7960efe479f501') {
      const pcm=execFileSync('ffmpeg',['-v','error','-i',input,'-f','s16le','-']);
      const samples=Float32Array.from({length:pcm.length/2},(_,i)=>pcm.readInt16LE(2*i)/32768);
      const shaped=shapeReprimand(samples);
      const bytes=Buffer.alloc(shaped.length*2);
      shaped.forEach((v,i)=>bytes.writeInt16LE(Math.round(32767*v),2*i));
      execFileSync('ffmpeg',['-v','error','-y','-f','s16le','-ar','44100','-ac','1','-i','-',output],{input:bytes});
      continue;
    }
    if (digest ===
        '448ea2821c6c17d94474c88249aaa13d3f0877e755aea6918277773169bb27d7') {
      shapeRequest(input,output);
      writeFileSync(path,splitRequest(readFileSync(path,'utf8'),output,second));
    } else {
      shiftRecording(input,output,pitch);
    }
  }
}

export function shiftRecording(input,output,pitch) {
  const samples = Number(execFileSync('ffprobe',['-v','error','-select_streams','a:0',
    '-show_entries','stream=duration_ts','-of','csv=p=0',input]));
  if (!Number.isSafeInteger(samples) || samples <= 0) throw new Error('invalid WAV duration');
  execFileSync('ffmpeg',['-v','error','-y','-i',input,'-af',
    `rubberband=pitch=${pitch}:pitchq=quality,apad,atrim=end_sample=${samples}`,output]);
}

// The verified mono take is quiet from 0.239 to 0.597 s. Cut inside that gap.
// Let make measure the new duration so the last syllable never gets trimmed.
export function shapeRequest(input,output) {
  const filter=[
    '[0]asplit[a][b]',
    '[a]atrim=end=0.29,asetrate=34000,aresample=44100,volume=0.85,apad=pad_dur=0.17[x]',
    '[b]atrim=start=0.55,asetpts=PTS-STARTPTS,asetrate=36000,aresample=44100,'+
      'acompressor=threshold=0.15:ratio=2:attack=5:release=80,volume=1.15[y]',
    '[x][y]concat=n=2:v=0:a=1',
  ].join(';');
  execFileSync('ffmpeg',['-v','error','-y','-i',input,'-filter_complex',filter,output]);
}

// Only the verified shaped recording has this 44.1 kHz silence before 教.
export function splitRequest(yaml,first,second) {
  const cue='{...emotion.excited(master), mode: "nonblock"}';
  const request=cue+'}那……教为师一下。';
  const story=parse(yaml);
  const script=story.scenes[0].script;
  const index=script.findIndex(line=>line.master?.endsWith(request));
  if (index<0) throw new Error('cast request cue changed');
  if (first) splitPcm(first,second,25578); // 0.58 s
  const setup=script[index].master.replace(request,cue.replace('excited','skeptical')+'}那……');
  const nod='{...action.nod(master), mode: "nonblock"}';
  script[index].master=setup+'{'+nod+', '+cue+'}教为师一下。';
  return stringify(story,{lineWidth:0});
}

function splitPcm(first,second,cut) {
  const input=readFileSync(first);
  execFileSync('ffmpeg',['-v','error','-y','-i','pipe:0','-filter_complex',
    '[0]asplit[x][y];[x]atrim=end_sample='+cut+'[a];[y]atrim=start_sample='+cut+'[b]',
    '-map','[a]',first,'-map','[b]',second],{input});
}

// The verified pause spans 1.133–1.508 s. Keep the daily tally still until the change.
export function splitLedger(yaml,first,second) {
  const story=parse(yaml);
  const mark=(kind,count,interval)=> {
    const cadence=interval===undefined ? '' : ', intervalSec: '+interval;
    return '{...action.mark(apprentice, ledger, {kind: "'+kind+'", count: '+count+cadence+', stamp: true}), mode: "nonblock"}';
  };
  const tail='{...action.mark(apprentice, ledger, {count: 8}), mode: "nonblock"}}我把每日签到，改成每秒签到了。';
  const line=story.scenes[0].script.find(item=>item.apprentice?.endsWith(tail));
  if (!line) throw new Error('cast ledger cue changed');
  const daily=mark('daily',1)+'}我把每日签到，';
  if (first) {
    // Preserve the existing split recording paths and timing.
    splitPcm(first,second,65268); // 1.48 s
    line.apprentice=line.apprentice.replace(tail,daily+'{'+mark('perSecond',7,0.16)+'}改成每秒签到了。');
  } else {
    // A prefix group advances by its longest member, even on a fast reading.
    line.apprentice=line.apprentice.replace(tail,daily);
    const script=story.scenes[0].script;
    script.splice(script.indexOf(line)+1,0,{
      apprentice:'{action.mark(apprentice, ledger, {kind: "perSecond", count: 7, intervalSec: 0.16, stamp: true}), apprentice.say("改成每秒签到了。")}',
    });
  }
  return stringify(story,{lineWidth:0});
}

// The opening has two measured gaps. Only trim inside those gaps, preserving
// the original pitch, the consonants and the lead-in to the number.
export function splitBoast(yaml,first,second) {
  const story=parse(yaml);
  const line=story.scenes[0].script[0];
  if (!line.apprentice?.endsWith('我一晚上，涨了三十年修为！')) throw new Error('cast opening cue changed');
  line.apprentice=line.apprentice.replace('我一晚上，涨了',
    '我一晚上，{camera.cut(apprentice, {shot: "close", zoom: 2.85})}涨了');
  if (first === undefined && second === undefined) return stringify(story,{lineWidth:0});
  const input=readFileSync(first);
  execFileSync('ffmpeg',['-v','error','-y','-i','pipe:0','-filter_complex',[
    '[0]asplit=4[a][b][c][d]',
    '[a]atrim=end=0.49[x]',
    '[b]atrim=start=0.73:end=1.56,asetpts=PTS-STARTPTS[y]',
    '[c]atrim=start=1.68:end=1.84,asetpts=PTS-STARTPTS[z]',
    '[x][y][z]concat=n=3:v=0:a=1[lead]',
    '[d]atrim=start=1.84,asetpts=PTS-STARTPTS[reveal]',
  ].join(';'),'-map','[lead]',first,'-map','[reveal]',second],{input});
  return stringify(story,{lineWidth:0});
}

// Measured 44.1 kHz mono take only. Interpolate in source time so the
// emphasis stays on the same syllables as the playback rate changes.
export function shapeReprimand(samples) {
  const rates=[[0,.77],[.15,.82],[.29,.70],[.40,.73],[.51,.68],[.66,.89],[.82,.83],[1.02,.69]];
  const gains=[[0,.86],[.41,.86],[.61,1.45],[.87,1.3],[.95,.98]];
  function curve(points,t) {
    for(let i=1;i<points.length;i++){
      const [end,b]=points[i];
      if(t>end) continue;
      const [start,a]=points[i-1];
      return a+(b-a)*(t-start)/(end-start);
    }
    return points.at(-1)[1];
  }
  const out=[];
  let peak=1;
  for(let pos=0;pos<samples.length;){
    const t=pos/44100, i=Math.floor(pos);
    const a=samples[i], b=samples[i+1]??a;
    const value=(a+(b-a)*(pos-i))*curve(gains,t);
    out.push(value);
    peak=Math.max(peak,Math.abs(value));
    pos+=curve(rates,t);
  }
  return Float32Array.from(out,v=>v/peak);
}
