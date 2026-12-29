import {fileURLToPath} from 'node:url';
import {mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {compileEpisode,loadAssetRegistry,loadPlugins} from '../src/index';

const root=fileURLToPath(new URL('../../../',import.meta.url));
const library=join(root,'library');
// Recorded speech lengths keep the original stance and gaze windows reproducible.
const seconds=new Map([
  ['师父，我一晚上，涨了三十年修为！',3.343741],
  ['你昨天才入门！',1.20585],
  ['我把每日签到，改成每秒签到了。',2.935578],
  ['……这等歪门邪道……',1.104036],
  ['那……教为师一下。',1.603946],
  ['…',.55],['……',1.1],
]);

export async function compiledBeat(id:'showcase-states'|'comedy-checkin', variant?:'turn'|'gaze'){
  const dir=mkdtempSync(join(tmpdir(),'beat-'));
  try {
    const source=readFileSync(join(root,'episodes',id,'episode.yml'),'utf8');
    const script=variant==='turn'
      ?source.replace('camera.cut(master, 1.7)', 'camera.cut(master, 1.7), {...pose.orient(master, "right"), mode: "nonblock"}')
      :variant==='gaze'
        ?source.replace('zoom: 2.5}), {...emotion.shocked(apprentice)', 'zoom: 2.0}), {...gaze.at(apprentice, master), mode: "nonblock"}, {...emotion.shocked(apprentice)')
          + `\n      - apprentice: '{...emotion.embarrassed(apprentice), mode: "nonblock"}……'\n`
        :source;
    const file=join(dir,'episode.yml');
    writeFileSync(file,script);
    const film=await compileEpisode(file,{
      registry:await loadAssetRegistry(library),plugins:await loadPlugins(library),
      speechTiming:({text})=>{
        const durationSec=id==='showcase-states'?1.2:seconds.get(text);
        if(!durationSec)throw Error('Missing beat duration for '+text);
        return {durationSec,markers:{}};
      },
    });
    return {...film,bindingConstraints:film.bindingConstraints.map(binding=>({...binding})),locationScenes:{},version:1,timebase:'seconds',duration:film.totalDuration,
      total:film.totalDuration,video:{width:1280,height:720,fps:24}} as const;
  } finally {rmSync(dir,{recursive:true,force:true});}
}
