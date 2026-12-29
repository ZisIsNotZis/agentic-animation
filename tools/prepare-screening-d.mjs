import {verifyPayrollArchive} from './payroll-study/archive.mjs';
import {editions} from './screening-editions.mjs';
/** Assemble editable projects only. Each episode uses the normal anim CLI. */
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {existsSync,lstatSync,mkdirSync,mkdtempSync,readFileSync,renameSync,rmSync,writeFileSync} from 'node:fs';
import {dirname,join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {repo,studyDestination} from './stage-study.mjs';

const indexHash='c706bc2b6572f2e7c17d44fd64845e3dde556037e7ef7ec07180076494f4e6f5';
const sha=data=>createHash('sha256').update(data).digest('hex');

export function verifyTakes(dir,expected=indexHash){
  function readTake(name){
    const path=join(dir,name);
    try{return readFileSync(path);}
    catch(cause){throw Error('Cannot read '+path+'. Supply the original bundle after NEW_ROOT as TAKES (directory containing SHA256SUMS).',{cause});}
  }
  const index=readTake('SHA256SUMS');
  if(sha(index)!==expected)throw Error('Screening D–K requires the original SHA256SUMS in '+dir);
  const replacements=new Map();
  for(const line of index.toString().trimEnd().split(/\r?\n/)){
    const match=/^([a-f0-9]{64})  (yaml-[a-z]+\.\d+\.\d+\.wav)$/.exec(line);
    if(!match)throw Error('Invalid take entry: '+line);
    const [,digest,name]=match;
    const bytes=readTake(name);
    if(sha(bytes)!==digest)throw Error('Recording checksum mismatch: '+name);
    if(name.startsWith('yaml-loophole.5.')) replacements.set(name,bytes);
  }
  return replacements;
}

function requireNew(path){
  if(lstatSync(path,{throwIfNoEntry:false}))throw Error('Choose a new destination to preserve existing projects: '+path);
}

// Keep incomplete drafts off the final path, including on a late FFmpeg error.
export function assembleScreening(destination,build){
  requireNew(destination);
  const target=studyDestination(destination);
  const parent=dirname(target);
  mkdirSync(parent,{recursive:true});
  const draft=mkdtempSync(join(parent,'.screening-'));
  try{
    build(draft);
    requireNew(target);
    renameSync(draft,target);
  }catch(error){
    rmSync(draft,{recursive:true,force:true});
    throw error;
  }
}

if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){
  const flag=Object.keys(editions).find(key=>process.argv[2]==='--edition-'+key.toLowerCase());
  const edition=flag??'D';
  const cuts=editions[edition];
  const [dest,archive,...extra]=process.argv.slice(flag?3:2);
  if(!dest || dest.startsWith("--") || extra.length) throw Error('Usage: node tools/prepare-screening-d.mjs [--edition-e|--edition-f|--edition-g|--edition-h|--edition-i|--edition-j|--edition-k] NEW_ROOT [TAKES]');
  const root=resolve(dest);
  requireNew(root);
  const takes=archive?resolve(archive):join(repo,'../agentic-animation-evidence',indexHash.slice(0,16));
  const replacements=verifyTakes(takes);
  verifyPayrollArchive();
  assembleScreening(root,draft=>{
    const stage=(slug,study,...args)=>{
      try{
        execFileSync(process.execPath,[
          join(repo,'tools',study+'-study','prepare.mjs'),join(draft,slug),...args,
        ],{cwd:repo,stdio:['ignore','ignore','inherit']});
      }catch(cause){
        throw Error('Screening '+edition+' setup failed at '+slug+'. Fix the error above and retry with '+root,{cause});
      }
    };
    stage('comedy-voices','comedy','--cast','--ink','--takes',takes);
    for(const [name,bytes] of replacements){
      const file=join(draft,'comedy-voices','episodes','comedy-voices','audio',name);
      if(!existsSync(file))throw Error('Missing split request: '+file);
      writeFileSync(file,bytes);
    }
    stage('resale','comedy','--resale',cuts.resale,'--takes',takes);
    stage('club','club',cuts.club);
    stage('payroll','payroll','--archive',...cuts.payroll);
  });
  console.log('Screening '+edition+' projects ready in '+root);
}
