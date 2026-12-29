import {mkdtempSync, mkdirSync, writeFileSync, rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {compileEpisode} from '../src/compiler/index';
import {loadAssetRegistry} from '../src/assets/registry';
import {loadPlugins} from '../src/plugins';

// TWO `pose.orient` calls in ONE scene, the shape a screenwriter writes when a
// character looks at A and then at B.
//
// `pose.orient` is `nonblock` (library/pose/orient/index.js), so a line that
// carries no speech starts at the group start — exactly like the line above it.
// Two such lines therefore declare two orientations for the SAME frame, and a
// body has one orientation per frame: the later declaration wins and the earlier
// one is dropped. That is correct as body state; what was wrong is that it
// happened SILENTLY. Measured on the bytes before the guard (speech fixed at
// 0.5 s, real compileEpisode): `right` then `left` with no dialogue rendered
// only `left`, with an empty stderr; the same pair with a line of dialogue on
// each rendered both, at f0 and f12.
//
// So the guard's job is narrow: say so when two different orientations land on
// the same frame, and stay quiet otherwise. The negative cases are what keep it
// honest — a check that warns about every pair would pass case 1 and be useless.

const REPO = fileURLToPath(new URL('../../..', import.meta.url));

const EPISODE = (script: readonly string[]) => `
episode: {id: orient_collision, title: Orient collision, language: en}
actors:
  lin: {use: figure/athlete_a, voice: voice/zh/awei}
locations: {plain: {use: set/qingyun_courtyard}}
objects: {}
scenes:
  - id: pair
    location: plain
    actors:
      lin: {facing: right}
    script:
${script.join('\n')}
`;

async function compileAndCapture(script: readonly string[]): Promise<{warnings: string[]; totalDuration: number}> {
  const root = mkdtempSync(join(tmpdir(), 'anim-orient-collision-'));
  const dir = join(root, 'episodes', 'demo');
  mkdirSync(dir, {recursive: true});
  const path = join(dir, 'episode.yml');
  writeFileSync(path, EPISODE(script));
  const registry = await loadAssetRegistry(resolve(REPO, 'library'));
  const plugins = await loadPlugins(resolve(REPO, 'library'));
  const written: string[] = [];
  const original = process.stderr.write.bind(process.stderr);
  (process.stderr as unknown as {write: (chunk: unknown) => boolean}).write = (chunk: unknown) => {
    written.push(String(chunk));
    return true;
  };
  try {
    const compiled = await compileEpisode(path, {registry, plugins, speechTiming: () => ({durationSec: 0.5, markers: {}})});
    return {warnings: written, totalDuration: compiled.totalDuration};
  } finally {
    (process.stderr as unknown as {write: typeof original}).write = original;
    rmSync(root, {recursive: true, force: true});
  }
}

const orientWarnings = (warnings: readonly string[]) => warnings.filter((line) => line.includes('pose.orient'));

test('two different orientations on the same frame are reported, not silently dropped', async () => {
  const {warnings} = await compileAndCapture([
    '      - lin: "{pose.orient(lin, \\"right\\")}"',
    '      - lin: "{pose.orient(lin, \\"left\\")}"',
  ]);
  const hits = orientWarnings(warnings);
  assert.equal(hits.length, 1,
    `exactly one warning for the collision (got ${hits.length}); before the guard stderr was empty and one turn simply vanished`);
  assert.match(hits[0]!, /right/);
  assert.match(hits[0]!, /left/);
  assert.match(hits[0]!, /lin/, 'the warning must name the actor so an author can find the line');
});

test('two orientations a blocking beat apart are NOT reported', async () => {
  // Dialogue on each line is the authoring that already worked: the turns land
  // on different frames (f0 and f12), so nothing is lost and nothing is said.
  const {warnings} = await compileAndCapture([
    '      - lin: "{pose.orient(lin, \\"right\\")}look at him."',
    '      - lin: "{pose.orient(lin, \\"left\\")}now look away."',
  ]);
  assert.deepEqual(warnings, [],
    'a pair that lands on different frames must stay silent, or the build cries wolf on correct scripts');
});

test('two declarations of the SAME orientation on one frame are not a collision', async () => {
  const {warnings} = await compileAndCapture([
    '      - lin: "{pose.orient(lin, \\"right\\")}"',
    '      - lin: "{pose.orient(lin, \\"right\\")}"',
  ]);
  assert.deepEqual(warnings, [],
    'repeating one orientation is redundant, not a lost turn');
});
