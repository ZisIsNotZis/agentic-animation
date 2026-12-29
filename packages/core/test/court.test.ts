import {test} from "node:test";
import assert from "node:assert/strict";
import {racketTouches} from "../src/motor/racket";

test("a rotating racket must meet the cork with its string bed, never the handle or skirt",()=>{
  const gear={x:100,y:100,rotation:90,aim:[0,-80] as [number,number],touchBox:{a:[-15,-95] as [number,number],b:[15,-65] as [number,number]}};
  const cork={a:[195,95] as [number,number],b:[200,105] as [number,number]};
  assert.equal(racketTouches(gear,cork),true);
  assert.equal(racketTouches({...gear,rotation:0},cork),false);
  assert.equal(racketTouches({...gear,x:99},cork),false);
  assert.equal(racketTouches({...gear,x:195},cork),false);
});
