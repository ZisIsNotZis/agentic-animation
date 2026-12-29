import {track} from "@anim/core/stdlib";

export function gasp(subject) {
  const durationSec = 0.46;
  return {durationSec,mode:"nonblock",*run(world) {
    track(world,"sfx",subject?.id,[{at:0,duration:durationSec,cue:"gasp",kind:"sfx",gain:.78,operation:"play"}]);
    yield durationSec;
  }};
}
export default gasp;
