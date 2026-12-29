import {track} from "@anim/core/stdlib";

export function pour(subject, pot, cup) {
  if (!subject?.id || !pot?.id || !cup?.id || pot.id === cup.id)
    throw new Error("action.pour needs a host, teapot and distinct teacup");
  const durationSec = 2.4;
  return {durationSec, mode:"block", *run(world) {
    track(world,"motor",subject.id,[{at:0,duration:durationSec,intent:"pour",target:pot.id,cup:cup.id}]);
    yield durationSec;
  }};
}
export default pour;
