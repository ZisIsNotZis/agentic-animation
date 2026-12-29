import {track} from "@anim/core/stdlib";

/** Direct edit: no lead-in, movement or time added to the dialogue timeline. */
export function cut(target, options) {
  const shot = typeof options === "object" && options !== null ? options.shot ?? "medium" : "medium";
  const zoom = (typeof options === "object" && options !== null ? options.zoom : options) ?? (target === undefined ? undefined : 1.6);
  if (!["medium", "close", "pair"].includes(shot)) throw new Error("camera.cut shot must be medium, close or pair");
  if (target !== undefined && (!target || typeof target.id !== "string")) throw new Error("camera.cut target must be a live instance");
  if (zoom !== undefined && (!Number.isFinite(zoom) || zoom <= 0)) throw new Error("camera.cut zoom must be positive and finite");
  return {
    mode: "nonblock", durationSec: 0,
    *run(world) {
      track(world, "camera", target?.id, [{at: 0, duration: 0, operation: "cut", shot, ...(target ? {target: target.id} : {}), ...(zoom === undefined ? {} : {zoom})}]);
    },
  };
}
export default cut;
