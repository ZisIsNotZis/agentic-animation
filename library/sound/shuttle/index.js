import {track} from "@anim/core/stdlib";

export function shuttle(prop, options = {}) {
  return {durationSec:0,mode:"nonblock",*run(world) {
    const cues=[{at:0,onStrike:prop.id,duration:.16,cue:"shuttle-hit",kind:"sfx",gain:.85,operation:"play"}];
    if(options.landing===true) cues.push({at:0,onDrop:prop.id,duration:.18,cue:"shuttle-land",kind:"sfx",gain:.58,operation:"play"});
    track(world,"sfx",undefined,cues);
  }};
}
export default shuttle;
