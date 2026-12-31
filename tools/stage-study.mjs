/** Assemble a disposable project. The regular anim CLI owns all production. */
import {cpSync,existsSync,mkdirSync,readFileSync,realpathSync,symlinkSync,writeFileSync} from 'node:fs';
import {dirname,isAbsolute,join,relative,resolve,sep} from 'node:path';

import {generateCues} from './audio-qa/generate-cues.mjs';

export const repo=realpathSync(resolve(import.meta.dirname,'..'));

function contains(parent,child) {
  const path=relative(parent,child);
  return path==='' || (!isAbsolute(path) && !path.startsWith('..'+sep) && path!=='..');
}

export function studyDestination(destination) {
  if(!destination) throw new Error('Pass a new disposable directory outside the repository');
  const supplied=resolve(destination);
  let parent=supplied;
  while(!existsSync(parent)) parent=dirname(parent);
  const root=resolve(realpathSync(parent),relative(parent,supplied));
  if(contains(repo,root)||contains(root,repo)) throw new Error('Draft must be outside and cannot contain the source repository');
  return root;
}

export function stageStudy(destination,study) {
  const root=studyDestination(destination);
  if(existsSync(root)) throw new Error('Existing destination: choose a new path to preserve prior work');
  if(!['tea','bar','rally','comedy','club','payroll','fare'].includes(study)) throw new Error('Unknown study');
  mkdirSync(dirname(root),{recursive:true});
  mkdirSync(root);
  cpSync(join(repo,'library'),join(root,'library'),{recursive:true});
  generateCues(root,{missingOnly:true});
  symlinkSync(join(repo,'node_modules'),join(root,'node_modules'),'junction');
  writeFileSync(join(root,'package.json'),JSON.stringify({private:true,type:'module'}));
  const config=JSON.parse(readFileSync(join(repo,'anim.config.json'),'utf8'));
  config.adapters.tts='dir';
  config.render.encode={codec:'h264'};
  writeFileSync(join(root,'anim.config.json'),JSON.stringify(config,null,2)+'\n');
  mkdirSync(join(root,'episodes'));
  if(study!=='comedy'){
    const episode=join(root,'episodes',study);
    mkdirSync(episode);
    cpSync(join(import.meta.dirname,study+'-study','episode.yml'),join(episode,'episode.yml'));
  }
  return root;
}

/** Fail on drift instead of silently preparing the wrong cut. */
export function editDraft(path,changes) {
  let text=readFileSync(path,'utf8');
  for(const [before,after] of changes) {
    if(!text.includes(before) || text.indexOf(before)!==text.lastIndexOf(before))
      throw new Error('Expected exactly one '+before+' in '+path);
    text=text.replace(before,()=>after);
  }
  writeFileSync(path,text);
}
