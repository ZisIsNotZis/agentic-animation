import {track} from "@anim/core/stdlib";

export function double_take() {
  const durationSec = .85;
  return {durationSec,mode:"nonblock",*run(world) {
    track(world,"sfx",undefined,[{at:0,duration:durationSec,cue:"double-take",kind:"sfx",gain:.65,operation:"play"}]);
    yield durationSec;
  }};
}
export default double_take;
