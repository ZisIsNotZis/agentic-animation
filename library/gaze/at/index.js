// gaze.at — generated from the authored recipe (docs/WORLD_PLUGIN_CONTRACT.md).
// Hand-polish freely; keep the descriptor contract: {durationSec, mode, run}.
import { track } from "@anim/core/stdlib";

const D = 0.35;

/**
 * Aim `subject`'s eyes at `target`.
 *
 * Both tracks belong to the SUBJECT. They used to be attached to `target.id`,
 * so `gaze.at(a, b)` turned b's eyes toward b while a kept staring ahead — and
 * swapping the arguments rendered byte-identical frames. The target id rides
 * along in the event payload; the compiler turns it into a signed targetX from
 * the scene's staged positions (compiler/index.ts resolveGazeGeometry), because
 * only the compiler knows where the two bodies actually stand.
 */
export function at(subject, target) {
  if (!subject || !target || subject.id === target.id) {
    throw new Error("gaze.at: subject and target must be two different instance handles");
  }
  return {
    durationSec: D,
    mode: "block",
    *run(world) {
      track(world, "bone", subject.id, [{ at: 0, duration: 0.11666666666666665, phase: "lead", action: "eyes travel first", parts: ["head"], target: target.id }, { at: 0.11666666666666665, duration: 0.11666666666666665, phase: "land", action: "head follows to the target", parts: ["head"], target: target.id }, { at: 0.2333333333333333, duration: 0.11666666666666665, phase: "hold", action: "maintain connection", parts: ["head"], target: target.id }]);
      track(world, "gaze", subject.id, [{ at: 0, duration: 0.35, phase: "lead", target: target.id, lead: "eyes", persistent: true, hold: 0.25 }]);
      yield D;
    },
  };
}

export default at;
