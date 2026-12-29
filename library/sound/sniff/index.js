import {track} from "@anim/core/stdlib";

export function sniff(subject) {
  const durationSec = 0.55;
  return {durationSec,mode:"nonblock",*run(world) {
    track(world,"sfx",subject?.id,[{at:0,duration:durationSec,cue:"sniff",kind:"sfx",gain:.78,operation:"play"}]);
    yield durationSec;
  }};
}
export default sniff;
