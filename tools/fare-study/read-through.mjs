import {verifyDirection} from './direction.mjs';
import {readThrough} from './local-voice.mjs';
import {resolve} from 'node:path';

const root=resolve(process.argv[2]);
const directed=process.argv[3]==='--directed';
if(process.argv.length!==(directed?4:3))throw Error('Expected root [--directed]');
readThrough(root,'fare',directed,verifyDirection,(role,text)=>({
  pitch:{elder:.95,clerk:.76,chief:.67}[role],
  rate:role==='chief'?0:role==='elder'?-1:/快醒|来了！|我呀/.test(text)?3:1,
}));
