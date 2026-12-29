import {track} from "@anim/core/stdlib";

export function water() {
  const durationSec = 2.4;
  return {durationSec,mode:"nonblock",*run(world) {
    track(world,"sfx",undefined,[{at:0,duration:durationSec,cue:"water",kind:"sfx",gain:.85,operation:"play"}]);
    yield durationSec;
  }};
}
export default water;
