
import {test} from 'node:test';
import assert from 'node:assert/strict';
// Why this file exists
//   viewRebase.test.ts checks the swap SUBSTEP: the capture that carries
//   `viewShift` is exempted from the rate gates. That is not the whole story.
//   `resolveWholeBodyProposal` also re-validates every presentation sample
//   against the PREVIOUS frame (`presentationReference`). When the swap falls
//   inside a frame, neither capture carries `viewShift` -- the reference frame
//   was taken before the swap and the sample after it -- so the frame
//   comparison refused a view change the substep comparison had accepted.
//   On the real episode that refusal is the one that reads as
//   `whole-body proposal exhausted: master at 3.375s; stance-drift/foot_r 14.822`.
//
// This test drives the real proposal input, with a presentation sample whose
// reference frame predates the swap. It goes RED if the frame comparison loses
// the re-registration; it is the guard for the accumulated marker.

/** One actor, one drawing, anchored by that drawing's rest soles. */
async function standing(view: 'front'|'side', x = 500, y = 650, scale = .88) {
  const {nativeDraftArtworkFixture} = await import('./helpers/figureArtwork');
  const art = await nativeDraftArtworkFixture();
  const skeleton = art.views[view].skeleton;
  const targets = Object.fromEntries(['l', 'r'].map(s => {
    const f = skeleton.joints[`foot_${s}`]!;
    return [s, [x + (f[0] - skeleton.space.width / 2) * scale, y + (f[1] - skeleton.space.height) * scale]];
  })) as {l:[number,number];r:[number,number]};
  const actor = {skeleton, x, y, scale, flipped:false, pose:{}, footTargets:targets,
    support:{l:targets.l, r:targets.r}, soleOffset:{l:y - targets.l[1], r:y - targets.r[1]}};
  return {actor, art};
}

/** The offset a view change re-registers each stance anchor by. */
function reRegistration(from: any, to: any, x: number, y: number, scale: number) {
  const at = (sk: any, s: 'l'|'r'): [number, number] => {
    const f = sk.joints[`foot_${s}`]!;
    return [x + (f[0] - sk.space.width / 2) * scale, y + (f[1] - sk.space.height) * scale];
  };
  return {l: [at(to,'l')[0] - at(from,'l')[0], at(to,'l')[1] - at(from,'l')[1]] as [number,number],
          r: [at(to,'r')[0] - at(from,'r')[0], at(to,'r')[1] - at(from,'r')[1]] as [number,number]};
}

test('a view change that falls INSIDE a frame is not refused by the frame comparison', async () => {
  const {resolveWholeBodyProposal} = await import('../src/motor/wholeBodyProposal');
  const front = await standing('front');
  const shift = reRegistration(front.actor.skeleton, front.art.views.side.skeleton, front.actor.x, front.actor.y, front.actor.scale);
  const moved = (p: [number,number], s: 'l'|'r'): [number,number] => [p[0] + shift[s][0], p[1] + shift[s][1]];
  const a = front.actor as any;

  // The swap substep itself, and the accumulated marker it leaves behind.
  const swapped = {
    ...a, skeleton: front.art.views.side.skeleton,
    footTargets: {l: moved(a.footTargets.l,'l'), r: moved(a.footTargets.r,'r')},
    support: {l: moved(a.support.l!,'l'), r: moved(a.support.r!,'r')},
    soleOffset: {l: a.y - moved(a.footTargets.l,'l')[1], r: a.y - moved(a.footTargets.r,'r')[1]},
    viewShift: shift, viewShiftCum: shift,
  };
  // The next two substeps keep the new drawing and the accumulated offset, and
  // carry NO per-substep marker: this is what a frame captured after the swap
  // looks like, and the old `viewShift` test cannot recognise it.
  const settled = {...swapped} as any;
  delete settled.viewShift;

  const before = {actors:{hero: a}, props:{}} as any;
  // Reference frame: the LAST frame before the swap (front drawing, no offset).
  const reference = {state: {...before, actors:{hero: {...a, viewShiftCum: undefined}}}, time: 1};
  const result = resolveWholeBodyProposal({
    accepted: before, time: 1 + 2/120, dt: 1/120, maxAttempts: 1,
    presentationTimes: [1/120],
    presentationReference: reference,
  } as any, () => ({
    state: {actors:{hero: settled}, props:{}},
    samples: [{actors:{hero: settled}, props:{}}], events: [],
  }));

  assert.equal(result.accepted, true,
    `the frame spanning the swap must be accepted; got ${JSON.stringify(result.rejections)}`);
});

test('the frame comparison still refuses a REAL snap that keeps no marker', async () => {
  const {resolveWholeBodyProposal} = await import('../src/motor/wholeBodyProposal');
  const front = await standing('front');
  const a = front.actor as any;
  // Same drawing, but the body jumps 40 px horizontally with the anchors left
  // behind: a genuine slide, with no re-registration anywhere in it.
  const snapped = {...a, x: a.x + 40};
  const before = {actors:{hero: a}, props:{}} as any;
  const reference = {state: before, time: 1};
  const result = resolveWholeBodyProposal({
    accepted: before, time: 1 + 2/120, dt: 1/120, maxAttempts: 1,
    presentationTimes: [1/120], presentationReference: reference,
  } as any, () => ({
    state: {actors:{hero: snapped}, props:{}},
    samples: [{actors:{hero: snapped}, props:{}}], events: [],
  }));
  assert.equal(result.accepted, false, 'a snap with no view change must still be refused');
  assert.ok(result.rejections.some(r => r.constraint === 'stance-drift' || r.constraint === 'joint-rate'),
    `expected a stance/rate refusal, got ${JSON.stringify(result.rejections)}`);
});
