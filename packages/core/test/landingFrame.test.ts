import test from 'node:test';
import assert from 'node:assert/strict';
import {landingFrame} from '../src/compiler/landingFrame';
import type {MotorTrajectory} from '../src/motor';

test('impact follows only the first visible fall starting within the subscription', () => {
  const motor: MotorTrajectory = {
    props:{cup:[false,true,true,false,false,true,false,true].map(falling=>({x:0,y:0,falling}))},
    actors:{person:Array.from({length:8},()=>({x:0,lean:0,facing:1,walk:0}))},
  };
  assert.equal(landingFrame(motor,'cup',0),3);
  assert.equal(landingFrame(motor,'cup',1),3);
  assert.equal(landingFrame(motor,'cup',2),6);
  assert.equal(landingFrame(motor,'cup',7),undefined);
  assert.equal(landingFrame(motor,'other',0),undefined);
  const catcher=motor.actors.person![3]!;
  catcher.holds='cup';
  assert.equal(landingFrame(motor,'cup',0),undefined);
  delete catcher.holds;
  catcher.holdsL='cup';
  assert.equal(landingFrame(motor,'cup',0),undefined);
});
