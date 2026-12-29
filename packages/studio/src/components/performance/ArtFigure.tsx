import React from "react";
import {figureViewForOrientation, FIGURE_MOUTHS, type FigureArtwork} from "@anim/core/figure-artwork";
import type {EvaluatedActor} from "../../performance/types";
import {actorTurn} from "../../performance/actorTurn";
import type {ActorPose, FaceFamily} from "./Actor";

const markupCache = new Map<string,string>();
/** Keep resource-local defs local when the same immutable figure is reused. */
export function figureSvgMarkup(svg: string, prefix: string): string {
  const key = prefix + '\0' + svg;
  const cached = markupCache.get(key);
  if (cached !== undefined) return cached;
  const inner = svg.match(/^<svg\b[^>]*>([\s\S]*)<\/svg>\s*$/)?.[1];
  if (inner === undefined) throw new Error("figure layer is not a validated SVG");
  const value = inner
    .replace(/\sid=(["'])([^"']+)\1/g, (_match,quote:string,id:string) => ` id=${quote}${prefix}-${id}${quote}`)
    .replace(/url\(\s*(["']?)#([^\s)'";]+)\1\s*\)/g, (_match,_quote:string,id:string) => `url(#${prefix}-${id})`);
  if (markupCache.size > 1024) markupCache.clear();
  markupCache.set(key,value);
  return value;
}

/** Rhubarb cues are seconds in the actual take, not fixed 18-frame flaps. */
export function nativeFigureViseme(actor: EvaluatedActor, pose: ActorPose): string | undefined {
  for (const track of actor.tracks) {
    if (track.kind !== "speech") continue;
    for (const event of track.events) {
      if (!event.active) continue;
      const value = (event.value && typeof event.value === "object" ? event.value : event) as Record<string,unknown>;
      const cues = value.mouth;
      if (!Array.isArray(cues) || !cues.length) continue;
      const start = Number(event.frame ?? event.startFrame ?? event.at ?? 0);
      const end = Number(event.endFrame ?? (start + Number(event.durationFrames ?? 0)));
      const frame = start + Math.round(event.progress * Math.max(0, end - start));
      const seconds = frame / (actor.fps ?? 24);
      const cue = cues.find((c) => seconds >= c.start && seconds < c.end);
      const key = cue?.viseme ?? "X";
      if (!FIGURE_MOUTHS.includes(key)) throw new Error(`actor ${actor.id}: unsupported viseme ${key}`);
      return key;
    }
  }
  return pose.speechActive ? pose.speechOpen ? "D" : "A" : undefined;
}

// Sample the two recorded sniffs separately, leaving the quiet gap empty.
export function intakePhase(actor: EvaluatedActor) {
  for (const track of actor.tracks) {
    if (track.kind !== 'sfx' || track.target !== actor.id) continue;
    for (const event of track.events) {
      if (!event.active) continue;
      if (event.cue === 'gasp') return {cue:'gasp', phase:event.progress};
      if (event.cue !== 'sniff') continue;
      const t = event.progress * .55;
      const phase = t < .23 ? (t-.03)/.16 : (t-.25)/.26;
      if (phase >= 0 && phase < 1) return {cue:'sniff', phase};
    }
  }
  return undefined;
}

// Cancel leg rotation only when the shoes need a level ground plane.
export function soleCorrection(actor: EvaluatedActor, upper: number, lower: number): number {
  return actor.motor && !actor.grip ? -upper - lower : 0;
}

export const ArtFigure: React.FC<{
  actor: EvaluatedActor;
  artwork: FigureArtwork;
  pose: ActorPose;
  family: FaceFamily;
  waistPitch: number;
  flipped: boolean;
  debugDiv?: boolean;
  handsOnly?: boolean;
}> = ({actor,artwork,pose,family,waistPitch,flipped,debugDiv,handsOnly}) => {
  const name = figureViewForOrientation(actor.orientation);
  const view = artwork.views[name];
  const sk = view.skeleton;
  const {width,height} = sk.space;
  const j = sk.joints;
  const prefix = 'af-' + [...actor.id].map((c)=>c.codePointAt(0)!.toString(16)).join('_') + (handsOnly?'-fg':'');
  const render = (svg: string, key: string) => <g key={key} data-art-part={key} dangerouslySetInnerHTML={{__html:figureSvgMarkup(svg,`${prefix}-${key}`)}}/>;
  const part = (key: keyof typeof view.parts) => render(view.parts[key],key);
  const rotate = (angle:number, point:readonly number[]) => `rotate(${angle} ${point[0]} ${point[1]})`;
  const turn = actorTurn(actor, [width, height]);
  const projection=turn.projection;
  const matrix=projection ? `matrix(${projection.xx},${projection.yx},0,1,0,0) ` : '';
  const arm = (side:'l'|'r') => {
    const a = side==='l' ? pose.armLeft : pose.armRight;
    const span=actor.skeletonPose?.railHalfSpan;
    const dx=(side==='l'?-1:1)*(span??0);
    const angle=(actor.rotation+waistPitch)*Math.PI/180;
    // Invert projection, outer turn and torso stretch for a stationary grip.
    const x=projection ? dx/projection.xx : dx;
    const y=projection ? (flipped?-1:1)*(dx*projection.slope-x*projection.yx) : 0;
    const c=Math.cos(angle),s=Math.sin(angle);
    const offset=dx ? `translate(${x*c+y*s} ${(y*c-x*s)/pose.torsoScaleY}) ` : '';
    return <g key={side} data-art-chain={`arm_${side}`} transform={offset+rotate(a.upper,j[`shoulder_${side}`]!)}>
      {handsOnly?null:part(`arm_u_${side}`)}
      <g transform={rotate(a.lower,j[`elbow_${side}`]!)}>
        {handsOnly?null:part(`arm_l_${side}`)}
        {render(view.hands[side][a.hand],`hand_${side}`)}
      </g>
    </g>;
  };
  const nearArms = <>{view.rearArms.includes('l')?null:arm('l')}{view.rearArms.includes('r')?null:arm('r')}</>;
  const leg = (side:'l'|'r') => {
    const a = side==='l' ? pose.legLeft : pose.legRight;
    const correction = soleCorrection(actor,a.upper,a.lower);
    return <g key={side} data-art-chain={`leg_${side}`} transform={`translate(0 ${pose.torsoY}) ${rotate(a.upper,j[`hip_${side}`]!)}`}>
      {part(`leg_u_${side}`)}
      <g transform={rotate(a.lower,j[`knee_${side}`]!)}>{part(`leg_l_${side}`)}<g transform={correction ? rotate(correction,j[`foot_${side}`]!):undefined}>{part(`foot_${side}`)}</g></g>
    </g>;
  };
  const W = j.waist!;
  const eyeState = pose.eyeOpen < .2 ? 'closed' : pose.eyeOpen < .6 ? 'half' : 'open';
  const viseme = nativeFigureViseme(actor,pose);
  const mouthFamily = family==='calm' ? pose.smile < -.15 ? 'somber' : pose.smile > .25 ? 'excited' : family : family;
  const mouth = viseme ? view.mouths[viseme as keyof typeof view.mouths] : view.emotionMouths[mouthFamily];
  const gazeX = Math.max(-2.5,Math.min(2.5,pose.gaze[0]/8));
  const gazeY = Math.max(-1.5,Math.min(1.5,pose.gaze[1]/10));
  const browY = -pose.browLift*.12;
  const browAngle = Math.max(0,-pose.browLift)*.7;
  const intake = intakePhase(actor);
  const air = intake ? `.${prefix}-head [data-intake="${intake.cue}"]{opacity:1;stroke-dasharray:44 160;stroke-dashoffset:${28-119*intake.phase}}` : '';
  const css = air + `.${prefix}-eyes [data-gaze-pupil]{transform:translate(${gazeX}px,${gazeY}px)}\n` +
    `.${prefix}-expression [data-face-role="brow"]{transform-box:fill-box;transform-origin:center;transform:translateY(${browY}px)}` +
    `.${prefix}-expression [data-brow-index="0"]{transform:translateY(${browY}px) rotate(${browAngle}deg)}` +
    `.${prefix}-expression [data-brow-index="1"]{transform:translateY(${browY}px) rotate(${-browAngle}deg)}` +
    (eyeState === 'open' ? '' : `.${prefix}-expression [data-face-role="eye"]{display:none}.${prefix}-blink [data-face-role="brow"]{display:none}`);
  // A hanging body turns about its grip; a standing one about its ground point
  // (the div's bottom-centre). The pivot placement is one helper shared with the
  // camera, so what is drawn and what is framed agree.

  return <div
    data-actor-id={handsOnly?undefined:actor.id} data-contact-actor-id={handsOnly?actor.id:undefined} data-expression={actor.expression.name} data-face-family={family}
    data-figure-artwork={handsOnly?undefined:'svg-bone-parts'} data-native-figure-view={name}
    data-speech-active={pose.speechActive} data-speech-open={viseme !== undefined && !['A','B','G','X'].includes(viseme)}
    data-native-viseme={viseme} data-track-count={actor.tracks.length} data-slam-peak={pose.slamPeak}
    style={{position:'absolute',left:turn.left,top:turn.top,width,height,
      transformOrigin:`${turn.origin[0]}px ${turn.origin[1]}px`,transform:`${matrix}scale(${actor.scale*(flipped?-1:1)}, ${actor.scale}) rotate(${actor.rotation}deg)`,
      zIndex:actor.z,overflow:'visible',background:debugDiv?'rgba(255,0,0,.07)':undefined}}
  >
    <svg viewBox={`0 0 ${width} ${height}`} width={width} height={height} style={{overflow:'visible'}} aria-label={`actor ${actor.id}`}>
      <style>{css}</style>
      {handsOnly?null:<>{leg('l')}{leg('r')}</>}
      <g data-art-chain="torso" transform={`translate(0 ${pose.torsoY}) ${rotate(waistPitch,W)} translate(${W[0]} ${W[1]}) scale(1 ${pose.torsoScaleY}) translate(${-W[0]} ${-W[1]})`}>
        {handsOnly?<>
          {actor.holdsL && actor.gripDepthL!=="behind" ? arm('l') : null}
          {(actor.holds || actor.contact) && actor.gripDepth!=="behind" ? arm('r') : null}
        </>:<>
          {view.rearArms.includes('l')?arm('l'):null}{view.rearArms.includes('r')?arm('r'):null}
          {part('torso')}{(actor.grip || actor.chin) ? null : nearArms}
        </>}
        {handsOnly?null:<g data-art-chain="head" transform={`translate(0 ${pose.headY}) ${rotate(pose.headTilt,j.neck!)}`}>
          {view.parts.head.includes('data-intake=') ? <g className={`${prefix}-head`}>{part('head')}</g> : part('head')}
          <g className={`${prefix}-eyes`}>
            <g className={`${prefix}-expression`}>{render(view.expressions[family],'expression')}</g>
            {eyeState==='open'?null:<g className={`${prefix}-blink`}>{render(view.eyes[eyeState],'blink')}</g>}
          </g>
          {render(mouth,'mouth')}
          {/cry|sob|weep|tear/i.test(actor.expression.name)?render(view.tears,'tears'):null}
        </g>}
        {!handsOnly && (actor.grip || actor.chin) ? nearArms : null}
      </g>
    </svg>
  </div>;
};
