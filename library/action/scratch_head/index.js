// action.scratch_head — generated from the authored recipe (docs/WORLD_PLUGIN_CONTRACT.md).
// Hand-polish freely; keep the descriptor contract: {durationSec, mode, run}.
import { track } from "@anim/core/stdlib";

const D = 2.5;

// The reach stops at 80% of the head-box centre, and that number is measured,
// not styled. actorPose.ts:546 solves the arm onto the head-box CENTRE and at
// full reach the wrist ends up UNDER the painted head: the head part is drawn
// after the arms (ArtFigure.tsx:115), so 32.5% of the drawn hand is painted
// over and the beat reads as "hand on the head". Measured over the reach axis
// (magenta hand block, head drawn vs head emptied, screen pixels):
//   k=1.00 visible 0.675, hand 5.0 px from the head
//   k=0.80 visible 0.970, hand 3.0 px from the head   <- contact, and readable
//   k=0.75 visible 1.000, hand 41.1 px from the head  <- stops being contact
// 0.80 is the last point that touches. Below it the hand leaves the head.
// Evidence: .scratch/2026-12-09-scratch-contour/ (RESULT.md, count4/count5).
const REACH = 0.8;

export function scratch_head(subject) {
  return {
    durationSec: D,
    mode: "block",
    *run(world) {
      track(world, "bone", undefined, [{
        at: 0, duration: 2.5, phase: "scratch", intensity: REACH, rub: 2,
        action: "hand rises beside the head and the fingertips rub the hairline",
        parts: ["arm_u_r","arm_l_r","hand_r","head"],
      }]);
      // `rub` is the hand's path ALONG the hair: the motor adds an out-and-back
      // stroke to the solved reach, windowed to the contact span, so the beat
      // moves instead of holding one pose. 2 deg is measured, and the number came
      // DOWN after looking at the render: at 7 the hand swung out and the palm
      // turned to camera, which reads as a wave rather than a scratch -- the far
      // frame of that stroke is plainly a raised open hand. The hair-only scan
      // explains why 7 looked safe and was not: the minimum distance from any
      // hand pixel to any hair pixel stays 1.4-2.2 px at EVERY amplitude,
      // because the heel of the palm keeps touching the hairline while the
      // fingers swing clear. At 2 deg the drawn hand moves 13.9 px and stays
      // flat against the hair.
      // Evidence: .scratch/2026-12-10-scratch-rub/ (read_shair.py, amp2/, RESULT.md).

      track(world, "expression", undefined, [{ at: 0, duration: 0.8, phase: "search", name: "awkward", emotion: "awkward", brow: "knit", eyes: "upward", mouth: "small", intensity: 0.55 }]);
      yield D;
    },
  };
}

export default scratch_head;
