import {mkdtempSync, mkdirSync, writeFileSync, rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {test} from "node:test";
import assert from "node:assert/strict";
import {compileEpisode} from "../src/compiler/index";
import {projectPropAim, resolvePropPlacement, type PropAimPlacement} from "../src/compiler/propAim";

// A prop answers two questions with two declarations (#910): `placement.body`
// is CONTACT only, and the anchor is `placement.aim` — or, per episode, the
// object instance's own `anchor`.
//
// The scene IR exposes the BAKE (frames), not the motor's input record, so the
// projection and the pin are pinned here as the pure seam the compiler calls.
// End to end, `episodes/a-rally` is the proof: its bake reproduces the accepted
// beats only with the pin applied.

const SHUTTLE: {placement: PropAimPlacement} = {placement: {base: 160, size: [200, 160], body: [52, 12, 148, 146]}};

test("the anchor defaults to the frame centre, one art unit from the contact box's centre", () => {
  const placement = SHUTTLE.placement;
  assert.deepEqual(projectPropAim(placement, 1), [0, -80]);
  // The contact box's centre would be ((52+148)/2-100, (12+146)/2-160) = (0, -81).
  // One art unit apart, so this cannot pass by reading the box by accident.
  assert.notDeepEqual(projectPropAim(placement, 1), [0, -81]);
});

test("a declared aim wins over the frame centre and projects like grip.at", () => {
  const placement = {...SHUTTLE.placement, aim: [100, 79] as [number, number]};
  assert.deepEqual(projectPropAim(placement, 1), [0, -81]);
  // A staged scale multiplies both axes, exactly as it does for grip.at.
  assert.deepEqual(projectPropAim(placement, 2), [0, -162]);
});

test("an episode pin replaces the asset's aim without touching the contact box", () => {
  const resolved = resolvePropPlacement(SHUTTLE.placement, [100, 79])!;
  assert.deepEqual(resolved.aim, [100, 79]);
  assert.deepEqual(resolved.body, [52, 12, 148, 146], "the pin is not a contact change");
  assert.deepEqual(projectPropAim(resolved, 1), [0, -81]);
  // The asset payload itself is untouched: a second episode can disagree.
  assert.equal((SHUTTLE.placement as {aim?: unknown}).aim, undefined);
  assert.notDeepEqual(projectPropAim(resolvePropPlacement(SHUTTLE.placement, undefined), 1),
    projectPropAim(resolved, 1));
});

const EPISODE = (objectLine: string) => `
episode: {id: anchor, title: Anchor, language: en}
actors: {lin: {use: figure/x/lin, voice: voice/x/lin}}
locations: {hall: {use: set/x/hall}}
objects:
  shuttle:
    use: prop/x/shuttle
${objectLine}scenes:
  - id: serve
    location: hall
    actors: {lin: {facing: audience}}
    objects: {shuttle: center}
    script:
      - lin: "hello"
`;

async function compiles(objectLine: string) {
  const root = mkdtempSync(join(tmpdir(), "anim-anchor-"));
  try {
    const dir = join(root, "episodes", "demo");
    mkdirSync(dir, {recursive: true});
    const episodePath = join(dir, "episode.yml");
    writeFileSync(episodePath, EPISODE(objectLine));
    return await compileEpisode(episodePath, {
      registry: (ref: string) => (ref === "prop/x/shuttle" ? SHUTTLE : {}),
      plugins: [{category: "action", manifest: {}, namespace: {}}],
      speechTimingProvider: () => ({durationSec: 0.5}),
    });
  } finally {
    rmSync(root, {recursive: true, force: true});
  }
}

test("an object instance may declare an anchor; the episode compiles", async () => {
  const compiled = await compiles("    anchor: [100, 79]\n");
  assert.equal(compiled.sceneTrack.length, 1);
  assert.equal((SHUTTLE.placement as {aim?: unknown}).aim, undefined, "resolving never writes the asset");
});

test("a malformed anchor fails the episode schema instead of being ignored", async () => {
  await assert.rejects(compiles("    anchor: [100]\n"), /anchor|Tuple|array/i);
  await assert.rejects(compiles("    anchor: [\"a\", \"b\"]\n"), /anchor|Tuple|number/i);
  await assert.rejects(compiles("    anchor: [100, 79, 3]\n"), /anchor|Tuple/i);
  await assert.rejects(compiles("    anchor: 100\n"), /anchor|Tuple|object|array/i);
});
