import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {simulateScene, type MotorIntent, type MotorScene, type MotorPropInput} from '../src/motor';
import type {Skeleton} from '../src/schemas/libraryMeta';

const artwork = JSON.parse(readFileSync(new URL('../../../library/figure/athlete_a/artwork.json', import.meta.url), 'utf8')) as {
  views: Record<keyof NonNullable<MotorScene['actors'][number]['skeletonViews']>, {skeleton: Skeleton}>;
};
const {front, back, side, quarter, quarter_back} = artwork.views;
const views = {front: front.skeleton, back: back.skeleton, side: side.skeleton,
  quarter: quarter.skeleton, quarter_back: quarter_back.skeleton};
const groundY = 691.2;
const x = 917.76;
const held: MotorPropInput = {id: 'bottle', x: 960, y: 447.6, size: [48, 65], intents: []};
const target: MotorPropInput = {id: 'scroll', x: 960, y: 447.6, size: [72, 16], intents: []};
const at = 1;
const distance = (a: readonly number[], b: readonly number[]) => Math.hypot(a[0]! - b[0]!, a[1]! - b[1]!);

function bake(hand: 'hand_r' | 'hand_l', intents: MotorIntent[]) {
  const actor: MotorScene['actors'][number] = {id: 'actor', x, groundY, facing: 1, scale: .88, skeletonViews: views, intents};
  return simulateScene({durationSec: 3, groundY, actors: [actor],
    resolveX: id => id === target.id ? target.x : undefined,
    props: [{...held, heldBy: {actor: actor.id, hand}}, target],
  });
}

for (const hand of ['hand_r', 'hand_l'] as const) {
  const side = hand === 'hand_r' ? 'right' : 'left';
  test(`occupied ${side} pickup: bounded attempt and withdrawal keep the existing grip`, () => {
    const refusal: MotorIntent = {at, duration: 1, intent: 'grab', target: target.id, hand};
    const movie = bake(hand, [refusal]);
    const frames = movie.actors.actor!;
    const palm = hand === 'hand_r' ? 'reach' : 'reachL';
    const hold = hand === 'hand_r' ? 'holds' : 'holdsL';
    const carry = frames[23]![palm]!;
    const after = frames.slice(24);
    const aim = [target.x, target.y];
    const bottle = movie.props.bottle!;
    const grip = [bottle[23]!.x - carry[0], bottle[23]!.y - carry[1]];
    assert.deepEqual(movie.diagnostics, [`pickup refused: actor cannot pick up scroll with the ${side} hand at 1.000s; that hand is holding bottle`]);
    assert.ok(frames.every(f => f[hold] === held.id));
    assert.ok(after.some(f => distance(f[palm]!, aim) < distance(carry, aim) - 5), 'palm must move toward the requested prop');
    assert.ok(distance(after.at(-1)![palm]!, carry) < .5, 'palm must return to carry');
    assert.ok(movie.props.scroll!.every(p => p.x === target.x && p.y === target.y));
    for (let i = 24; i < frames.length; i++) {
      const p = bottle[i]!, h = frames[i]![palm]!;
      assert.ok(distance([p.x - h[0], p.y - h[1]], grip) < .01, 'bottle must travel on the same grip');
    }
  });
}

test('arriving for a pickup refuses a different prop, not one already in the hand', () => {
  const arrive: MotorIntent = {at, duration: 1, intent: 'move', target: target.id, grab: target.id};
  const refused = bake('hand_r', [arrive]);
  assert.match(refused.diagnostics?.[0] ?? '', /actor cannot pick up scroll with the right hand at .*; that hand is holding bottle/);
  assert.equal(refused.diagnostics?.length, 1);
  assert.ok(refused.actors.actor!.every(f => f.holds === held.id));
  assert.ok(refused.props.scroll!.every(p => p.x === target.x && p.y === target.y));
  const same = bake('hand_r', [{...arrive, grab: held.id}]);
  assert.equal(same.diagnostics, undefined);
  assert.ok(same.actors.actor!.every(f => f.holds === held.id));
});
