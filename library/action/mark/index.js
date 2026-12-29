// action.mark — leave visible marks ON an object's own surface.
//
// One call = one STROKE by default. `count` consecutive strokes read as a tally
// that grows one mark at a time, and the renderer draws every mark whose event
// has STARTED by the current frame, so they accumulate.
//
// Why one call and not N: an inline call in a line with no speech timing
// metadata resolves its marker through speechMarker() (compiler/index.ts:776),
// whose last resort takes the FIRST word boundary — so N separate author calls
// would stack N marks on the same instant. One call with N staggered events
// resolves exactly ONE marker, so the tally works with no compiler change and
// costs the mix no extra silence (the strokes share the beat, not a slot each).
//
// The strokes are spread across the call's own duration, so each one lands on a
// different frame and the viewer reads "he keeps signing" rather than one jump.
//
// This lives in the `action` namespace, not `prop`, on purpose: the compiler
// classifies every `prop.*` call as a state change (STATE_NAMESPACES in
// packages/core/src/compiler/index.ts), which gives it zero duration and never
// advances the cursor.
//
// Generic by design: the object is whatever the author names — a scroll's
// sign-ins, a checklist's ticks, a crate's stencils.
import { track } from "@anim/core/stdlib";

/** Per-stroke beat: long enough to be a visible "dab", short enough that four
 *  strokes fit inside a normal spoken sentence. */
const STROKE = 0.22;

/**
 * @param subject the actor making the mark
 * @param target  the object receiving it
 * @param options.count number of strokes (default 1)
 * @param options.kind  optional mark shape (default "tally")
 */
export function mark(subject, target, options = {}) {
  const kind = typeof options.kind === "string" && options.kind ? options.kind : "tally";
  const count = Math.max(1, Math.floor(Number(options.count ?? 1)) || 1);
  // A single stroke keeps the original 0.3 s beat, so every existing episode
  // (including this library's own contract tests) compiles byte for byte as
  // before; a train divides that same beat into one slot per stroke.
  const interval = options.intervalSec ?? STROKE;
  if (!Number.isFinite(interval) || interval < 0.001) {
    throw new Error("action.mark: intervalSec must be at least 0.001 seconds");
  }
  const durationSec = count === 1 ? 0.3 : +(count * interval).toFixed(3);
  const perStroke = +(durationSec / count).toFixed(6);
  return {
    durationSec,
    mode: "block",
    *run(world) {
      // The writing hand goes to the page, so the mark reads as made by him.
      // Held for the whole train: one reach, not one retract per stroke.
      track(world, "motor", subject.id, [{ at: 0, duration: durationSec, intent: "point", target: target.id }]);
      // N staggered marks on the surface. `operation: "mark"` is what
      // marksOf() counts (studio/performance/evaluate.ts:1183).
      const events = Array.from({ length: count }, (_, i) => ({
        at: +(i * perStroke).toFixed(3),
        duration: perStroke,
        operation: "mark",
        mark: kind,
        by: subject.id,
      }));
      track(world, "object", target.id, events);
      if (options.stamp === true) {
        track(world, "sfx", undefined, events.map(({at},i) => ({
          at, duration: .105, cue: "stamp", kind: "sfx", operation: "play",
          gain: i === 0 ? .6 : i === count - 1 ? .68 : .48,
        })));
      }
      yield durationSec;
    },
  };
}

export default mark;
