import {resolve} from 'node:path';
import {verifyDirection} from '../fare-study/direction.mjs';
import {readThrough} from '../fare-study/local-voice.mjs';

const digest='c664fb5dcd9d43325752673adcd8ad6f544d0cb4f372892950d2d794c2bc653e';
readThrough(resolve(process.argv[2]),'quota',true,sheet=>verifyDirection(sheet,digest),(role,text)=>({
  pitch:{player:.81,clerk:1.01}[role],
  rate:role==='clerk'?0:/快，|并到|毛巾/.test(text)?2:1,
}));
