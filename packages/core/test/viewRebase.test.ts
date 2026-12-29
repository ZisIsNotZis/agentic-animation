import {test} from 'node:test';
import assert from 'node:assert/strict';
import {nativeDraftArtworkFixture} from './helpers/figureArtwork';
import {solveSkeleton,plantedLegAngles} from '../src/motor/skeleton';
import {resolveWholeBodyProposal,type WholeBodyState,type WholeBodyActor} from '../src/motor/wholeBodyProposal';

/** A native actor standing in ONE view, anchored by that view's rest soles. */
async function standing(side: 'front'|'side'|'quarter' = 'front'): Promise<WholeBodyState> {
  const art = await nativeDraftArtworkFixture();
  const skeleton = art.views[side].skeleton;
  const x = 500, y = 650, scale = .88;
  const targets = Object.fromEntries(['l', 'r'].map(s => {
    const f = skeleton.joints[`foot_${s}`]!;
    return [s, [x + (f[0] - skeleton.space.width / 2) * scale, y + (f[1] - skeleton.space.height) * scale]];
  })) as {l:[number,number];r:[number,number]};
  return {actors:{hero:{skeleton, x, y, scale, flipped:false, pose:{}, footTargets:targets,
    support:{l:targets.l, r:targets.r}, soleOffset:{l:y - targets.l[1], r:y - targets.r[1]}}}, props:{}};
}

/** The world offset a view change re-registers each stance anchor by: the
 *  difference between the two drawings' rest soles at the same placement. */
function reRegistration(from: {space:{width:number;height:number};joints:Record<string,[number,number]>},
  to: {space:{width:number;height:number};joints:Record<string,[number,number]>},
  x: number, y: number, scale: number) {
  const at = (sk: typeof from, s: 'l'|'r'): [number, number] => {
    const f = sk.joints[`foot_${s}`]!;
    return [x + (f[0] - sk.space.width / 2) * scale, y + (f[1] - sk.space.height) * scale];
  };
  return {l: [at(to,'l')[0] - at(from,'l')[0], at(to,'l')[1] - at(from,'l')[1]] as [number,number],
          r: [at(to,'r')[0] - at(from,'r')[0], at(to,'r')[1] - at(from,'r')[1]] as [number,number]};
}

/** Apply a view change the way the motor does: swap the drawing and move every
 *  stance anchor (and its target) by the re-registration offset. */
async function switchedTo(from: 'front'|'side', to: 'front'|'side') {
  const state = await standing(from), art = await nativeDraftArtworkFixture();
  const a = state.actors.hero!;
  const shift = reRegistration(a.skeleton, art.views[to].skeleton, a.x, a.y, a.scale);
  const moved = (p: [number,number], s: 'l'|'r'): [number,number] => [p[0] + shift[s][0], p[1] + shift[s][1]];
  // SABOTAGE-POINT: the marker below is what lets the proposal tell a swapped
  // drawing from a snap. Deleting it must turn test 1 red.
  const next: WholeBodyActor = {
    ...a, skeleton: art.views[to].skeleton,
    footTargets: {l: moved(a.footTargets.l,'l'), r: moved(a.footTargets.r,'r')},
    support: {l: moved(a.support.l!,'l'), r: moved(a.support.r!,'r')},
    soleOffset: {l: a.y - moved(a.footTargets.l,'l')[1], r: a.y - moved(a.footTargets.r,'r')[1]},
    viewShift: shift,
  };
  return {before: state, after: next};
}

test('a view change is a re-registration, not a limb motion: rate gates skip for that substep only',async()=>{
  const {before, after} = await switchedTo('front','side');
  const result = resolveWholeBodyProposal(
    {accepted: before, dt: 1/120, time: 3, maxAttempts: 1, presentationTimes: []},
    () => ({state: {actors:{hero: after}, props:{}}, samples: [], events: []}));
  assert.equal(result.accepted, true, JSON.stringify(result.rejections));
});

test('the same swap WITHOUT the marker is refused by the joint rate gate',async()=>{
  const {before, after} = await switchedTo('front','side');
  const unmarked = {...after}; delete (unmarked as any).viewShift;
  const result = resolveWholeBodyProposal(
    {accepted: before, dt: 1/120, time: 3, maxAttempts: 1, presentationTimes: []},
    () => ({state: {actors:{hero: unmarked}, props:{}}, samples: [], events: []}));
  assert.equal(result.accepted, false, 'a snap with no view-change marker must still be refused');
  assert.ok(result.rejections.some(r => r.constraint === 'joint-rate'),
    'and it must be the rate gate that refuses it');
});

test('off the view-change substep a hip_r overrun is still refused',async()=>{
  const state = await standing('front'), hero = state.actors.hero!;
  // Move the BODY 30 px while the stance feet keep their anchors: every hip rides
  // with the body, so this is a hip displacement with no drawing change at all.
  const kicked: WholeBodyActor = {...hero, x: hero.x + 30};
  const result = resolveWholeBodyProposal(
    {accepted: state, dt: 1/120, time: 3, maxAttempts: 1, presentationTimes: []},
    () => ({state: {actors:{hero: kicked}, props:{}}, samples: [], events: []}));
  assert.equal(result.accepted, false);
  assert.ok(result.rejections.some(r => r.constraint === 'joint-rate' && r.joint?.startsWith('hip_')),
    `expected a hip_r joint-rate refusal, got ${JSON.stringify(result.rejections)}`);
});

test('consistency gates still run on a view change: a lying solo anchor is refused',async()=>{
  const {before, after} = await switchedTo('front','side');
  const lying: WholeBodyActor = {...after, soleOffset: {l: after.soleOffset.l + 4, r: after.soleOffset.r}};
  const result = resolveWholeBodyProposal(
    {accepted: before, dt: 1/120, time: 3, maxAttempts: 1, presentationTimes: []},
    () => ({state: {actors:{hero: lying}, props:{}}, samples: [], events: []}));
  assert.equal(result.accepted, false, 'sole-height must still hold on the new drawing');
  assert.ok(result.rejections.some(r => r.constraint === 'sole-height'),
    `expected a sole-height refusal, got ${JSON.stringify(result.rejections)}`);
});
