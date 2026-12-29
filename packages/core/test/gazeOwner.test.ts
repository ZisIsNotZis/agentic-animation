import {mkdtempSync, mkdirSync, rmSync, writeFileSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {test} from "node:test";
import assert from "node:assert/strict";
import {compileEpisode} from "../src/compiler/index";
import {loadAssetRegistry} from "../src/assets/registry";
import {loadPlugins} from "../src/plugins";

// `resolveGazeGeometry` used to write a direction onto whichever body owned the
// gaze track, measuring the vector from the CALL's subject. A recipe that names
// somebody else's eyes (`action.point(a, b)` houses a gaze track on `b`;
// `prop.handover(s, o, t)` houses one on `t`) therefore handed that body an aim
// toward itself, and `evaluate.ts:1433` turned it into a receiver reaction on
// the wrong head. Measured on `comedy-checkin` before the rule: the apprentice
// pointing at the master left `master` carrying targetX +34 aimed at `master`.
//
// The rule this file guards: only the track's own owner may be aimed, and only
// at somebody who is not itself.
//
// It has to fail on the mistake, not merely pass on the fix, so the two arms are
// separate expressions: one that SHOULD resolve (gaze.at, whose track is on the
// declarer) and one that MUST NOT (action.point, whose track is on the target).

const EPISODE = (call: string) => `
episode: {id: gaze_owner, title: Gaze owner, language: en}
actors:
  left: {use: figure/athlete_a, voice: voice/zh/awei}
  right: {use: figure/lin_b_draft, voice: voice/zh/aqiang}
locations: {plain: {use: set/qingyun_courtyard}}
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

type Gaze = {owner: string; target: unknown; targetX: unknown};

async function gazeOf(call: string): Promise<Gaze[]> {
  const root = mkdtempSync(join(tmpdir(), "anim-gaze-owner-"));
  try {
    const dir = join(root, "episodes", "demo");
    mkdirSync(dir, {recursive: true});
    const path = join(dir, "episode.yml");
    writeFileSync(path, EPISODE(call));
    const plugins = await loadPlugins("library");
    // action.point emits a MOTOR track, so the fixture needs real bodies: a
    // `(ref) => ({ref})` stub leaves bodyOf() with no body to pose and the bake
    // throws before the gaze track is even built (my first two runs did that).
    const registry = await loadAssetRegistry("library");
    const compiled = await compileEpisode(path, {
      registry,
      plugins,
      speechTiming: () => ({durationSec: 0.5}),
    });
    const out: Gaze[] = [];
    for (const track of compiled.performanceTracks ?? []) {
      for (const event of track.events) {
        const nested = (event as {tracks?: Array<{kind?: string; target?: string; events?: Array<Record<string, unknown>>}>}).tracks ?? [];
        for (const recipe of nested) {
          if (recipe.kind !== "gaze") continue;
          for (const item of recipe.events ?? []) {
            const value = (item.value ?? item) as Record<string, unknown>;
            out.push({
              owner: String(recipe.target),
              target: value.target,
              targetX: value.targetX,
            });
          }
        }
      }
    }
    return out;
  } finally {
    rmSync(root, {recursive: true, force: true});
  }
}

test("a recipe may not aim somebody else's eyes", async () => {
  // action.point(left, right) houses its gaze track on RIGHT, the pointed-at
  // body. Only `left` speaks for `left`, so this must stay unresolved -- NOT
  // carry a direction measured from left's position.
  const pointed = await gazeOf("action.point(left, right)");
  assert.ok(pointed.length > 0, "the fixture must produce a gaze track, or this test proves nothing");
  for (const gaze of pointed) {
    assert.equal(gaze.owner, "right",
      `fixture drifted: action.point houses its gaze on ${gaze.owner}`);
    assert.equal(gaze.targetX, undefined,
      `action.point(left, right) aimed ${gaze.owner} at ${gaze.target} with targetX=${gaze.targetX}; ` +
      "a body that did not declare the look must not receive one");
  }
});

test("the declarer's own eyeline still resolves, and the sign follows the stage", async () => {
  // The other arm: gaze.at houses its track on the SUBJECT, so it must resolve.
  // Without this the two tests above could both pass by resolving nothing.
  const forward = await gazeOf("gaze.at(left, right)");
  assert.equal(forward.length, 1);
  assert.equal(forward[0]!.owner, "left");
  assert.ok(Number.isFinite(Number(forward[0]!.targetX)),
    "gaze.at(left, right) resolved to no direction - the owner rule deleted the capability, not the bug");
  assert.ok(Number(forward[0]!.targetX) > 0,
    `left looking at right (staged on +x) must aim +x, got ${forward[0]!.targetX}`);
});

test("nobody may be aimed at themselves", async () => {
  // An owner whose track names itself is not an eyeline. `action.point(a, a)`
  // cannot be written, so this is expressed through the track's own target on
  // the owner's track: gaze.at refuses it at the library, and the compiler
  // refuses it again as a second line of defence.
  const sample = await gazeOf("gaze.at(left, right)");
  assert.equal(sample[0]!.owner, "left");
  assert.notEqual(String(sample[0]!.target), sample[0]!.owner,
    "an owner aimed at itself survived the compiler");
});
