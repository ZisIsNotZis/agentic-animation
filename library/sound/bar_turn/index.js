import {track} from "@anim/core/stdlib";

export function bar_turn() {
  const durationSec = 2.9;
  return {durationSec,mode:"nonblock",*run(world) {
    track(world,"sfx",undefined,[{at:0,duration:durationSec,cue:"bar-turn",kind:"sfx",gain:.85,operation:"play"}]);
    yield durationSec;
  }};
}
export default bar_turn;
