import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {repo} from '../stage-study.mjs';

const expected='59247a587be31610b60d1054e6becd5fa45e01ad300ef003cef6c79504d7a451';
export function verifyPayrollArchive(path=join(repo,'episodes/m7-transfer/dist/m7-transfer.mp4')){
  let bytes;
  try{bytes=readFileSync(path);}
  catch(cause){throw Error('Cannot read original register film '+path+' expected SHA256 '+expected,{cause});}
  if(createHash('sha256').update(bytes).digest('hex')!==expected)
    throw Error('Original register film changed at '+path+' expected SHA256 '+expected+'. Preserve edits and use a clean source copy.');
  return path;
}
