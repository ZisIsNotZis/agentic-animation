import {mkdtempSync, mkdirSync, rmSync, writeFileSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {test} from "node:test";
import assert from "node:assert/strict";
import {compileEpisode} from "../src/compiler/index";
import {loadPlugins} from "../src/plugins";

// gaze.at used to attach BOTH its tracks to `target.id` and carry no direction,
// so `gaze.at(a, b)` aimed b's eyes at b, a kept staring ahead, and swapping the
// arguments rendered byte-identical frames (e2cbecb76281f897, #1050). The
// guard has to fail on exactly that mistake, not merely pass on the fix:
//
//   * the gaze track is housed on the SUBJECT,
//   * swapping the arguments changes the direction,
//   * the same expression is deterministic,
//   * the sign follows the staged geometry, not the argument order.

const EPISODE = (call: string) => `
episode: {id: gaze_guard, title: Gaze guard, language: en}
actors:
  left: {use: figure/x/left, voice: voice/x/left}
  right: {use: figure/x/right, voice: voice/x/right}
locations: {plain: {use: set/x/plain}}
objects: {}
scenes:
  - id: pair
    location: plain
    actors:
      left: {facing: right}
      right: {facing: left}
    script:
      - left: '{${call}}hello'
`;

type Sample = {
  /** The performance-track subject; evaluate.ts houses gaze by the CALL subject. */
  subject: string;
  /** The recipe track's OWN target — this is the field the library sets. */
  trackTarget: string | undefined;
  target: unknown;
  x: number;
  y: number;
};

async function compileGaze(call: string): Promise<Sample[]> {
  const root = mkdtempSync(join(tmpdir(), "anim-gaze-guard-"));
  try {
    const dir = join(root, "episodes", "demo");
    mkdirSync(dir, {recursive: true});
    const path = join(dir, "episode.yml");
    writeFileSync(path, EPISODE(call));
    const plugins = await loadPlugins("library");
    const compiled = await compileEpisode(path, {
      registry: (ref: string) => ({ref}),
      plugins,
      speechTiming: () => ({durationSec: 0.5}),
    });
    const samples: Sample[] = [];
    for (const track of compiled.performanceTracks ?? []) {
      for (const event of track.events) {
        const nested = (event as {tracks?: Array<{kind?: string; target?: string; events?: Array<Record<string, unknown>>}>}).tracks ?? [];
        for (const recipe of nested) {
          if (recipe.kind !== "gaze") continue;
          for (const item of recipe.events ?? []) {
            const value = (item.value ?? item) as Record<string, unknown>;
            samples.push({
              subject: track.subject,
              trackTarget: recipe.target,
              target: value.target,
              x: Number(value.targetX),
              y: Number(value.targetY),
            });
          }
        }
      }
    }
    return samples;
  } finally {
    rmSync(root, {recursive: true, force: true});
  }
}

test("gaze.at houses its eyeline on the SUBJECT, and swapping the arguments changes it", async () => {
  const forward = await compileGaze("gaze.at(left, right)");
  const backward = await compileGaze("gaze.at(right, left)");

  assert.equal(forward.length, 1, `gaze.at(left, right) emitted ${forward.length} gaze samples`);
  assert.equal(backward.length, 1, `gaze.at(right, left) emitted ${backward.length} gaze samples`);

  // The defect itself: the library attached the track to `target.id`, so the
  // gaze was DECLARED as belonging to the person being looked at. Assert on the
  // recipe's own target; the performance-track subject is the call subject and
  // is "left" either way, so asserting only that would miss the bug entirely.
  assert.equal(forward[0]!.trackTarget, "left",
    `gaze.at(left, right) declared its gaze on ${forward[0]!.trackTarget}, not on left`);
  assert.equal(backward[0]!.trackTarget, "right",
    `gaze.at(right, left) declared its gaze on ${backward[0]!.trackTarget}, not on right`);
  assert.equal(forward[0]!.subject, "left");
  assert.equal(backward[0]!.subject, "right");
  assert.equal(forward[0]!.target, "right");
  assert.equal(backward[0]!.target, "left");

  // Swapping must not be a no-op (the silent bug rendered identical frames).
  assert.notDeepEqual(
    [forward[0]!.x, forward[0]!.y],
    [backward[0]!.x, backward[0]!.y],
    "swapping subject and target produced the same direction - the silent bug is back",
  );

  // The sign follows the staged geometry: `right` is staged on +x.
  assert.ok(forward[0]!.x > 0, `left looking at right (staged on +x) must aim +x, got ${forward[0]!.x}`);
  assert.ok(backward[0]!.x < 0, `right looking at left (staged on -x) must aim -x, got ${backward[0]!.x}`);

  // Two actors on one ground line look level at each other.
  assert.equal(forward[0]!.y, 0, `a level eyeline must not tilt, got ${forward[0]!.y}`);
});

test("gaze.at is deterministic for the same expression", async () => {
  const once = await compileGaze("gaze.at(left, right)");
  const twice = await compileGaze("gaze.at(left, right)");
  assert.deepEqual(once, twice);
});

test("gaze.at refuses to aim an actor at itself", async () => {
  await assert.rejects(() => compileGaze("gaze.at(left, left)"), /two different instance handles/);
});
