import {track} from "@anim/core/stdlib";

export function drop(prop) {
  return {durationSec:0,mode:"nonblock",*run(world) {
    track(world,"sfx",undefined,[{at:0,onDrop:prop.id,duration:.105,cue:"stamp",kind:"sfx",gain:.72,operation:"play"}]);
  }};
}
export default drop;
