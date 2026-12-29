import {track} from "@anim/core/stdlib";

export function till() {
  const durationSec = .88;
  return {durationSec,mode:"nonblock",*run(world) {
    track(world,"sfx",undefined,[{at:0,duration:durationSec,cue:"till",kind:"sfx",gain:.65,operation:"play"}]);
    yield durationSec;
  }};
}
export default till;
