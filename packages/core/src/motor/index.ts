import {racketTouches} from "./racket";
import {bakeTea, tilt, type Tea} from "./pour";
import {solidSupport,type PropSolid} from "./propGeometry";
/**
 * World Puppet Motor (docs/8_MOTOR.md) — planar physical motion
 * for actors and props. Deterministic fixed-timestep simulation run at
 * compile time; the renderer only looks up baked per-frame trajectories.
 *
 * Invariants:
 *   I1 Support    — feet plant; bodies never overlap (hard projection);
 *                   walkers halt at adjacency.
 *   I2 Contact    — a body or prop only accelerates while physically touched
 *                   (the driving hand circle overlaps the target's declared
 *                   torso/box). No remote force, no cooperation.
 *   I3 Reaction   — the pusher's hand force drags HIS OWN body once the arm
 *                   is taut (Newton's third law: pushing with an extended
 *                   arm pulls the shoulder along).
 *   I4 Hold       — a bound prop's position IS the holding hand's position
 *                   every substep. A prop moves only when carried, falling,
 *                   or sliding under a contact impulse. Nothing else moves it.
 *   I5 Determinism— fixed timestep, seeded; no wall clock, no randomness.
 */

export interface MotorIntent {
  at: number;
  duration: number;
  intent: "move" | "push" | "grab" | "release"
    | "bow" | "nod" | "shiver" | "point" | "wave" | "raise" | "think" | "fall" | "swing" | "pour";
  cup?: string;
  halfway?: boolean;
  backward?: boolean;
  tuck?: boolean;
  sweep?: boolean;
  chin?: boolean;
  target?: string;
  /** Stylized force 0..1 for push. */
  force?: number;
  /** Fraction of the intent spent reaching before contact (push). */
  reach?: number;
  /** Object to grab when this move completes (handover receiver). */
  grab?: string;
  /** Earliest ownership beat for a planned handover. */
  contactAt?: number;
  /** Planned physical offer for a holder; internal motor data, not author DSL. */
  offerTo?: string;
  /** Omitted keeps legacy support-aware placement. */
  releaseMode?: "free" | "place";
  /** Seconds of force application after contact (push). */
  forceSec?: number;
  racket?: string;
  recover?: boolean;
  /** The former holder of a released object (from binding tracks). */
  holder?: string;
  /** Acting shape (M5, docs/8_MOTOR.md): seconds the beat holds
   *  while the torso shifts weight opposite the intended motion. */
  anticipation?: number;
  /** Acting shape: 0..1 timing contrast into the key pose (acting hand). */
  accent?: number;
  /** Acting shape: 0..1 decaying overshoot past the key pose (acting hand). */
  settle?: number;
  /** Which hand a bind/grab/release drives (R7). Absent means the right hand,
   *  which is every pre-R7 call site and keeps its bake byte for byte. */
  hand?: MotorHand;
}

/**
 * The two hands one actor has. `hand_r` is the striking hand and the one every
 * pre-R7 binding drove; `hand_l` is the off hand a carried tool rides in. A
 * prop lives in at most one hand, and the reach model solves one arm to the
 * point that hand is at, so `solveReach` (right) and `solveArmOntoReach(…,"l")`
 * (left) are the two halves of the same rule.
 */
export type MotorHand = "hand_r" | "hand_l";

type PickupRefusal = {held: string; target: string; at: number};

/** The off-hand hold channel (R7). Mirrors the right hand's carry fields; the
 *  off hand never places, offers or strikes in this package, and has no
 *  influence on the strike's arc, force, elevation or staging. */
export interface OffHandState {
  refusal?: PickupRefusal;
  /** The prop bound to the left hand, if any. */
  holding: string | null;
  /** World point the left hand is at (a hold or a reach in progress). */
  reach: {tx: number; ty: number; target: string; contact: boolean} | null;
  /** Left-hand grab controller: reach/bend/contact until the palm touches. */
  grab: {propId: string; t: number; notBefore?: number; accent: number; span?: number} | null;
  /** Prop id a completed move intent should grab into this hand. */
  grabTarget: string | null;
  grabAccent?: number;
  /** Where the prop sits relative to the hand point, and the eased socket. */
  grip: {ox: number; oy: number} | null;
  gripGoal: {ox: number; oy: number} | null;
  /** Shoulder-relative hand offset blend after binding (incoming arm). */
  rel: {from: [number, number]; t: number; dur: number} | null;
  t: number;
  /** Breath offset currently applied to the hand (absolute). */
  breath: [number, number];
  shoulder?: [number, number];
  /** Prop rotation at bind, so a declared socket is re-solved live. */
  angleAtBind: number;
  /** Outgoing withdrawal of the off hand after a release: the arm returns to
   *  rest at real hand speed instead of snapping there (the joint-rate gate
   *  refuses a snap, and the right hand's `retract` is the same rule). */
  retract: {t: number} | null;
}

export interface MotorActorInput {
  id: string;
  /** Staged pelvis/ground position at scene start. */
  x: number;
  groundY: number;
  facing: 1 | -1;
  /** Staging scale — the sim shares the renderer's body geometry. */
  scale: number;
  /** Declared figure skeleton (joints, part shapes, arm lengths, waist). */
  skeleton?: Skeleton;
  /** Native view geometry for asset-driven figures; legacy figures omit it. */
  skeletonViews?: Record<FigureView,Skeleton>;
  orientations?: Array<{at:number;orientation:string}>;
  poseTracks?: PoseActor["tracks"];
  intents: MotorIntent[];
}

export interface MotorGrip {
  at: [number,number];
  radius: number;
  depth: "front" | "behind";
}

export interface MotorPropInput {
  art?: string;
  scale?: number;
  solid?: PropSolid;
  grip?: MotorGrip;
  rotation?: number;
  /** Declared flight physics (`prop.kind: "projectile"`); absent for a
   *  placement-only prop, which keeps the release-and-drop behaviour. */
  projectile?: Projectile;
  id: string;
  /** Stage-space footprint [w, h]; the box anchors at (x, y) as base-center. */
  size: [number, number];
  /** Declared touch box (stage-space offsets from the base point) — the
   * drawn body the hand must actually touch. CONTACT only (#910). */
  touchBox?: {a: [number, number]; b: [number, number]};
  strikeBox?: MotorPropInput["touchBox"];
  /** Declared aim/anchor (stage-space offset from the base point): where a hand
   * is sent, where a drive hand aims, where a gesture points. Independent of
   * `touchBox`; undeclared, the motor uses the prop's own frame centre. */
  aim?: [number, number];
  x: number;
  y: number;
  intents: MotorIntent[];
  /** This prop is already IN a hand when the scene opens: staging's
   *  `held-by(actor[, hand])`. The prop's first frame is placed on the hand's
   *  carry socket, so no ownership change and no per-frame jump is baked. */
  heldBy?: {actor: string; hand?: MotorHand};
}

export interface MotorActorFrame {
  skeletonPose?: SkeletonPose;
  worldFootTargets?: {l:[number,number];r:[number,number]};
  footSupport?: {l:boolean;r:boolean};
  orientation?:string;
  x: number;
  /** Ground line of the placement, when it is not the staged one (a hanging
   *  body's feet hang below a bar instead of standing on the stage floor). */
  y?: number;
  /** Whole-body rotation in degrees about the design grip point (slice B).
   *  Absent means the body is drawn upright. */
  rotation?: number;
  /** Design-space point the body turns about, present with `rotation`; the
   *  renderer keeps it fixed by putting the CSS transform origin there. */
  grip?: [number, number];
  /** Torso lean in degrees (reaction + gait), positive = facing-forward. */
  lean: number;
  facing: 1 | -1;
  /** Walk cycle phase 0..1, 0 = standing. */
  walk: number;
  /** Hand world position while reaching/exerting/holding, else undefined. */
  reach?: [number, number];
  /** True while in force-producing contact with the intent target. */
  contact?: boolean;
  /** Outgoing unloaded reach weight; absent means authoritative contact. */
  reachInfluence?: number;
  chin?: boolean;
  gripDepth?: "front" | "behind"; gripDepthL?: "front" | "behind";
  /** Waist pitch in degrees (physics-driven bend for reaches). */
  waist?: number;
  /** Crouch amount 0..1 (knees bend, hip drops by CROUCH_DROP). */
  crouch?: number;
  /** The prop currently bound to this actor's hand. */
  holds?: string;
  /** The prop bound to this actor's OFF hand (R7); absent on every pre-R7 bake. */
  holdsL?: string;
  /** Left-hand world point while the off hand holds or reaches. */
  reachL?: [number, number];
}

export interface MotorPropFrame {
  tea?: Tea;
  rotation?: number;
  x: number;
  y: number;
  /** Set while the prop is falling under gravity after a release. */
  falling?: boolean;
}

/** A capability beat the bake emits as data, so a cue can attach to the name
 *  the capability declared (compiler/capabilities.ts). Scene-relative seconds:
 *  the compiler's scene `start` offsets it onto the film clock. */
export interface MotorEvent {
  kind: "projectile.struck" | "projectile.settled" | "pour.tilt" | "pour.stream_start" | "pour.stream_end";
  /** Id of the prop the beat is about. */
  prop: string;
  /** Scene-relative seconds at which the beat happened. */
  at: number;
  /** Stage-space velocity the strike imparted (px/s); `projectile.struck`. */
  velocity?: [number, number];
  /** Stage-space base position the prop came to rest at; `projectile.settled`. */
  position?: [number, number];
}

export interface MotorTrajectory {
  /** Authored handovers with no sampled ownership transition, excluding late successes. */
  missingTransfers?: string[];
  failedActions?: string[];
  diagnostics?: string[];
  /** Capability beats in time order (`projectile.struck`, ...). */
  events?: MotorEvent[];
  actors: Record<string, MotorActorFrame[]>;
  props: Record<string, MotorPropFrame[]>;
}

import { circleOverlapsBox, solveSkeleton,legDropInterval,nativeCrouchDrop,type SkeletonPose } from "./skeleton";
import {accentSpeed, anticipationEnvelope, anticipationLean, settleOffset, smoothstep01,
  ANTICIPATION_LEAN, ANTICIPATION_MAX_SEC} from "./acting";
import {solveActorFigure,type PoseActor} from './actorPose';
import {resolveWholeBodyProposal,type WholeBodyState,type OwnershipEvent} from './wholeBodyProposal';
import type { Projectile, Skeleton } from "../schemas/libraryMeta";
import {figureViewForOrientation, type FigureView} from "../schemas/figureArtwork";

const FPS = 24;
const DT = 1 / 120;
const SUBSTEPS = Math.round(1 / (FPS * DT));
/** Walk speed in stage px/s. */
const WALK_SPEED = 420;
/** Ground friction deceleration for sliding props (px/s²). */
const PROP_FRICTION = 900;
/** Reaction lean per unit of applied force (degrees). */
const REACTION_LEAN = 14;
/**
 * Generic puppet-model limits — engine mechanics, NOT figure data:
 * the spine can pitch to 85° and a full crouch drops the hip 90 design px
 * (the drawn figure bends exactly with these — Actor.tsx consumes the same
 * constants through the baked frame).
 */
const SPINE_MAX = 85;
export const CROUCH_DROP = 90;
/** Native crouch keeps at least half of each declared leg chain extended.
 * Motor and renderer must use this same design-space hip drop. */
export {nativeCrouchDrop} from "./skeleton";

const WAIST_RATE = 120; // deg/s
const CROUCH_RATE = 1.6; // fraction/s
/** Gravity for released props (stage px/s²). */
const GRAVITY = 2600;
/** Stylised strike scale: one force unit held for one second, on a prop of
 *  the reference mass, leaves it at 2900 px/s. Calibrated on the default
 *  authored push (force 1.4 over 0.25 s) so a strike from mid-stage lands
 *  inside the 1920 stage rather than off the edge: 1.4 * 2900 * 0.25 * (1 +
 *  0.5) = 1522 px/s, a 878 px flight at the strike elevation below. A
 *  sustained push keeps its own `impulse * 6` scale, unchanged. */
const STRIKE_SPEED_PER_FORCE_SEC = 2900;
/** The mass the strike scale above is calibrated at: `prop/shuttle` declares
 *  0.05, so a strike moves a shuttle at the calibrated speed and a heavier
 *  prop in inverse proportion to its mass. */
const STRIKE_REFERENCE_MASS = 0.05;
/** Elevation a strike launches at, in degrees. Engine mechanics, not prop
 *  data: every contact the motor had before E1 was a shove along the ground,
 *  and a struck contact has to leave the ground or the capability is a slide
 *  with a different name. At 40deg the calibrated strike (force 1.4 over
 *  0.25s, restitution 0.5) leaves at 1522 px/s, clears 184 px by the apex and
 *  lands 878 px downrange — an arc a rally can be read on, inside one stage. */
const STRIKE_ELEVATION = 40;
/** Fastest a strike may launch a prop (stage px/s): 100 px per 24fps frame is
 *  already at the edge of legible travel, and the whole-body proposal's
 *  `prop-rate` gate is raised to this plus the speed gravity adds, no further. */
const STRIKE_MAX_SPEED = 2600;
/** A projectile's bounce below this speed (stage px/s) is not worth drawing —
 *  its apex is under 10 px, so the next contact would fall inside one frame.
 *  There the prop settles and `projectile.settled` is emitted. */
const PROJECTILE_SETTLE_SPEED = 220;

/** Hand drive acceleration/top speed per unit force (stage px/s², px/s). */
const HAND_ACC = 1500;
const HAND_MAX = 560;
/** Conservative flight planning, not a motion/contact allowance. The reach
 * stays bent (same fraction as a point) and the speed leaves room for onset
 * acceleration and native FK rate checks. Actual travel still caps at 480. */
const INTERCEPT_LOOKAHEAD_SEC = 0.65;
const INTERCEPT_PLAN_SPEED = 480 * 2 / 3;
/** M5 putdown visibility: outward share of the arm's reach a shaped placing
 *  release adds before opening the hand (settle 1). 0 stays the old drop. */
const PLACE_OUT_FRACTION = 0.5;
/** M5 putdown visibility: seconds a carrying step-back spends replanting its
 *  feet under the body before it translates. */
const WALK_EASE_SEC = 0.3;
/** Extra world-px corridor between two drawn bodies. 0: the torso/head boxes
 *  are already the outer bound of the art, and any padding resolves a
 *  non-overlap by sliding a standing actor instead of the pose that intruded. */
const BODY_GAP = 0;
/** Minimum visible gap between two drawn bodies at a hand-held transfer, in
 *  stage px (the 1280-wide stage frame, so this is 1.5% of frame width = 14.4
 *  screen px in the delivered 960-wide frame). A handover is a hand meeting a
 *  hand ACROSS a gap; at drawn-touch the two robes run ink-to-ink and the pair
 *  reads as one mass regardless of how correct each body's own pose is (m7
 *  transfer, evidence/art/ART_TRANSFER_M7.md). The gap is a staging distance only, so
 *  the arms bridge it: the receiver stops here instead of at adjacency, and
 *  only the transfer pair is held this far apart — every other pair keeps
 *  BODY_GAP, because a corridor on every approach shortens the offer reach
 *  until a cue misses. */
const TRANSFER_CLEARANCE = 1280 * 0.015;
/** Rate the transfer clearance is restored at when a pair ends up inside it
 *  (stage px/s): a readable staging distance may not snap, so it eases apart
 *  like a step back, while a drawn-body OVERLAP stays the hard projection. */
const TRANSFER_CLEARANCE_RATE = 96;
/** A shaped reach gesture's hand travels at 55% of the 480 px/s cap away from
 *  the key pose, so its authored interval must cover the slow leg plus a held
 *  key pose; otherwise the beat ends mid-travel and never shows the pose. */
const GESTURE_SLOW_SPEED = 480 * 0.55;
const KEYPOSE_HOLD_SEC = 0.2;
/** A point aims along the arm's BONE reach, not at the hand-radius-inclusive
 *  cap: at 0.94 of (upper+fore) the drawn elbow keeps a ~36° bend (interior
 *  ~144°) — an extended arm, not a folded forearm and not a straight rod. */
const POINT_BONE_EXTENSION = 0.94;
/** Gesture envelopes (slice 3 vocabulary): stylized joint-space magnitudes —
 *  the invariants (planted support, no contact) are what matter. */
const BOW_PITCH = 28; // deg forward at the waist
const NOD_PITCH = 7.5; // deg per dip
const SHIVER_AMP = 2.4; // deg lean oscillation
const SHIVER_HZ = 9;
/** Slice 4 fall (balance-cut collapse, shared FK — not a ragdoll). */
const FALL_PITCH = 80; // deg waist hinge at full collapse
const FALL_DUR = 0.75; // s collapse span
/** Slice B two-hand grip: the rate the left arm mirrors the solved right arm
 *  (deg/s), inside the 840 deg/s segment-angle-rate gate the proposal enforces. */
const HANG_ARM_RATE = 240;
/** Slice B giant swing: the body is pulled onto its grip line at these rates
 *  so the whole-body proposal accepts every substep (root 720 px/s in the
 *  proposal's own units, hand 480 px/s = the shared hand-travel cap). */
const MOUNT_ROOT_RATE = 240;
const MOUNT_HAND_RATE = 480;
/** Rate a dangling sole glides onto the hang placement (stage px/s). The mount
 *  drops the body at MOUNT_ROOT_RATE, so the soles follow faster than it moves
 *  them and the glide never lags the placement. */
const HANG_FOOT_RATE = 480;
/** Shortest turn the swing allows: 360deg over 0.6 s is 25deg per 24fps frame,
 *  inside the 35deg angle-continuity gate (teleports.ts). */
const SWING_MIN_TURN_SEC = 0.6;
/** Share of the turn spent easing into and out of the rotation. */
const SWING_RAMP_SHARE = 0.18;

/** Per-actor body geometry, all derived from the declared skeleton. */
interface ActorBody {
  /** Torso half-width in design px (torso box). */
  halfWidth: number;
  crouchDrop: number;
  /** Torso top/bottom design y. */
  torsoTop: number;
  torsoBottom: number;
  /** Full arm reach in design px (upper + fore + hand radius). */
  armReach: number;
  /** Hand circle radius in design px. */
  handRadius: number;
  /** Balance stepping: slide allowance per recovery step, catch fraction, capacity. */
  stepLength: number;
  catchFraction: number;
  maxSteps: number;
  /** Waist pivot (design). */
  waist: [number, number];
  /** Ground-to-waist distance in design px. */
  groundToWaist: number;
  /** Design space height. */
  spaceHeight: number;
  /** Shoulder offset from the waist pivot (design, facing-right frame). */
  shoulderFromWaist: [number, number];
  /** The off hand's shoulder offset from the waist pivot (design). */
  shoulderLeftFromWaist: [number, number];
  /** Design-space rest hand (facing-right frame). */
  restHand: [number, number];
}

function bodyOf(skeleton: Skeleton, native = false): ActorBody {
  const torso = skeleton.parts.torso as {box?: [[number, number], [number, number]]} | undefined;
  if (!torso?.box) throw new Error("motor: figure skeleton lacks a torso box part");
  const shoulder = skeleton.joints.shoulder_r;
  const waist = skeleton.joints.waist;
  if (!shoulder || !waist) throw new Error("motor: figure skeleton lacks shoulder_r/waist joints");
  const rest = solveSkeleton(skeleton, {});
  const restHand = rest.hands.hand_r?.center ?? [waist[0] + 92, waist[1] - 300];
  return {
    crouchDrop: native ? nativeCrouchDrop(skeleton) : CROUCH_DROP,
    halfWidth: native
      ? Math.max(Math.abs(torso.box[1][0] - torso.box[0][0]) / 2,
          ...((skeleton.parts.head as {box?: [[number, number], [number, number]]})?.box ?? []).map(p => Math.abs(p[0] - (skeleton.space?.width ?? 400) / 2))) + skeleton.arm.handRadius
      : Math.abs(torso.box[1][0] - torso.box[0][0]) / 2,
    torsoTop: Math.min(torso.box[0][1], torso.box[1][1]),
    torsoBottom: Math.max(torso.box[0][1], torso.box[1][1]),
    armReach: skeleton.arm.upper + skeleton.arm.fore + (native ? 0 : skeleton.arm.handRadius),
    handRadius: skeleton.arm.handRadius,
    stepLength: skeleton.balance.stepLength,
    catchFraction: skeleton.balance.catchFraction,
    maxSteps: skeleton.balance.maxSteps,
    waist,
    groundToWaist: skeleton.space.height - waist[1],
    spaceHeight: skeleton.space.height,
    shoulderFromWaist: [shoulder[0] - waist[0], shoulder[1] - waist[1]],
    shoulderLeftFromWaist: (() => {
      // A figure that declares only one shoulder still has two arms: mirror it.
      const left = skeleton.joints.shoulder_l ?? [2 * waist[0] - shoulder[0], shoulder[1]];
      return [left[0] - waist[0], left[1] - waist[1]] as [number, number];
    })(),
    restHand,
  };
}

/** World-space shoulder for an actor at a waist pitch + crouch (generic waist FK).
 *  `side` picks the shoulder: the right one is the striking hand's, the left one
 *  the off hand's (R7). */
function shoulderAt(x: number, groundY: number, scale: number, facing: 1 | -1, body: ActorBody, pitchDeg: number, crouch: number, side: "r" | "l" = "r"): [number, number] {
  // state.x IS the waist anchor: the renderer maps actor.x to design
  // space.width/2, and the declared waist.x == space.width/2 — so the waist
  // sits AT actor.x (adding body.waist[0] here double-offsets the sim's
  // shoulder ~176px right of the drawn figure at 0.88 scale, and the drawn
  // arm can then never reach the sim's hand).
  const wx = x;
  const wy = groundY - (body.groundToWaist - body.crouchDrop * crouch) * scale;
  const from = side === "l" ? body.shoulderLeftFromWaist : body.shoulderFromWaist;
  const d: [number, number] = [facing * from[0] * scale, from[1] * scale];
  const r = ((facing * pitchDeg) * Math.PI) / 180;
  const c = Math.cos(r);
  const s = Math.sin(r);
  return [wx + d[0] * c - d[1] * s, wy + d[0] * s + d[1] * c];
}

/**
 * Keep a COMMANDED hand point on the annulus the two-bone arm can actually
 * reach: solveArmIK clamps the aim into [|upper-fore|+1e-3, upper+fore-1e-3]
 * design px. The outer end was always mirrored here; the inner end was not.
 * A straight line between two reachable points dips inside that fold circle
 * whenever it passes near the shoulder -- a low rest hand travelling to a
 * chin-high aim, for instance. The drawn palm then sits on the fold circle
 * while the motor's reach point sits inside it, and the proposal refuses the
 * substep on `palm-contact`. A refusal rolls the WHOLE substep back, so the
 * hand never advances past the first forbidden point: the beat freezes for the
 * rest of the shot, and every declaration on those substeps -- an orientation
 * turn among them -- is discarded with it. Only the first refusal per actor is
 * reported, so the later ones never reach the log either.
 *
 * Clamping the commanded point back OUT onto the annulus states the invariant
 * once: every commanded point is reachable by construction, so the hand detours
 * around the shoulder instead of through it. Nothing here loosens a gate: the
 * .02 tolerances and every limit stay exactly as they were.
 *
 * Measured on the signed comedy-checkin film: the reach held one position for
 * f191..f206 while the intent asked for a chin aim 66 px away, and the film's
 * third `pose.orient` vanished. With this clamp that beat moves (11 distinct
 * positions over those frames) and no substep is refused.
 */
function reachableHand(state: ActorState, shoulder: [number, number], point: [number, number]): [number, number] {
  if (!state.skeleton) return point;
  const fold = (Math.abs(state.skeleton.arm.upper - state.skeleton.arm.fore) + 1e-3) * state.scale;
  const dx = point[0] - shoulder[0], dy = point[1] - shoulder[1], r = Math.hypot(dx, dy);
  if (!(fold > 0) || !(r > 0) || r >= fold) return point;
  return [shoulder[0] + (dx / r) * fold, shoulder[1] + (dy / r) * fold];
}

/** World-space rest hand (design rest hand mapped through facing + crouch drop). */
function restHandAt(state: ActorState): [number, number] {
  const k = state.scale;
  if (state.skeletonViews) {
    const facing = geometryFacing(state);
    const d = [state.body.restHand[0]-state.body.waist[0],state.body.restHand[1]-state.body.waist[1]];
    const r = (state.waist+state.lean)*Math.PI/180,c=Math.cos(r),s=Math.sin(r);
    return [state.x+facing*(d[0]!*c-d[1]!*s)*k,state.groundY-state.body.groundToWaist*k+(d[0]!*s+d[1]!*c+state.body.crouchDrop*state.crouch)*k];
  }
  return [
    state.x + (state.body.restHand[0] - state.body.waist[0]) * state.facing * k,
    // Height above ground of a design point = spaceHeight - design y (crouch
    // lowers the whole body).
    state.groundY - (state.body.spaceHeight - state.body.restHand[1] - state.body.crouchDrop * state.crouch) * k,
  ];
}


function rotateVector(v: [number,number], deg: number): [number,number] {
  const r=deg*Math.PI/180,c=Math.cos(r),s=Math.sin(r);
  return [v[0]*c-v[1]*s,v[0]*s+v[1]*c];
}
function angleDelta(deg: number): number { return ((deg+180)%360+360)%360-180; }

function approach(current: number, goal: number, maxDelta: number): number {
  return current < goal ? Math.min(goal, current + maxDelta) : Math.max(goal, current - maxDelta);
}

/** Slow the final native hip rise before planted leg IK reaches extension. */
function recoverCrouch(state: ActorState, dt = DT): number {
  if (!state.skeletonViews) return approach(state.crouch, 0, CROUCH_RATE * dt);
  const minimum=state.supportMinimum??0;
  if (state.crouch-minimum < .0001) return minimum;
  return approach(state.crouch, minimum, Math.min(CROUCH_RATE * dt, (state.crouch-minimum) * dt / .12));
}

/** Finite travel, shared by incoming contact and outgoing withdrawal. */
function travelHand(from: [number, number], to: [number, number], settleSec = 0, speed = 480, dt = DT): [number, number] {
  const distance = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const fraction = distance === 0 ? 1 : Math.min(1, speed * dt / distance, settleSec ? dt / settleSec : 1);
  return [from[0] + (to[0] - from[0]) * fraction, from[1] + (to[1] - from[1]) * fraction];
}

/** Distance from `shoulder` to the segment a->b (0 when the segment passes through it). */
function segmentClearance(shoulder: [number, number], a: [number, number], b: [number, number]): number {
  const abx = b[0] - a[0], aby = b[1] - a[1];
  const len2 = abx * abx + aby * aby;
  const t = len2 === 0 ? 0 : Math.max(0, Math.min(1,
    ((shoulder[0] - a[0]) * abx + (shoulder[1] - a[1]) * aby) / len2));
  return Math.hypot(shoulder[0] - (a[0] + abx * t), shoulder[1] - (a[1] + aby * t));
}

function sweepGoal(previous: [number, number], goal: [number, number], bone: number, facing: number): [number, number] {
  // Steer outward early, then let the offset vanish smoothly at the endpoint.
  return [goal[0] + facing * .55 * (goal[1] - previous[1]) ** 2 / bone, goal[1]];
}

/** Withdrawal of a reach hand that must not pass through the arm's fold circle.
 *
 * A straight line from the key pose back to the rest hand can pass INSIDE
 * |upper-fore| of the shoulder, where `solveArmIK` has no solution: it clamps the
 * distance onto the fold circle, and once the hand crosses the shoulder's normal
 * the elbow snaps to the other branch. The drawn forearm then turns 180 deg in a
 * single substep, `segment-angle-rate` refuses that substep, and the whole
 * substep -- its orientation declarations included -- is rolled back. Measured on
 * a `think` beat followed by two view changes: the chord from the chin pose to
 * the rest hand (64.6 px and 156.8 px from the shoulder) passes within 9.99 px of
 * the shoulder while the fold radius is 17.31 px.
 *
 * Straight travel is kept verbatim whenever the chord clears the fold circle, so
 * every withdrawal that already worked is byte-identical. Only a chord that would
 * cut inside it is rerouted in polar coordinates about the shoulder: both ends lie
 * outside the fold circle, and a polar interpolation keeps the radius between the
 * two end radii, so the hand arcs around the shoulder instead of through it. The
 * speed cap keeps its px/s meaning by being applied to the arc length.
 */
function retractHand(state: ActorState, previous: [number, number], rest: [number, number],
  delta: number, shoulder = geometryShoulder(state)): [number, number] {
  const speed = state.skeletonViews ? 240 : 480;
  const settle = state.skeletonViews ? .05 : .1;
  const straight = travelHand(previous, rest, settle, speed, delta);
  if (!state.skeleton) return straight;
  const fold = (Math.abs(state.skeleton.arm.upper - state.skeleton.arm.fore) + 1e-3) * state.scale;
  if (!(fold > 0) || segmentClearance(shoulder, previous, rest) >= fold) return straight;
  const pr = Math.hypot(previous[0] - shoulder[0], previous[1] - shoulder[1]);
  const tr = Math.hypot(rest[0] - shoulder[0], rest[1] - shoulder[1]);
  const pa = Math.atan2(previous[1] - shoulder[1], previous[0] - shoulder[0]);
  let dth = Math.atan2(rest[1] - shoulder[1], rest[0] - shoulder[0]) - pa;
  while (dth > Math.PI) dth -= 2 * Math.PI;
  while (dth < -Math.PI) dth += 2 * Math.PI;
  const arc = Math.hypot(tr - pr, ((pr + tr) / 2) * dth) || 1;
  const fraction = Math.min(1, (speed * delta) / arc, settle ? delta / settle : 1);
  // Never closer to the shoulder than the nearer END of the withdrawal: both
  // ends are outside the fold circle, so the path cannot cut inside it.
  const r = Math.max(pr + (tr - pr) * fraction, Math.min(pr, tr));
  const a = pa + dth * fraction;
  return [shoulder[0] + r * Math.cos(a), shoulder[1] + r * Math.sin(a)];
}

/** Bow envelope: bend in over the first 45%, hold to 62%, return upright. */
function bowEnvelope(t: number, dur: number): number {
  const t1 = dur * 0.45, t2 = dur * 0.62;
  return t < t1 ? smoothstep01(t / t1) : t < t2 ? 1 : smoothstep01(Math.max(0, 1 - (t - t2) / (dur - t2)));
}

/** Nod envelope: two full dips across the duration (0→1→0→1→0). */
function nodEnvelope(t: number, dur: number): number {
  return 0.5 - 0.5 * Math.cos((t / dur) * 4 * Math.PI);
}

/** Swing angle envelope: a trapezoid velocity profile (ease in, constant,
 *  ease out), returned as the fraction of the turn already travelled. A linear
 *  turn starts and stops at full speed, which the joint-rate checks reject. */
function swingEnvelope(t: number, dur: number): number {
  if (!(dur > 0)) return 1;
  const ramp = Math.min(dur / 3, Math.max(dur * SWING_RAMP_SHARE, 1e-6));
  const total = dur - ramp;
  const eased = (u: number) => u * u * u - (u * u * u * u) / 2;
  if (t <= 0) return 0;
  if (t >= dur) return 1;
  if (t < ramp) return (ramp * eased(t / ramp)) / total;
  if (t > dur - ramp) return (total - ramp * eased((dur - t) / ramp)) / total;
  return (ramp / 2 + (t - ramp)) / total;
}

function nativeCadence(state:ActorState):number {
  if(!state.skeletonViews||!state.skeleton)return 2.2;
  const sk=state.skeleton;
  const leg=Math.min(...(['l','r'] as const).map(side=>{
    const h=sk.joints[`hip_${side}`]!,k=sk.joints[`knee_${side}`]!,f=sk.joints[`foot_${side}`]!;
    return Math.hypot(k[0]-h[0],k[1]-h[1])+Math.hypot(f[0]-k[0],f[1]-k[1]);
  }));
  return WALK_SPEED/(leg*state.scale*.8);
}
/** Persistent world anchors: no target is rewritten while its foot is stance. */
function advanceSupport(state:ActorState,previousX:number,dt:number):void {
  if(!state.skeletonViews||!state.skeleton)return;
  // A hanging body's feet are not planted: they dangle from the hips and the
  // grip carries the body (slice B), so no support target is rewritten.
  if(state.hang)return;
  const sk=state.skeleton,k=state.scale,dir=geometryFacing(state);
  const rest=(side:'l'|'r',x:number):[number,number]=>{
    const f=sk.joints[`foot_${side}`]!;
    return [x+dir*(f[0]-sk.space.width/2)*k,state.groundY+(f[1]-sk.space.height)*k];
  };
  if(!state.feet)state.feet=Object.fromEntries((['l','r'] as const).map(side=>{
    const target=rest(side,previousX);return [side,{target,from:target,landing:target,swing:false}];
  })) as NonNullable<ActorState['feet']>;
  const velocity=(state.x-previousX)/dt;
  // At an idle half-cycle boundary, land the outgoing swing before deciding
  // whether another foot needs a step. Stance anchors are never rewritten.
  if(state.moveTarget===null&&Math.abs(state.stagger)<=1&&
      (state.walkPhase===.5||state.walkPhase===1)){
    const outgoing=state.walkPhase===.5?'l':'r';
    const foot=state.feet[outgoing];
    if(foot.swing){foot.target=[...foot.landing];foot.swing=false;}
    const settled=(['l','r'] as const).every(side=>{
      const foot=state.feet![side],target=rest(side,state.x);
      return !foot.swing&&Math.hypot(foot.target[0]-target[0],foot.target[1]-target[1])<.02;
    });
    if(settled)state.walkPhase=0;
  }
  const phase=state.walkPhase;
  let minimum=0,hardMinimum=0;
  for(const side of ['l','r'] as const){
    const foot=state.feet[side],local=side==='l'?phase%1:(phase+.5)%1;
    const swing=phase>0&&local<.5;
    // During a carrying step-back start the feet replant under the still body:
    // an in-flight landing was aimed along the old direction. The landing
    // eases to the rest point (never jumps) so the drawn leg stays continuous.
    if(swing&&state.walkEase>0){
      const target=rest(side,state.x);
      foot.landing=[approach(foot.landing[0],target[0],420*dt),approach(foot.landing[1],target[1],420*dt)];
    }
    if(swing&&!foot.swing){
      foot.from=[...foot.target];
      const remaining=state.moveTarget===null?0:state.moveTarget-state.x;
      const ahead=Math.sign(velocity)*Math.min(Math.abs(remaining),Math.abs(velocity)*(.75-local)/nativeCadence(state));
      foot.landing=rest(side,state.x+ahead);
    }
    if(swing){
      const t=local*2,blend=smoothstep01(t);
      foot.target=[foot.from[0]+(foot.landing[0]-foot.from[0])*blend,
        foot.from[1]+(foot.landing[1]-foot.from[1])*blend-Math.sin(Math.PI*t)**2*22*k];
    }else if(foot.swing){
      if(state.fallen){
        // A fallen body cannot snap its swing foot down: glide it to the
        // landing at a bounded rate while the collapse continues underneath.
        foot.target=[approach(foot.target[0],foot.landing[0],480*dt),
          approach(foot.target[1],foot.landing[1],480*dt)];
        if(Math.hypot(foot.target[0]-foot.landing[0],foot.target[1]-foot.landing[1])<.5){
          foot.target=[...foot.landing];
        }
      }
      else foot.target=[...foot.landing];
    }
    // The fallen glide keeps its own swing flag until the foot lands (the
    // frozen walk phase would otherwise declare a mid-air foot stance, and a
    // supported mid-air sole is exactly what the proposal must reject).
    foot.swing=state.fallen
      ?(foot.swing&&Math.hypot(foot.target[0]-foot.landing[0],foot.target[1]-foot.landing[1])>=.01)
      :swing;
    const target:[number,number]=[sk.space.width/2+dir*(foot.target[0]-state.x)/k,
      sk.space.height+(foot.target[1]-state.groundY)/k];
    const interval=legDropInterval(sk,side,target);
    if(!interval){state.supportMinimum=Infinity;return;}
    const required=interval[0]/state.body.crouchDrop;
    const reserve=phase>0?12/state.body.crouchDrop:0;
    hardMinimum=Math.max(hardMinimum,required);
    minimum=Math.max(minimum,required+reserve);
  }
  state.crouch=Math.max(hardMinimum,state.crouch,approach(state.crouch,minimum,CROUCH_RATE*dt));
  state.supportMinimum=Math.min(state.crouch,minimum);
}

interface ActorState {
  id: string;
  x: number;
  vx: number;
  facing: 1 | -1;
  groundY: number;
  scale: number;
  body: ActorBody;
  skeleton: Skeleton | undefined;
  skeletonViews?: Record<FigureView,Skeleton>;
  orientation?: string;
  /** Set on the ONE substep whose art view changed: the world offset its stance
   *  anchors were rewritten by. A view change swaps the whole drawing, so the
   *  feet must be placed by the new drawing's rest geometry; the offset is kept
   *  for that substep only, so the proposal can tell a swapped drawing (not a
   *  limb motion) from a snap. Cleared at the end of every substep. */
  viewShift?: {l:[number,number];r:[number,number]};
  /** Running sum of every `viewShift` this scene has applied. Never cleared: it
   *  lets a comparison between two captures say whether the drawing changed in
   *  between, which is what the frame-to-frame presentation check needs. */
  viewShiftCum?: {l:[number,number];r:[number,number]};
  /** Current waist pitch in deg (0 = upright). */
  waist: number;
  /** Crouch 0..1. */
  crouch: number;
  walkPhase: number;
  /** M5 putdown visibility: settle the planted feet under the body before a
   *  carrying step-back translates it (a mid-swing landing belongs to the old
   *  direction and would overstretch the stance leg). */
  walkEase: number;
  supportMinimum?:number;
  feet?:Record<'l'|'r',{target:[number,number];from:[number,number];landing:[number,number];swing:boolean}>;
  skeletonPose?:SkeletonPose;
  lean: number;
  /** Motor-driven destination while a move intent is active. */
  moveTarget: number | null;
  /** M5 putdown visibility: a holder walking to a mark behind its facing
   *  steps back without turning, so the held prop is never mirrored. */
  walkBackward: boolean;
  /** Prop id a completed move intent should grab (transient). */
  grabTarget?: string | null;
  grabContactAt?: number;
  offer?: {recipient: string; prop: string; until: number};
  /** Active grab controller: reach/bend/crouch until the hand physically
   * touches the object's declared body box — then bind (I4). `span` is the
   * first-seen hand-to-aim distance the accent shape measures against. */
  grab: {propId: string; t: number; notBefore?: number; accent: number; span?: number} | null;
  /** Acting-shape accent carried from the intent to the grab it arms. */
  grabAccent?: number;
  /** Acting-shape settle carried from a move+grab to the hold it starts. */
  grabSettle?: number;
  /** M5 joint shaping: 0..1 weight shift carried by a shaped held prop, so a
   *  bind/hold never locks the elbow and wrist (0 = still hold, pre-M5). */
  holdShape: number;
  holdT: number;
  /** The breath offset currently applied to the hand (absolute, so it is
   *  removed before the next travel step instead of accumulating). */
  holdBreath: [number, number];
  /** Acting-shape pre-roll in flight (M5 anticipation): the beat waits while
   *  the torso shifts weight opposite the intended motion. */
  prep: {t: number; dur: number; peak: number; sign: 1 | -1} | null;
  /** The prop bound to the hand; position = hand every substep until release. */
  holding: string | null;
  /** The off hand's own hold (R7): a second, narrower channel — the left hand
   *  carries and releases, and never places, offers or strikes. */
  off: OffHandState;
  refusal?: PickupRefusal;
  carryShoulder?:[number,number];
  reachShoulder?:[number,number];
  /** Shoulder-relative hand offset blend after binding (arm relaxes to carry). */
  holdRel: {from: [number, number]; t: number; dur: number} | null;
  /** Push hand drive: the force accelerates the HAND; a taut arm drags the body.
   *  Phase "approach" walks the pusher into arm's range first (his own legs —
   *  legitimate locomotion); "drive" extends the hand and conducts force. */
  stroke?: {recover:boolean; racket:string; target:string; serve:boolean; start:number; force:number; sec:number; hit?:number};
  handDrive: {target: string; force: number; t: number; sec: number; speed: number; hand: [number, number]; contact: boolean; phase: "approach" | "drive"; contactT: number | null; recover: boolean; returnT?: number} | null;
  /** Where the hand grips the held prop relative to the hand point (the prop
   *  never teleports to the hand — it stays exactly where the grip landed).
   *  A declared socket supersedes it: the wrist block re-solves the socket
   *  against the live rotation, so `grip` only shapes the settle and the
   *  placement lift. */
  grip: {ox: number; oy: number} | null;
  /** The settled grip: the prop origin relative to the hand when the hand
   *  sits at the object's box CENTER (small objects are carried at their
   *  middle). The grip eases here over the holdRel settle, never snaps. */
  gripGoal: {ox: number; oy: number} | null;
  /** Live pursuit: the actor id whose CURRENT position the walk follows
   *  (handovers chase a mover; the stop point is the adjacency clamp). */
  pursue: string | null;
  /** Placing: the support surface y the held prop is being lifted onto;
   *  the hand rises until the prop base clears the surface, then releases. */
  place: number | null;
  /** M5 putdown visibility: 0..1 outward hand travel while placing, so a
   *  shaped release rests the prop clear of the holder's body. */
  placeOut: number;
  /** Reaching/exerting/holding state: the world-space point the hand is at. */
  reach: { tx: number; ty: number; target: string; contact: boolean; chin?: boolean; sweepSpan?: number } | null;
  /** Preserve the outgoing contact hand until it has returned to rest. */
  retract: boolean;
  retractInfluence: number;
  retractElapsed: number;
  retractDuration: number;
  propAngleAtBind: number;
  /** Impulse queue for stagger momentum. */
  stagger: number;
  /** Recovery steps taken for the current stagger event. */
  stepsTaken: number;
  /** True on the substep a recovery step plants (baked as a frame marker). */
  stepPlanted?: boolean;
  /** Accumulated slide for the current stagger event (px). */
  staggerSlide: number;
  /** Slice 4 fall: the active collapse envelope; `fallen` keeps the body
   *  down (get-up is out of scope) and blocks every balance recovery. */
  fall: {t: number; dur: number; dir: 1 | -1} | null;
  fallen: boolean;
  /** Torso-pitch gesture in flight (bow/nod/shiver): the waist/lean follows a
   *  fixed envelope; weight stays planted, nothing translates or contacts. */
  gesture: {kind: "bow" | "nod" | "shiver"; t: number; dur: number} | null;
  /** Reach gesture in flight (point/wave/raise/think): the hand travels to a
   *  fixed aim at real hand speed, holds, then returns via the shared retract. */
  handGesture: {
    sweep: boolean;
    chin: boolean;
    kind: "point" | "wave" | "raise" | "think"; target: string; t: number; dur: number;
    /** Hand position when the beat started: the accent/settle span origin. */
    from: [number, number];
    accent: number;
    settle: number;
    /** Beat time the hand first reached the key pose (settle starts here). */
    keyAt: number | null;
  } | null;
  /** Slice B giant swing: the body is attached to a hanging support's grip
   *  line — the feet are not planted (I1 becomes "the grip attaches"), the
   *  arms are pinned to the grip, and the whole body turns about the pivot.
   *  `x`/`groundY` stay the UNROTATED hang placement: the renderer turns the
   *  drawn body about the grip design point, so the baked channels keep
   *  meaning what they always meant. */
  hang: {
    armTime?: number;
    tuckStart?: number;
    tuck: boolean;
    support: MotorSupport;
    /** World pivot: the grip line point the hands hold. */
    pivot: [number, number];
    /** Design-space grip point in the unmirrored design frame. */
    grip: [number, number];
    /** Unrotated hang placement (waist anchor and ground line). */
    x: number;
    groundY: number;
    limit: {forward: number; back: number};
    /** Beat time, the mount it expected to spend arriving, and the turn. */
    t: number;
    mountDur: number;
    turnDur: number;
    /** The hands are on the grip: the grip carries the body (feet unplanted). */
    engaged: boolean;
    /** The placement has settled onto the hang; the turn may run. */
    mounted: boolean;
  } | null;
}

interface PropState {
  solid?: PropSolid;
  grip?: MotorGrip;
  rotation: number;
  carryVelocity: [number,number];
  /** Declared flight physics; absent for a placement-only prop. */
  projectile?: Projectile;
  /** A `projectile.struck` beat this substep has not published yet. It lives on
   *  the prop state so a rejected whole-body attempt drops it with the rest of
   *  the candidate: the accepted substep publishes it once and clears it. */
  strike?: {at: number; velocity: [number, number]};
  /** A `projectile.settled` beat, published the same way. */
  settle?: {at: number; position: [number, number]};
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  falling: boolean;
  size: [number, number];
  touchBox?: {a: [number, number]; b: [number, number]};
  strikeBox?: MotorPropInput["touchBox"];
  /** Stage-space aim/anchor offset from the base point (#910); absent means the
   *  prop's own frame centre. Never derived from `touchBox`. */
  aim?: [number, number];
}

/** The CONTACT primitive (#910): the box a hand's circle must overlap for the
 *  prop to be touched, shoved or struck. The box decides touch and nothing
 *  else — no hand is aimed at its centre as a staging choice. */
function propBoxWorld(prop: PropState, box = prop.touchBox): {a: [number, number]; b: [number, number]} {
  return box
    ? {a: [prop.x + box.a[0], prop.y + box.a[1]], b: [prop.x + box.b[0], prop.y + box.b[1]]}
    : {a: [prop.x - prop.size[0] / 2, prop.y - prop.size[1]], b: [prop.x + prop.size[0] / 2, prop.y]};
}

/** The STAGING AIM/ANCHOR (#910): where a hand is sent, the height a drive hand
 *  chases, the goal of a gesture at a prop. It is the prop's own declared
 *  anchor (`placement.aim`, staged), NOT the contact box's centre.
 *
 *  Before #910 these were one point, and that is what made the shuttle's
 *  declared box load-bearing: correcting the box re-aimed the serve. The box
 *  says where the drawn body physically is (contact); the aim says where a hand
 *  belongs (staging). A prop whose drawn body sits off its anchor can state
 *  both, and each means only itself. Undeclared, the aim is the centre of the
 *  prop's own drawn frame, so no prop needs a contact box in order to be aimed
 *  at.
 *
 *  Exception, and it is a contact need rather than a conflation: a GRAB reaches
 *  the drawn body (`propBodyAim`), because a hand cannot take hold of something
 *  it does not touch. The box decides touch on that path too. */
function propAim(prop: PropState, grip = false): [number, number] {
  if (grip && prop.grip) { const offset=rotateVector(prop.grip.at,prop.rotation);return [prop.x+offset[0],prop.y+offset[1]]; }
  if (prop.aim) return [prop.x + prop.aim[0], prop.y + prop.aim[1]];
  return [prop.x, prop.y - prop.size[1] / 2];
}

/** The DRAWN BODY's centre: what a grabbing hand must reach. Used only by the
 *  grab paths, where reaching the body IS the contact requirement (#910). */
function propBodyAim(prop: PropState): [number, number] {
  const box = propBoxWorld(prop);
  return [(box.a[0] + box.b[0]) / 2, (box.a[1] + box.b[1]) / 2];
}

/** A declared support surface in stage space. A released prop falls to the
 * highest flat surface under its x. A `hanging` surface adds the grip line a
 * body attaches to and the rotation it may turn through (slice B). */
export interface MotorSupport {
  x0: number;
  x1: number;
  y: number;
  /** Declared name; a swing intent may target it. */
  name?: string;
  /** Id of the staged object that declares this surface, when one does. */
  owner?: string;
  kind?: "hanging";
  /** Grip line the hands attach along (stage space). */
  grip?: {x0: number; x1: number; y: number; oblique?: SkeletonPose["railView"]};
  /** Degrees the body may turn about the grip from its hanging rest pose. */
  rotationLimit?: {forward: number; back: number};
}

export interface MotorScene {
  durationSec: number;
  actors: MotorActorInput[];
  props: MotorPropInput[];
  /** Declared support surfaces (stage space): a released prop falls to the
   * highest surface under its x, else to the ground line. A prop declared
   * `projectile` lands on the set's lowest declared surface (its floor) instead — staging's
   * actor clamp is a composition convention, not a surface. */
  supports?: MotorSupport[];
  /** Ground line fallback for released props that are not projectiles. */
  groundY?: number;
  /** Target resolution: id -> stage x (actors and props share the space). */
  resolveX(id: string): number | undefined;
}

/** How much a declared mass changes the speed the same strike imparts: the
 *  reference mass leaves at the calibrated speed, a heavier prop in inverse
 *  proportion. */
function strikeMassRatio(projectile: Projectile): number {
  return STRIKE_REFERENCE_MASS / projectile.mass;
}

/** The struck contact: an `instant` hit spends the whole force window in the
 *  first touching substep and the prop leaves in that substep, on the strike
 *  arc; `sustained` keeps the per-substep conduction every pre-Wave-0 contact
 *  uses (a shoved crate). Both record the `projectile.struck` beat. */
function strikeProjectile(prop: PropState, dir: 1 | -1, force: number, sec: number, now: number): void {
  const physics = prop.projectile!;
  const struckSpeed = force * STRIKE_SPEED_PER_FORCE_SEC * sec * strikeMassRatio(physics);
  // Restitution is the bounce the prop keeps, and on a struck contact it is
  // also the share the hit returns: a livelier prop leaves faster.
  const speed = Math.min(STRIKE_MAX_SPEED, struckSpeed * (1 + physics.restitution));
  const elevation = STRIKE_ELEVATION * Math.PI / 180;
  prop.vx = dir * Math.cos(elevation) * speed;
  prop.vy = -Math.sin(elevation) * speed;
  prop.falling = true;
  prop.settle = undefined;
  prop.strike = {at: now, velocity: [prop.vx, prop.vy]};
}

/** Let go of the held prop: every hold channel clears, the prop keeps whatever
 *  motion it already has. Split out of `propOpenHand` because a STRIKE also
 *  ends the hold but has already set the launch velocity itself — the release
 *  path's velocity write would overwrite the launch with a zero carry. */
function clearHandHold(state: ActorState): void {
  state.holding = null;
  delete state.refusal;
  state.holdRel = null;
  state.holdShape = 0;
  state.holdT = 0;
  state.holdBreath = [0, 0];
  state.grip = null;
  state.gripGoal = null;
  state.place = null;
  state.placeOut = 0;
  state.retract = state.reach !== null;
}

/** Open the hand: the held prop detaches and falls under gravity. */
function propOpenHand(state: ActorState, props: Map<string, PropState>, free = false): void {
  const heldProp = state.holding ? props.get(state.holding) : undefined;
  if (heldProp) {
    heldProp.falling = true;
    heldProp.vx = free ? heldProp.carryVelocity[0] : 0;
    heldProp.vy = free ? heldProp.carryVelocity[1] : Math.max(0, -heldProp.vy);
  }
  clearHandHold(state);
}

/** Let go of the OFF hand's prop (R7). The left channel has no placing, no
 *  offer and no strike: opening it is the whole release. */
function clearOffHand(state: ActorState): void {
  state.off.holding = null;
  delete state.off.refusal;
  state.off.grip = null;
  state.off.gripGoal = null;
  state.off.rel = null;
  state.off.t = 0;
  state.off.breath = [0, 0];
  // The hand stays where it is and withdraws from there: `retract` carries the
  // outgoing point, so the arm never snaps and the drawn hand never teleports.
  state.off.retract = state.off.reach ? {t: 0} : null;
  state.off.grab = null;
  state.off.grabTarget = null;
}

/** Open the off hand: the prop falls under gravity (or keeps its carry
 *  velocity on a free release), exactly as the right hand's open does. */
function propOpenHandOff(state: ActorState, props: Map<string, PropState>, free = false): void {
  const heldProp = state.off.holding ? props.get(state.off.holding) : undefined;
  if (heldProp) {
    heldProp.falling = true;
    heldProp.vx = free ? heldProp.carryVelocity[0] : 0;
    heldProp.vy = free ? heldProp.carryVelocity[1] : Math.max(0, -heldProp.vy);
  }
  clearOffHand(state);
}

/** Slice 4 fall (docs/8_MOTOR.md): balance is cut — stepping,
 *  posture recovery, drives and gestures end; the collapse envelope drops the
 *  body through the shared FK and it stays down (get-up is out of scope). */
function startFall(state: ActorState, dir: 1 | -1, dur = FALL_DUR): void {
  if (state.fall || state.fallen) return;
  // A mid-swing foot is NOT snapped to its landing here: the walk phase
  // freezes and advanceSupport glides the swing down at a bounded rate (an
  // instant landing snaps the shin IK and the whole-body proposal correctly
  // rejects it).
  state.walkPhase = 0;
  state.fall = {t: 0, dur, dir};
  state.fallen = true;
  state.staggerSlide = 0;
  // The failed final catch: the last momentum fraction a recovery step would
  // have caught is absorbed by the collapse itself (the ground catches what
  // the feet no longer can).
  state.stagger -= Math.sign(state.stagger) * Math.abs(state.stagger) * state.body.catchFraction;
  state.handDrive = null;
  state.gesture = null;
  state.handGesture = null;
  state.grab = null;
  state.grabTarget = null;
  state.pursue = null;
  state.moveTarget = null;
  // Balance is cut: a preparation cannot finish and nothing settles.
  state.prep = null;
  // An in-flight reach retracts through the shared path — no arm snap.
  state.retract = state.retract || state.reach !== null;
}

function pairedProfile(state: ActorState, sk: Skeleton): boolean {
  return state.skeletonViews?.side===sk &&
    ["shoulder","elbow","hand"].every(j=>sk.joints[j+"_l"]!.every((v,i)=>v===sk.joints[j+"_r"]![i]));
}

/**
 * Slice B giant swing, attach (docs/8_MOTOR.md): a `swing` intent
 * binds the body to a hanging support's grip line. The hang placement is solved
 * from the declared skeleton — the shoulder sits one bone-length below the grip
 * so the drawn arm reaches it without the IK clamping — and the beat is split
 * into a mount the body spends arriving and a turn of whatever is left.
 * Returns false when the scene declares no hanging support (a diagnostic is
 * pushed instead of a silently ignored beat).
 */
function startSwing(state: ActorState, intent: MotorIntent, supports: MotorSupport[], rejectAction: (message:string)=>void): boolean {
  if (state.hang || state.fallen || state.fall) return false;
  const hanging = supports.filter((support) => support.kind === "hanging" && support.grip && support.rotationLimit);
  const support = intent.target === undefined
    ? hanging[0]
    : hanging.find((candidate) => candidate.name === intent.target || candidate.owner === intent.target);
  if (!support) {
    rejectAction(`swing: ${state.id} at ${intent.at.toFixed(3)}s has no hanging support${intent.target ? ` "${intent.target}"` : ""} to attach to; declare placement.kind "hanging" with a grip line and a rotationLimit`);
        return false;
  }
  if (!state.skeleton) return false;
  const k = state.scale;
  const facing = geometryFacing(state);
  const space = state.skeleton.space;
  const grip = support.grip!;
  if (grip.oblique && (!intent.tuck || !pairedProfile(state,state.skeleton) || grip.x1<=grip.x0)) {
    rejectAction(`swing: ${state.id} oblique rail requires a tucked side pose with paired arm anchors and a positive grip span`);
    return false;
  }
  const pivot: [number, number] = [(grip.x0 + grip.x1) / 2, grip.y];
  // The shoulder hangs one bone-length below the grip, so the drawn hand lands
  // on it at full extension (the hand radius is not part of the bone reach).
  const bone = (state.skeleton.arm.upper + state.skeleton.arm.fore) * k;
  const shoulder: [number, number] = [pivot[0], pivot[1] + bone];
  // Invert the waist FK (shoulderAt with pitch 0, crouch 0).
  const x = shoulder[0] - facing * state.body.shoulderFromWaist[0] * k;
  const groundY = shoulder[1] - state.body.shoulderFromWaist[1] * k + state.body.groundToWaist * k;
  const hand = state.reach ? [state.reach.tx, state.reach.ty] as [number, number] : restHandAt(state);
  const mountDur = Math.max(
    Math.abs(x - state.x) / MOUNT_ROOT_RATE,
    Math.abs(groundY - state.groundY) / MOUNT_ROOT_RATE,
    Math.hypot(pivot[0] - hand[0], pivot[1] - hand[1]) / MOUNT_HAND_RATE,
  );
  state.hang = {
    support, pivot, tuck: intent.tuck === true,
    grip: [space.width / 2 + (pivot[0] - x) / k, space.height - (groundY - pivot[1]) / k],
    x, groundY,
    limit: support.rotationLimit!,
    t: 0, mountDur, turnDur: Math.max(SWING_MIN_TURN_SEC, Math.max(0.3, intent.duration) - mountDur),
    engaged: false, mounted: false,
  };
  state.moveTarget = null;
  state.pursue = null;
  state.grab = null;
  state.grabTarget = null;
  state.handGesture = null;
  state.gesture = null;
  state.fall = null;
  state.stagger = 0;
  state.retract = false;
  // The dangling legs need their rest targets before the grip carries the body.
  if (!state.feet) advanceSupport(state, state.x, DT);
  return true;
}

/** The turn angle in degrees, forward-positive: `forward` turns the way the
 *  body faces, `back` the other way, both bounded by the declared limit. It
 *  starts when the body has actually settled onto the grip, so a slow mount
 *  never eats the turn it was given. */
function swingAngle(hang: NonNullable<ActorState["hang"]>): number {
  const t = hang.t - hang.mountDur;
  const span = hang.limit.forward;
  const phase = swingEnvelope(t, hang.turnDur);
  // Modulate speed by 30% without moving the mount, inversion or stop.
  const arc = hang.tuck && span === 360 ? phase + .3 * Math.sin(2 * Math.PI * phase) / (2 * Math.PI) : phase;
  const angle = span * arc;
  return Math.max(-hang.limit.back, Math.min(hang.limit.forward, angle));
}

/** Start with dangling legs and, when requested, fold toward the lower arc.
 *  The soles GLIDE there instead of being snapped on: at the takeover one foot
 *  is still mid-stride, and moving it the whole way in one substep extends the
 *  leg IK past its chain, which the whole-body proposal rejects. */
function hangFeet(state: ActorState, dt: number): void {
  const sk = state.skeleton;
  if (!sk || !state.feet) return;
  const k = state.scale, dir = geometryFacing(state);
  const hang = state.hang!;
  const ramp = hang.tuckStart === undefined ? 0 : Math.min(1, (hang.t-hang.tuckStart)/.36);
  const fold = ramp*ramp*(3-2*ramp) * (1+Math.cos(swingAngle(hang)*Math.PI/180))/2;
  for (const side of ['l', 'r'] as const) {
    const f = sk.joints[`foot_${side}`]!;
    const leg = f[1]-sk.joints[`hip_${side}`]![1];
    const target: [number, number] = [state.x + dir * (f[0] - sk.space.width / 2 - leg*.37*fold) * k,
      state.groundY + (f[1] - sk.space.height - leg*.62*fold) * k];
    const foot = state.feet[side];
    foot.target = [approach(foot.target[0], target[0], HANG_FOOT_RATE * dt),
      approach(foot.target[1], target[1], HANG_FOOT_RATE * dt)];
    foot.from = [...foot.target];
    foot.landing = [...foot.target];
    foot.swing = false;
  }
}

/**
 * Slice B giant swing, per substep. Two phases, in the order a body actually
 * mounts a bar: the hands travel to the grip line while the body is still
 * standing on its feet, then the grip carries it and the placement settles onto
 * the hang at bounded rates (the whole-body proposal accepts every substep).
 * The renderer rotates the solved body about the grip. A tuck varies leg IK
 * inside that frame while the grip stays fixed.
 *
 * The takeover is a rate-bounded handover, not a switch: the crouch, the waist
 * and the last half-step of the walk settle into the hang over a few substeps,
 * and the dangling soles glide onto the grip placement, so no part of the pose
 * snaps when the weight leaves the feet.
 */
function advanceHang(state: ActorState, dt: number, rejectAction: (message:string)=>void): void {
  const hang = state.hang;
  if (!hang) return;
  hang.t += dt;
  // Nothing answers to the ground any more: no stepping, no stagger.
  state.moveTarget = null;
  state.pursue = null;
  state.retract = false;
  state.stagger = 0;
  const hand: [number, number] = state.reach ? [state.reach.tx, state.reach.ty] : restHandAt(state);
  // The arm has an inner limit as well as an outer one: a target nearer the
  // shoulder than |upper - fore| cannot be solved, and the palm then misses its
  // own target. A swing needs the grip inside one bone-length of the shoulder,
  // which is a staging fact, so an unreachable bar is said out loud.
  const shoulder = geometryShoulder(state);
  const bone = state.body.armReach * state.scale;
  const inner = Math.abs(state.skeleton!.arm.upper - state.skeleton!.arm.fore) * state.scale;
  // Judged on the STANDING pose only: once the grip carries the body the
  // shoulder sits exactly one bone below the pivot by construction.
  const gripSpan = Math.hypot(hang.pivot[0] - shoulder[0], hang.pivot[1] - shoulder[1]);
  if (!hang.engaged && (gripSpan > bone || gripSpan < inner)) {
    rejectAction(`swing: ${state.id} cannot hold its grip at ${hang.support.name ?? "the hanging support"} (${hang.pivot[0].toFixed(0)},${hang.pivot[1].toFixed(0)}); the grip sits ${gripSpan.toFixed(1)}px from the shoulder and this figure holds between ${inner.toFixed(1)}px and ${bone.toFixed(1)}px — stage the bar so its grip line is one extended arm above the staged shoulder`);
    state.hang = null;
    state.retract = false;
    return;
  }
  if (!hang.engaged) {
    // Still standing on its feet: settle the posture the grip will hold, at the
    // rates the body already obeys, so taking the weight never snaps the hips.
    state.waist = approach(state.waist, 0, WAIST_RATE * dt);
    state.crouch = approach(state.crouch, 0, CROUCH_RATE * dt);
    state.lean *= 0.9;
    let next = travelHand(hand, hang.pivot, 0, MOUNT_HAND_RATE, dt);
    // The rising hand arcs past the shoulder instead of through it: inside the
    // inner arm limit the two-bone solve has no solution and the palm misses.
    const dx = next[0] - shoulder[0], dy = next[1] - shoulder[1], span = Math.hypot(dx, dy);
    if (span > 1e-6 && span < inner) next = [shoulder[0] + (dx / span) * inner, shoulder[1] + (dy / span) * inner];
    state.reach = {tx: next[0], ty: next[1], target: hang.support.name ?? "swing", contact: true};
    if (Math.hypot(next[0] - hang.pivot[0], next[1] - hang.pivot[1]) <= 0.5) {
      hang.engaged = true;
      if (hang.tuck) hang.tuckStart = hang.t;
      // The mount ended earlier than planned: give the turn the rest of the
      // beat instead of the shorter window the estimate allowed.
      hang.mountDur = Math.min(hang.mountDur, hang.t);
    }
    return;
  }
  // The grip carries the body: it settles the posture the grip holds at the
  // rates the body already obeys. The crouch that kept the planted feet inside
  // their chain and the last half-step of the walk are still in flight, and
  // snapping either moves the hip ~7px and the walking knee ~35px in a single
  // substep, which the whole-body proposal rejects.
  state.walkPhase = approach(state.walkPhase, 0, nativeCadence(state) * dt);
  state.waist = approach(state.waist, 0, WAIST_RATE * dt);
  state.crouch = approach(state.crouch, 0, CROUCH_RATE * dt);
  state.lean = approach(state.lean, 0, WAIST_RATE * dt);
  if (!hang.mounted) {
    state.x = approach(state.x, hang.x, MOUNT_ROOT_RATE * dt);
    state.groundY = approach(state.groundY, hang.groundY, MOUNT_ROOT_RATE * dt);
    if (Math.abs(state.x - hang.x) <= 0.02 && Math.abs(state.groundY - hang.groundY) <= 0.02) hang.mounted = true;
  } else {
    state.x = hang.x;
    state.groundY = hang.groundY;
  }
  hangFeet(state, dt);
  state.reach = {tx: hang.pivot[0], ty: hang.pivot[1], target: hang.support.name ?? "swing", contact: true};
}

function geometryFacing(state: ActorState): 1|-1 {
  if (!state.skeletonViews) return state.facing;
  return facingOfOrientation(state.orientation, state.facing);
}
/** Which way the drawn rest geometry faces for a declared orientation. Front and
 *  back drawings keep the staged facing; every left-hand view mirrors it. */
function facingOfOrientation(orientation: string|undefined, fallback: 1|-1): 1|-1 {
  if (!orientation || orientation==='front' || orientation==='back') return fallback;
  return orientation==='left' || orientation.endsWith('-left') ? -1 : 1;
}
function geometryShoulder(state: ActorState, pitch=state.waist, crouch=state.crouch): [number,number] {
  return shoulderAt(state.x,state.groundY,state.scale,geometryFacing(state),state.body,pitch+(state.skeletonViews?state.lean:0),crouch);
}
/** Aim just to the reaching side of the chin. In a front drawing a vertical
 * lift from the shoulder puts the palm alongside the ear instead. */
function thinkingAim(state: ActorState, shoulder: [number,number], bone: number, chin: boolean): [number,number] {
  const neck = state.skeleton?.joints.neck;
  const joint = state.skeleton?.joints.shoulder_r;
  if (!chin || state.orientation !== "front" || !neck || !joint) {
    return [shoulder[0] + state.facing * bone * 0.06, shoulder[1] - bone * 0.42];
  }
  const facing = geometryFacing(state);
  const angle = facing * (state.waist + state.lean) * Math.PI / 180;
  const dx = facing * (neck[0] - joint[0]) * .7 * state.scale;
  const dy = (neck[1] - joint[1]) * state.scale;
  return [
    shoulder[0] + dx * Math.cos(angle) - dy * Math.sin(angle),
    shoulder[1] + dx * Math.sin(angle) + dy * Math.cos(angle),
  ];
}

function geometryShoulderL(state: ActorState, pitch=state.waist, crouch=state.crouch): [number,number] {
  return shoulderAt(state.x,state.groundY,state.scale,geometryFacing(state),state.body,pitch+(state.skeletonViews?state.lean:0),crouch,"l");
}
function clampHandToReach(state: ActorState, hand: [number,number], side: "r" | "l" = "r"): [number,number] {
  if (!state.skeletonViews) return hand;
  const sh=side === "r" ? geometryShoulder(state) : geometryShoulderL(state),reach=state.body.armReach*state.scale;
  const dx=hand[0]-sh[0],dy=hand[1]-sh[1],d=Math.hypot(dx,dy);
  return d>reach ? [sh[0]+dx/d*reach,sh[1]+dy/d*reach] : hand;
}

/** Refusing a pickup must never arm the contact/bind controller. The carry
 * channel can acknowledge the request without opening the occupied hand. */
function refuseOccupiedPickup(state: ActorState, side: "r" | "l", target: string, now: number, diagnostics: string[]): boolean {
  const hand = side === "l" ? state.off : state;
  if (!hand.holding) return false;
  const held = hand.holding;
  if (held !== target && !(hand.refusal?.target === target && hand.refusal.at === now)) {
    hand.refusal = {held, target, at: now};
    diagnostics.push(`pickup refused: ${state.id} cannot pick up ${target} with the ${side === "l" ? "left" : "right"} hand at ${now.toFixed(3)}s; that hand is holding ${held}`);
  }
  return true; // Picking up what this hand already holds is an idempotent no-op.
}

const PICKUP_REFUSAL_RETURN = .42;
const PICKUP_REFUSAL_END = .44 + PICKUP_REFUSAL_RETURN;

/** A short reach with the occupied hand, not a contact attempt: leave
 * posture, grip, and ownership to the carry block. */
function pickupRefusalGoal(state: ActorState, refusal: PickupRefusal, prop: PropState,
  shoulder: [number, number], carry: [number, number], now: number): [number, number] {
  const aim = prop.grip ? propAim(prop, true) : propBodyAim(prop);
  const dx = aim[0] - shoulder[0], dy = aim[1] - shoulder[1];
  const bone = (state.skeleton ? state.skeleton.arm.upper + state.skeleton.arm.fore : state.body.armReach) * state.scale;
  const fraction = Math.min(1, bone * POINT_BONE_EXTENSION / (Math.hypot(dx, dy) || 1));
  const elapsed = now - refusal.at;
  const weight = smoothstep01(elapsed / .32) * (1 - smoothstep01((elapsed - .44) / PICKUP_REFUSAL_RETURN));
  return reachableHand(state, shoulder, [
    carry[0] + (shoulder[0] + dx * fraction - carry[0]) * weight,
    carry[1] + (shoulder[1] + dy * fraction - carry[1]) * weight,
  ]);
}

/** Walk arrival hooks shared by normal and clamp-pinned arrival. */
function arriveMotorWalk(
  state: ActorState,
  props: Map<string, PropState>,
  now: number,
  diagnostics: string[],
): void {
  state.vx = 0;
  const propId = state.grabTarget;
  if (propId) {
    const prop = props.get(propId);
    if (prop && !refuseOccupiedPickup(state, "r", propId, now, diagnostics) && !state.grab) state.grab = {propId, t: 0, notBefore:state.grabContactAt, accent: state.grabAccent ?? 0};
    state.grabTarget = null;
  }
  // The off hand's own arrival hook (R7): a left-hand pickup starts here.
  const offPropId = state.off.grabTarget;
  if (offPropId) {
    const prop = props.get(offPropId);
    if (prop && !refuseOccupiedPickup(state, "l", offPropId, now, diagnostics) && !state.off.grab) state.off.grab = {propId: offPropId, t: 0, notBefore: state.grabContactAt, accent: state.off.grabAccent ?? 0};
    state.off.grabTarget = null;
  }
  if (state.handDrive?.phase === "approach") {
    state.handDrive.phase = "drive";
    state.handDrive.t = 0;
    const rest = restHandAt(state);
    state.handDrive.hand = [rest[0], rest[1]];
    state.handDrive.speed = 0;
  }
  state.pursue = null;
  // A shaped handover (or a carrying step-back) settles its feet under the
  // body after the walk: a landing computed on the last moving substep can sit
  // a fraction of a px off the rest point, and an unresolved swing would keep
  // the walk cycling.
  state.walkEase = state.walkPhase > 0 && (state.walkBackward || (state.grabSettle ?? 0) > 0)
    ? WALK_EASE_SEC : 0;
  state.walkBackward = false;
}

/**
 * Simulate one scene. Pure and deterministic: same inputs -> identical
 * trajectories. Emits one frame per 24fps tick.
 */
export function simulateScene(scene: MotorScene): MotorTrajectory {
  const frameCount = Math.max(1, Math.ceil(scene.durationSec * FPS));
  let diagnostics: string[] = [];
  let failedActions: string[] = [];
  const rejectAction = (message:string) => {
    diagnostics.push(message);
    failedActions.push(message);
  };
  let exhaustedActors = new Set<string>();
  let actors = new Map<string, ActorState>(
    scene.actors.map((actor) => [actor.id, {
      id: actor.id, x: actor.x, vx: 0, facing: actor.facing, groundY: actor.groundY, scale: actor.scale,
      walkPhase: 0, lean: 0, moveTarget: null, walkBackward: false, walkEase: 0, grab: null, holding: null, holdRel: null, holdShape: 0, holdT: 0, holdBreath: [0, 0], handDrive: null, reach: null, retract: false, retractInfluence: 1, retractElapsed: 0, retractDuration: .65, propAngleAtBind: 0, grip: null, gripGoal: null, pursue: null, place: null, placeOut: 0,
      off: {holding: null, reach: null, grab: null, grabTarget: null, grip: null, gripGoal: null, rel: null, t: 0, breath: [0, 0], angleAtBind: 0, retract: null},
      stagger: 0, stepsTaken: 0, staggerSlide: 0, gesture: null, handGesture: null, prep: null, fall: null, fallen: false, hang: null, body: bodyOf((actor.skeletonViews?.front??actor.skeleton) as Skeleton,actor.skeletonViews!==undefined),
      skeleton: actor.skeletonViews?.front??actor.skeleton, skeletonViews:actor.skeletonViews, orientation:actor.skeletonViews?'front':undefined, waist: 0, crouch: 0,
    }]),
  );
  let props = new Map<string, PropState>(
    scene.props.map((prop) => [prop.id, { id: prop.id, x: prop.x, y: prop.y, vx: 0, vy: 0, falling: false, size: prop.size, solid: prop.solid, touchBox: prop.touchBox, strikeBox: prop.strikeBox, aim: prop.aim, grip: prop.grip, rotation: prop.rotation ?? 0, carryVelocity: [0,0], projectile: prop.projectile }]),
  );
  /** Capability beats, in the order they happened. */
  const events: MotorEvent[] = [];
  const pours=scene.actors.flatMap(actor=>actor.intents.filter(i=>i.intent==="pour").map(i=>{
    const pot=scene.props.find(p=>p.id===i.target), cup=scene.props.find(p=>p.id===i.cup);
    if(pot?.art!=="prop/teapot" || !pot.grip || cup?.art!=="prop/teacup" || cup.heldBy)
      throw new Error("pour requires a teapot with a grip and a stationary teacup");
    return {actor:actor.id,pot,cup,start:i.at,duration:i.duration};
  }));
  pours.sort((a,b)=>a.start-b.start);
  for(const [index,pour] of pours.entries()){
    if(pours.slice(0,index).some(previous=>
      previous.pot.id===pour.pot.id && previous.start+previous.duration>pour.start))
      throw new Error("pour cannot overlap another tilt of the same pot");
  }
  if(new Set(pours.map(p=>p.cup.id)).size!==pours.length)throw new Error("pour supports one fill per cup per scene");

  for(const input of scene.actors){
    if(!input.skeletonViews)continue;
    const state=actors.get(input.id)!;
    state.orientation=(input.orientations??[]).filter(o=>o.at<=0).at(-1)?.orientation??'front';
    state.skeleton=input.skeletonViews[figureViewForOrientation(state.orientation)];
    state.body=bodyOf(state.skeleton,true);
    const first=input.intents.find(i=>i.at<=0&&!i.offerTo&&(i.intent==='grab'||i.intent==='move'));
    const target=first?.target?scene.resolveX(first.target):undefined;
    if(target!==undefined)state.facing=(Math.sign(target-state.x)||state.facing) as 1|-1;
  }

  // A prop staged `held-by(actor[, hand])` starts the scene in that hand: its
  // first frame is the carry socket, not the staged spot, so the bake has no
  // ownership change to make and no prop-rate jump to refuse (R7).
  for (const prop of scene.props) {
    const held = prop.heldBy;
    if (!held) continue;
    const state = actors.get(held.actor);
    const live = props.get(prop.id);
    if (!state || !live) continue;
    const off = held.hand === "hand_l";
    if (off) { state.off.holding = prop.id; state.off.grip = {ox: 0, oy: 0}; state.off.angleAtBind = live.rotation; }
    else { state.holding = prop.id; state.grip = {ox: 0, oy: 0}; state.propAngleAtBind = live.rotation; }
    // The declared socket puts the hand on the drawn handle: the prop's origin
    // sits one rotated socket back from the hand point.
    const socket = live.grip ? {x: live.grip.at[0], y: live.grip.at[1]} : {x: 0, y: 0};
    const rotated = [socket.x * Math.cos(live.rotation * Math.PI / 180) - socket.y * Math.sin(live.rotation * Math.PI / 180),
      socket.x * Math.sin(live.rotation * Math.PI / 180) + socket.y * Math.cos(live.rotation * Math.PI / 180)] as [number, number];
    const sh = off ? geometryShoulderL(state) : geometryShoulder(state);
    const hand: [number, number] = off
      ? [sh[0] - 0.16 * state.body.armReach * state.scale * geometryFacing(state), sh[1] + 0.94 * state.body.armReach * state.scale]
      : [sh[0] + (0.35 / Math.hypot(0.35, 0.94)) * state.body.armReach * state.scale * 0.6 * geometryFacing(state),
         sh[1] + (0.94 / Math.hypot(0.35, 0.94)) * state.body.armReach * state.scale * 0.6];
    live.x = hand[0] - rotated[0];
    live.y = hand[1] - rotated[1];
    live.falling = false;
    live.vx = 0;
    if (off) {
      state.off.grip = {ox: -rotated[0], oy: -rotated[1]};
      state.off.gripGoal = {...state.off.grip};
      state.off.reach = {tx: hand[0], ty: hand[1], target: prop.id, contact: true};
      state.off.shoulder = sh;
    } else {
      state.grip = {ox: -rotated[0], oy: -rotated[1]};
      state.gripGoal = {...state.grip};
      state.reach = {tx: hand[0], ty: hand[1], target: prop.id, contact: true};
      state.carryShoulder = sh;
    }
  }

  // Intent queues per actor, in start order.
  let queues = new Map<string, MotorIntent[]>();
  for (const actor of scene.actors) {
    queues.set(actor.id, [...actor.intents].sort((a, b) => a.at - b.at));
  }

  const actorFrames = new Map<string, MotorActorFrame[]>(scene.actors.map((actor) => [actor.id, []]));
  const propFrames = new Map<string, MotorPropFrame[]>(scene.props.map((prop) => [prop.id, []]));

  /** Publish the beats the accepted substep recorded on its props. A rejected
   *  whole-body attempt never reaches here with its own flags, because the
   *  candidate state it set them on is discarded; this is why the beat is a
   *  prop field and not a callback inside the substep. */
  const publishProjectileEvents = (): void => {
    for (const prop of props.values()) {
      if (prop.strike) {
        events.push({kind: "projectile.struck", prop: prop.id, at: Math.round(prop.strike.at * 1000) / 1000,
          velocity: [Math.round(prop.strike.velocity[0]), Math.round(prop.strike.velocity[1])]});
        prop.strike = undefined;
      }
      if (prop.settle) {
        events.push({kind: "projectile.settled", prop: prop.id, at: Math.round(prop.settle.at * 1000) / 1000,
          position: [Math.round(prop.settle.position[0] * 100) / 100, Math.round(prop.settle.position[1] * 100) / 100]});
        prop.settle = undefined;
      }
    }
  };

  /** The hand point for an actor reaching toward an aim at a given posture. */
  const handTargetAt = (state: ActorState, aim: [number, number], pitch: number, crouch: number, x=state.x): [number, number] => {
    const k = state.scale;
    const sh = geometryShoulder(state,pitch,crouch);
    sh[0] += x-state.x;
    const dx = aim[0] - sh[0];
    const dy = aim[1] - sh[1];
    const d = Math.hypot(dx, dy) || 1;
    const ext = Math.min(d, state.body.armReach * k);
    return [sh[0] + (dx / d) * ext, sh[1] + (dy / d) * ext];
  };
  /** The same reach point computed from the OFF hand's shoulder (R7). */
  const handLeftTargetAt = (state: ActorState, aim: [number, number], pitch: number, crouch: number, x=state.x): [number, number] => {
    const k = state.scale;
    const sh = geometryShoulderL(state,pitch,crouch);
    sh[0] += x-state.x;
    const dx = aim[0] - sh[0];
    const dy = aim[1] - sh[1];
    const d = Math.hypot(dx, dy) || 1;
    const ext = Math.min(d, state.body.armReach * k);
    return [sh[0] + (dx / d) * ext, sh[1] + (dy / d) * ext];
  };
  /** The relaxed carry pose: hand down-forward of the shoulder at 60% reach. */
  const carryHandAt = (state: ActorState): [number, number] => {
    const k = state.scale;
    const sh = geometryShoulder(state);
    const d = Math.hypot(0.35, 0.94);
    return [sh[0] + (0.35 / d) * state.body.armReach * k * 0.6 * geometryFacing(state), sh[1] + (0.94 / d) * state.body.armReach * k * 0.6];
  };
  /** The OFF hand's carry pose (R7): lower and just behind the shoulder, so a
   *  carried racket hangs at his side instead of standing where the striking
   *  palm carries the shuttle. */
  const carryHandLeftAt = (state: ActorState): [number, number] => {
    const k = state.scale;
    const sh = geometryShoulderL(state);
    return [sh[0] - 0.16 * state.body.armReach * k * geometryFacing(state), sh[1] + 0.94 * state.body.armReach * k];
  };
  /** World rest hand of the OFF arm (the left hand's neutral position). */
  const restHandLeftAt = (state: ActorState): [number, number] => {
    const k = state.scale;
    if (state.skeleton) {
      const sk = state.skeleton;
      const space = sk.space ?? {width: 400, height: 720};
      const design = sk.joints.hand_l ?? sk.joints.hand_r ?? [space.width / 2, space.height * 0.6];
      const facing = geometryFacing(state);
      return [state.x + (design[0] - space.width / 2) * k * facing, state.groundY - (space.height - design[1]) * k];
    }
    return carryHandLeftAt(state);
  };
  const supportPoint = (prop:PropState) => prop.solid ? solidSupport(prop.solid,prop.rotation) : {x:0,y:0};
  /**
   * How far the DRAWN body (torso+head boxes, rotated about the waist by the
   * pose's waist pitch) reaches from the actor's root toward world `dir`.
   * Separation must use what the artwork draws: an upright half-width leaves a
   * bowed torso and head overlapping the other actor. Arms are excluded — a
   * handover is a hand meeting a hand across the gap on purpose.
   */
  const drawnBodyReach = (state: ActorState, dir: 1 | -1, head?: {headTilt: number; headY: number}): number => {
    const sk = state.skeleton;
    if (!sk) return state.body.halfWidth * state.scale;
    const pose = state.skeletonPose;
    const pitch = (pose?.waistPitch ?? state.waist + state.lean) * Math.PI / 180;
    const c = Math.cos(pitch), s = Math.sin(pitch);
    const waist = sk.joints.waist!;
    const center = sk.space.width / 2;
    let reach = 0;
    for (const key of ['torso', 'head'] as const) {
      const box = (sk.parts[key] as {box?: [[number, number], [number, number]]} | undefined)?.box;
      if (!box) continue;
      const [a, b] = box;
      for (const p of [[a[0], a[1]], [b[0], a[1]], [b[0], b[1]], [a[0], b[1]]] as [number, number][]) {
        let [x,y] = p;
        if (key === "head" && head) {
          const neck = sk.joints.neck ?? waist;
          const angle = head.headTilt * Math.PI / 180;
          x = neck[0] + (p[0]-neck[0])*Math.cos(angle) - (p[1]-neck[1])*Math.sin(angle);
          y = neck[1] + (p[0]-neck[0])*Math.sin(angle) + (p[1]-neck[1])*Math.cos(angle) + head.headY;
        }
        const dx = waist[0] + (x - waist[0]) * c - (y - waist[1]) * s * (head ? pose?.torsoScaleY ?? 1 : 1);
        reach = Math.max(reach, (dx - center) * state.facing * dir * state.scale);
      }
    }
    return Math.max(reach, 0);
  };
  /** True while `a` and `b` are the two sides of a hand-held transfer: one
   *  offers the prop, and the other is walking in to receive it or already
   *  holds what was offered. Scoped to the offer on purpose: a clearance that
   *  also held the plain approach apart stops the receiver short of the prop,
   *  and the M2 handover then never binds at all (`native transfer cue` and the
   *  canonical two-call sweep reach no contact) because those scenes have under
   *  the clearance in reach slack. The offer phase is where the giver extends
   *  the prop across the gap, so it is where the gap may be held. */
  const inHandover = (a: ActorState, b: ActorState): boolean =>
    (a.offer?.recipient === b.id && (b.grabTarget === a.offer.prop || b.holding === a.offer.prop))
    || (b.offer?.recipient === a.id && (a.grabTarget === b.offer.prop || a.holding === b.offer.prop));
  /** Root-to-root distance two actors' drawn bodies need before they touch. */
  const drawnGap = (a: ActorState, b: ActorState): number =>
    drawnBodyReach(a, Math.sign(b.x - a.x) >= 0 ? 1 : -1)
    + drawnBodyReach(b, Math.sign(a.x - b.x) >= 0 ? 1 : -1) + BODY_GAP;
  /** The distance this pair must keep: their drawn bodies plus, at a hand-held
   *  transfer, the declared visible clearance. */
  const separationGap = (a: ActorState, b: ActorState): number =>
    drawnGap(a, b) + (inHandover(a, b) ? TRANSFER_CLEARANCE : 0);
  /** Least-touch grab posture: least |waist pitch| first, then least crouch, so
   *  a floor object is reached by squatting instead of folding the torso to the
   *  point where the drawn figure reads as a ragdoll. Authored acting stays
   *  inside `skeleton.waist.pitchMax`; a reach posture may pitch as far as the
   *  engine limit because the object's height, not the acting choice, decides. */
  const minimalTouchPosture = (state: ActorState, touches: (pitch: number, crouch: number) => boolean): {pitch: number; crouch: number} => {
    for (let p = 0; p <= SPINE_MAX; p += 1) {
      for (let c = 0; c <= 1.0001; c += 0.25) {
        if (touches(p, c)) return {pitch: p, crouch: c};
        if (touches(-p, c)) return {pitch: -p, crouch: c};
      }
    }
    return {pitch: state.facing * SPINE_MAX, crouch: 1};
  };
  /** M5 joint shaping (docs/8_MOTOR.md): a shaped hold breathes —
   *  the hand (and the carried prop with it) drifts a few px against the
   *  shoulder, so the elbow and forearm keep moving instead of locking.
   *  0 is the still pre-M5 hold; the ramp keeps the start continuous. */
  const holdBreath = (state: ActorState, dt: number): [number, number] => {
    if (!(state.holdShape > 0) || state.fallen) return [0, 0];
    state.holdT += dt;
    const ramp = smoothstep01(state.holdT / 0.28);
    const w = (2 * Math.PI / 1.3) * state.holdT;
    return [state.facing * Math.sin(w) * 7 * ramp * state.holdShape * state.scale,
      (Math.cos(w) - 1) * 4 * ramp * state.holdShape * state.scale];
  };
  /** The ground line a prop falls back to when nothing declares a surface
   *  under it: the scene's stage line, else the first actor's. */
  const groundLineY = (): number => scene.groundY ?? scene.actors[0]?.groundY ?? 720;
  /** A projectile's ground is the set's declared floor, never the actor
   *  y-clamp. Staging clamps a body into the subject safe area, which is a
   *  composition convention 41 px ABOVE the hall's painted floor; a projectile
   *  that rests on that clamp bounces and settles in mid-air with nothing drawn
   *  under it (the defect S-A1's reviews found). The floor is read from the set
   *  geometrically — the lowest surface it declares is its floor — so no set
   *  has to know a name. A set that declares no surface falls back to the stage
   *  line. */
  const floorY = (): number => {
    const surfaces = scene.supports ?? [];
    return surfaces.length ? surfaces.reduce((lowest, surface) => Math.max(lowest, surface.y), -Infinity) : groundLineY();
  };
  const supportYAt = (x: number, currentY: number, fallbackY: number): number => {
    let best = fallbackY;
    for (const surface of scene.supports ?? []) {
      if (x >= surface.x0 && x <= surface.x1 && surface.y >= currentY - 2 && surface.y < best) best = surface.y;
    }
    return best;
  };

  const presentationSampling = scene.actors.some(actor => actor.skeletonViews !== undefined);

  /** The world-x direction the intent moves the actor toward (0 = the beat has
   *  no direction of its own, e.g. a bow). */
  const intentDirection = (state: ActorState, intent: MotorIntent): 1 | 0 | -1 => {
    if (intent.target === undefined) return 0;
    const tx = actors.get(intent.target)?.x ?? props.get(intent.target)?.x ?? scene.resolveX(intent.target);
    return tx === undefined ? 0 : (Math.sign(tx - state.x) || 0) as 1 | 0 | -1;
  };
  /**
   * M5 anticipation (docs/8_MOTOR.md): a shaped beat holds for its
   * pre-roll while the torso shifts weight opposite the intended motion, then
   * starts. The intent is re-queued with its preparation spent, so every
   * existing beat path runs unmodified and 0 stays the pre-M5 timing.
   */
  const startAnticipation = (state: ActorState, intent: MotorIntent, now: number, queue: MotorIntent[]): boolean => {
    const sec = Math.min(ANTICIPATION_MAX_SEC, Math.max(0, Number(intent.anticipation ?? 0)));
    // A fall has no balance to prepare, and a planned offer is bilateral
    // (its cue timing is agreed with the receiver), so neither is delayed.
    if (!(sec > 0) || intent.intent === "fall" || intent.offerTo || state.fallen || state.fall) return false;
    const {peak, clamped} = anticipationLean(sec, WAIST_RATE);
    if (!(peak > 0)) return false;
    const motion = intentDirection(state, intent);
    if (motion !== 0) state.facing = motion;
    // The baked lean is drawn in the facing frame: -peak is backward unless the
    // actor travels against its drawn facing (an explicit native orientation).
    const sign = (motion === 0 ? -1 : -(motion * geometryFacing(state))) as 1 | -1;
    state.prep = {t: 0, dur: sec, peak, sign};
    queue.push({...intent, at: now + sec, anticipation: 0});
    queue.sort((a, b) => a.at - b.at);
    if (clamped) {
      diagnostics.push(`anticipation clamped: ${state.id} ${intent.intent} at ${now.toFixed(3)}s; a ${sec}s pre-roll reaches ${peak.toFixed(1)}deg of the ${ANTICIPATION_LEAN}deg lean at the ${WAIST_RATE}deg/s waist rate`);
    }
    return true;
  };
  interface LiveState extends WholeBodyState {
    controllers:{actors:Map<string,ActorState>;props:Map<string,PropState>;queues:Map<string,MotorIntent[]>;
      diagnostics:string[];failedActions:string[];exhaustedActors:Set<string>};
  }
  const capture=(time:number, heads?: Map<string,{headTilt:number;headY:number}>):LiveState=>{
    const nativeActors:WholeBodyState['actors']={};
    for(const state of actors.values()){
      if(!state.skeletonViews||!state.skeleton)continue;
      if(!state.feet)advanceSupport(state,state.x,DT);
      const sk=state.skeleton,input=scene.actors.find(a=>a.id===state.id)!;
      const actor:PoseActor={id:state.id,x:state.x,y:state.groundY,scale:state.scale,flip:state.facing===-1,
        orientation:state.orientation,skeleton:sk,artwork:true,motor:true,lean:state.lean,
        walk:state.walkPhase,waist:state.waist,crouch:state.crouch,contact:state.reach?.contact,
        ...(state.reach?{reach:[state.reach.tx,state.reach.ty] as [number,number],
          ...(state.reach.chin?{chin:true}:{}),
          ...(state.retract?{reachInfluence:state.retractInfluence}:{})}:{}),
        ...(state.off.reach?{reachLeft:[state.off.reach.tx,state.off.reach.ty] as [number,number],
          contactLeft:state.off.reach.contact}:{}),
        worldFootTargets:{l:state.feet!.l.target,r:state.feet!.r.target},
        expression:{gaze:[0,0],lipsPart:0,smile:0},
        tracks:(input.poseTracks??[]).map(track=>({...track,events:track.events.map(event=>{
          const frame=time*FPS,start=Number(event.frame??0),end=Number(event.endFrame??start+1);
          return {...event,progress:Math.max(0,Math.min(1,(frame-start)/(end-start))),active:frame>=start&&frame<end};
        })})),
      };
      const priorLeft = state.skeletonPose?.armL;
      const priorRight = state.skeletonPose?.armR;
      const figure=solveActorFigure(actor);heads?.set(state.id,figure.pose);state.skeletonPose=figure.skeletonPose;state.reachShoulder=geometryShoulder(state);
      // Coincident side arms can follow one trajectory from the same pose.
      // Otherwise advance only by elapsed hang time. Baseline capture and
      // proposal retries must not advance the free arm twice.
      if (state.hang && figure.skeletonPose.armR) {
        const goal=figure.skeletonPose.armR;
        const from=priorLeft??state.skeletonPose.armL??goal;
        const together = priorLeft && priorRight && priorLeft.upper === priorRight.upper && priorLeft.lower === priorRight.lower &&
          ["shoulder","elbow","hand"].every(j => sk.joints[j+"_l"]!.every((v,i) => v === sk.joints[j+"_r"]![i]));
        const step = HANG_ARM_RATE * Math.max(0, state.hang.t - (state.hang.armTime ?? 0));
        state.hang.armTime = state.hang.t;
        state.skeletonPose={...state.skeletonPose,armL:together ? {...goal} : {...goal,
          upper:approach(from.upper,goal.upper,step),
          lower:approach(from.lower,goal.lower,step)}} as SkeletonPose;
      }
      nativeActors[state.id]={skeleton:sk,x:state.x,y:state.groundY,scale:state.scale,
        flipped:figure.flipped,pose:state.skeletonPose!,footTargets:actor.worldFootTargets!,
        support:{l:state.feet!.l.swing?null:state.feet!.l.target,r:state.feet!.r.swing?null:state.feet!.r.target},
        ...(state.hang?.engaged?{grip:[state.hang.pivot[0],state.hang.pivot[1]] as [number,number],support:{l:null,r:null}}:{}),
        soleOffset:{l:(sk.space.height-sk.joints.foot_l![1])*state.scale,r:(sk.space.height-sk.joints.foot_r![1])*state.scale},
        ...(state.viewShift?{viewShift:state.viewShift}:{}),
        ...(state.viewShiftCum?{viewShiftCum:state.viewShiftCum}:{}),
        ...(state.reach&&!state.retract?{palmTarget:[state.reach.tx,state.reach.ty] as [number,number]}:{}),
        ...(state.off.reach?{palmTargetL:[state.off.reach.tx,state.off.reach.ty] as [number,number]}:{}),
      };
    }
    return {actors:nativeActors,props:Object.fromEntries([...props].map(([id,p])=>{
      const owner=[...actors.values()].find(a=>a.holding===id&&a.skeletonViews);
      const offOwner=[...actors.values()].find(a=>a.off.holding===id&&a.skeletonViews);
      const offset=owner?.grip?rotateVector([-owner.grip.ox,-owner.grip.oy],-owner.propAngleAtBind):undefined;
      const offOffset=offOwner?.off.grip?rotateVector([-offOwner.off.grip.ox,-offOwner.off.grip.oy],-offOwner.off.angleAtBind):undefined;
      return [id,{x:p.x,y:p.y,rotation:p.rotation,...(p.projectile?{projectile:true}:{}),
        ...(owner?{owner:owner.id,hand:"r" as const,socket:p.grip?.at??offset,radius:p.grip?.radius??1.6}:{}),
        ...(!owner&&offOwner?{owner:offOwner.id,hand:"l" as const,socket:p.grip?.at??offOffset,radius:p.grip?.radius??1.6}:{})}];
    })),controllers:{actors,props,queues,diagnostics,failedActions,exhaustedActors}};
  };
  let lastPresentation:LiveState|undefined,lastPresentationTime:number|undefined;
  const totalSubsteps = frameCount * SUBSTEPS;
  for (let step = 0; step < totalSubsteps; step++) {
    const now = step * DT;
    // Frame index of this substep; orientation declarations are quantized to it
    // with the same Math.round the camera uses, so a cut and the drawing swap it
    // hides land on one frame.
    const nowFrame = Math.floor(step / SUBSTEPS);
    const previousProps=new Map([...props].map(([id,p])=>[id,[p.x,p.y] as [number,number]]));

    const advanceSubstep=(delta:number)=>{
    // A view-change marker lives for exactly one substep. Clearing it here, at
    // the top, means the substep that swaps the drawing is the only one the
    // proposal treats as a re-registration.
    for(const state of actors.values()) if(state.viewShift) delete state.viewShift;
    // Asset projections are body state, just like their renderer orientation.
    // Updating the collider/reach model before control keeps palms and physics
    // on the same native drawing without changing legacy figure trajectories.
    for (const input of scene.actors) {
      if (!input.skeletonViews) continue;
      const state=actors.get(input.id)!;
      // A view declaration is usually authored on the same line as a `camera.cut`,
      // and the camera quantizes that line's start with Math.round(start*fps)
      // (studio/performance/evaluate.ts, cameraKeysFromTracks). Comparing raw
      // seconds here instead (at<=now, i.e. ceil at frame starts) made every cut
      // whose start has a fractional frame in (0,0.5] keep the OLD body for the
      // first frame of the NEW shot: the cut landed on frame N, the drawing
      // swapped on N+1. Measured on the signed comedy-checkin film: starts
      // 80.250 and 206.141 each leaked one frame, 179.644 (fraction >=0.5) did
      // not. Quantizing with the camera's rounding makes "hide the turn behind
      // the cut" actually hidden, and is a no-op for whole-frame starts -- no
      // accepted episode declares an orientation inside a scene (all are at: 0).
      const orientation=[...(input.orientations??[])].sort((a,b)=>a.at-b.at).filter((o)=>Math.round(o.at*FPS)<=nowFrame).at(-1)?.orientation??'front';
      if (orientation===state.orientation) continue;
      const previousSkeleton=state.skeleton,previousOrientation=state.orientation;
      state.orientation=orientation;
      state.skeleton=input.skeletonViews[figureViewForOrientation(orientation)];
      state.body=bodyOf(state.skeleton,true);
      // A view change swaps the whole drawing, so a stance foot's world anchor
      // belongs to the NEW drawing's rest geometry. Carrying the old anchor over
      // is what refused every view change that reaches the side view: the foot
      // stayed at the front view's sole height while `soleOffset` had already
      // switched drawing, and `sole-height` read the difference (1.056 px) as a
      // slide. Re-registering the anchor here is a change of drawing, not a
      // step, so the offset is recorded for the proposal to tell them apart.
      if(state.feet&&previousSkeleton){
        const k=state.scale;
        const restAt=(sk:Skeleton,d:number,side:'l'|'r'):[number,number]=>{
          const f=sk.joints[`foot_${side}`]!;
          return [state.x+d*(f[0]-sk.space.width/2)*k,state.groundY+(f[1]-sk.space.height)*k];
        };
        const dirBefore=facingOfOrientation(previousOrientation,state.facing);
        const dirAfter=geometryFacing(state);
        const shift={l:[0,0] as [number,number],r:[0,0] as [number,number]};
        for(const side of ['l','r'] as const){
          const before=restAt(previousSkeleton,dirBefore,side);
          const after=restAt(state.skeleton,dirAfter,side);
          shift[side]=[after[0]-before[0],after[1]-before[1]];
          const foot=state.feet[side];
          for(const pt of ['target','from','landing'] as const)
            foot[pt]=[foot[pt][0]+shift[side][0],foot[pt][1]+shift[side][1]] as [number,number];
        }
        state.viewShift=shift;
        const cum=state.viewShiftCum??{l:[0,0] as [number,number],r:[0,0] as [number,number]};
        state.viewShiftCum={l:[cum.l[0]+shift.l[0],cum.l[1]+shift.l[1]],
          r:[cum.r[0]+shift.r[0],cum.r[1]+shift.r[1]]};
      }
    }
    // Start intents whose time has come.
    for (const [id, queue] of queues) {
      const state = actors.get(id)!;
      while (queue.length && queue[0]!.at <= now) {
        const intent = queue.shift()!;
        // A receiver pursuing the holder can displace the serve before
        // launch. Wait only for a scheduled or active strike by that holder.
        if (intent.intent === "push" && intent.target && state.skeletonViews &&
            props.get(intent.target)?.projectile?.struck === "instant") {
          const holder = [...actors.values()].find(other => other !== state && other.holding === intent.target);
          if (holder && (holder.handDrive?.target === intent.target ||
              queues.get(holder.id)?.some(next => next.intent === "push" &&
                next.target === intent.target && next.at <= now + INTERCEPT_LOOKAHEAD_SEC))) {
            queue.push({...intent, at: now + delta});
            queue.sort((a, b) => a.at - b.at);
            continue;
          }
        }
        // M5 anticipation: the beat waits out its pre-roll and is re-queued.
        if (startAnticipation(state, intent, now, queue)) continue;
        if (intent.intent === "move") {
          const partner = intent.halfway && intent.target ? actors.get(intent.target) : undefined;
          if (intent.halfway && (!partner || partner === state || intent.grab)) {
            throw new Error("Halfway movement requires a different actor and no grab");
          }
          const tx = partner ? (state.x + partner.x) / 2
            : intent.target !== undefined ? scene.resolveX(intent.target) : undefined;
          if (tx !== undefined) {
            // M5 putdown visibility (docs/8_MOTOR.md): a holder
            // sent to a mark behind its facing steps back instead of turning.
            // The facing is what mirrors a held prop, so a carrying turn would
            // teleport it; the backward step keeps the prop continuous.
            const travel = Math.sign(tx - state.x) || 0;
            state.walkBackward = !intent.grab && (state.holding !== null || intent.backward === true) && travel !== 0 && travel !== state.facing;
            // A carrying step-back from a mid-stride pose settles its feet
            // under the body first; the walk then translates without an
            // overstretched stance leg (the earlier move's landing belonged to
            // the outgoing direction).
            state.walkEase = state.walkBackward && state.walkPhase > 0 ? WALK_EASE_SEC : 0;
            // Props are valid approach marks, but a walk does not imply a pickup.
            const isProp = !actors.has(intent.target!) && scene.props.some((prop) => prop.id === intent.target);
            const dir = Math.sign(tx - state.x) || state.facing;
            if (isProp || intent.grab) {
              // Grab approach: halt where the SHOULDER lands beside the
              // object (the shoulder rides 260 design px toward facing), so
              // the hand reaches down onto it instead of past it.
              const shoulderFromCenter = Math.abs(state.body.waist[0] + state.body.shoulderFromWaist[0]);
              // Explicit native views need the signed shoulder, not a legacy
              // facing-based distance that can strand short arms behind a prop.
              state.moveTarget = state.skeletonViews
                ? tx - geometryFacing(state) * state.body.shoulderFromWaist[0] * state.scale
                : tx - dir * shoulderFromCenter * state.scale * 0.92;
              if (state.skeletonViews && isProp) {
                const prop = props.get(intent.target!)!;
                // A grab reaches the drawn body (contact), or the socket if it
                // has one; never the staging anchor.
                const aim = prop.grip ? propAim(prop,true) : propBodyAim(prop), box = propBoxWorld(prop);
                if (prop.grip) state.moveTarget=aim[0]-geometryFacing(state)*state.body.shoulderFromWaist[0]*state.scale;
                const candidate = state.moveTarget;
                let reachable = false;
                for (let c = 0; c <= 1.0001 && !reachable; c += 0.25) {
                  for (let p = -SPINE_MAX; p <= SPINE_MAX && !reachable; p += 5) {
                    const hand = handTargetAt(state, aim, p, c, candidate);
                    reachable = prop.grip ? Math.hypot(hand[0]-aim[0],hand[1]-aim[1])<=prop.grip.radius : circleOverlapsBox({center:hand,radius:state.body.handRadius*state.scale},box);
                  }
                }
                if (!reachable) {
                  const bent = geometryShoulder(state, SPINE_MAX, 1);
                  state.moveTarget = aim[0] - (bent[0]-state.x);
                }
              }
              // Pickup and handover explicitly name what to grab. Targeting a
              // prop only chooses the approach; it does not arm a hand.
              const grabId = intent.grab ?? null;
              state.grabTarget = intent.hand === "hand_l" ? null : grabId;
              if (intent.hand === "hand_l") state.off.grabTarget = grabId;
              state.grabContactAt = intent.contactAt;
              state.grabAccent = Math.min(1, Math.max(0, Number(intent.accent ?? 0)));
              state.grabSettle = Math.min(1, Math.max(0, Number(intent.settle ?? 0)));
              // A moving actor target is pursued LIVE (the staged stop point
              // goes stale the moment the target walks). A self-target is not
              // pursued — resolveX already returned the actor's staged mark,
              // and live self-pursuit would overwrite it with the actor's own
              // position, turning "return to your mark" into a no-op.
              state.pursue = !isProp && actors.has(intent.target!) && intent.target !== state.id ? intent.target! : null;
            } else {
              state.moveTarget = tx;
              state.grabTarget = null;
              state.pursue = !partner && actors.has(intent.target!) && intent.target !== state.id ? intent.target! : null;
            }
          } else {
            state.moveTarget = state.x;
          }
        } else if (intent.intent === "push" && intent.racket) {
          const gear=props.get(intent.racket);
          if (state.off.holding!==intent.racket || !gear?.grip || !gear.aim || !gear.touchBox ||
              !intent.target || props.get(intent.target)?.projectile?.struck!=="instant")
            throw new Error("racket strike requires a left-held racket with grip, aim, body and an instant projectile");
          if(state.stroke && state.stroke.hit===undefined)
            rejectAction(`racket missed: ${state.id} started another stroke before hitting ${state.stroke.target} with ${state.stroke.racket} at ${now.toFixed(3)}s`);
          state.stroke={recover:intent.recover===true,racket:intent.racket,target:intent.target,serve:state.holding===intent.target,start:now,force:intent.force??1,sec:intent.forceSec??.16};
        } else if (intent.intent === "push") {
          const tx = intent.target !== undefined ? scene.resolveX(intent.target) : undefined;
          if (tx !== undefined && state.handDrive === null) {
            const target = actors.get(intent.target!);
            // The target's LIVE mark, not its staged mark: a target that has
            // already moved (or was walked by an earlier beat) would otherwise
            // leave the approach stop behind its own body and the walk would
            // press the adjacency clamp forever instead of arriving.
            const aimX = target?.x ?? props.get(intent.target!)?.x ?? tx;
            const dir = (Math.sign(aimX - state.x) || state.facing) as 1 | -1;
            state.facing = dir;
            const rest = restHandAt(state);
            // A prop the striker is HOLDING is already at the hand (the serve):
            // there is nothing to walk to, and the hand must start where the
            // hold block leaves it. Walking to a staged stop would drag the
            // carried prop after a mark it never leaves, and seeding the drive
            // from the REST hand snapped the prop 54 px to the palm's rest
            // point — a `prop-rate` the whole-body proposal rightly refuses, so
            // the beat froze and the strike never landed.
            const held = state.holding === intent.target ? carryHandAt(state) : undefined;
            // Walk into arm's range first: stop where the extended hand can
            // touch the target's near edge (real locomotion, no teleport).
            const stopGap = target
              ? (state.body.halfWidth + target.body.halfWidth) * state.scale + state.body.armReach * state.scale
              : 140 * state.scale;
            // Native flight reception prepares the hand now, rather than waiting
            // for a walk to finish at a mark the projectile has already left.
            // Legacy figures retain their historical push/return geometry.
            const airborne = !!(state.skeletonViews && props.get(intent.target!)?.falling && props.get(intent.target!)?.projectile);
            state.moveTarget = held || airborne ? null : aimX - dir * stopGap;
            state.handDrive = {
              target: intent.target!, force: clamp(intent.force ?? 0.7, 0.1, 2),
              recover: intent.recover === true && !!held && props.get(intent.target!)?.projectile?.struck === "instant",
              t: 0, sec: intent.forceSec ?? 0.25, speed: 0, hand: held ?? [rest[0], rest[1]], contact: false,
              phase: held || airborne ? "drive" : "approach", contactT: null,
            };
          }
        } else if (intent.intent === "grab") {
          const targetId = intent.target!;
          if (intent.hand === "hand_l") {
            // Off hand (R7): the same grab, armed on the left controller.
            if (state.off.holding !== targetId && state.off.grab?.propId !== targetId) {
              const prop = props.get(targetId);
              const accent = Math.min(1, Math.max(0, Number(intent.accent ?? 0)));
              if (prop && state.moveTarget === null) {
                if (!refuseOccupiedPickup(state, "l", targetId, now, diagnostics)) state.off.grab = {propId: targetId, t: 0, notBefore: intent.contactAt, accent};
              }
              else if (prop) { state.off.grabTarget = targetId; state.off.grabAccent = accent; }
            }
            continue;
          }
          if (intent.offerTo) {
            state.offer={recipient:intent.offerTo,prop:targetId,until:(intent.contactAt??now)+intent.duration};
            if(state.skeletonViews&&state.reach&&state.holding){
              const sh=geometryShoulder(state);
              state.holdRel={from:[state.reach.tx-sh[0],state.reach.ty-sh[1]],t:0,dur:.65};
            }
            continue; // An offer never acquires or steals a prop.
          }
          if (state.holding !== targetId && state.grab?.propId !== targetId) {
            const prop = props.get(targetId);
            const accent = Math.min(1, Math.max(0, Number(intent.accent ?? 0)));
            if (prop && state.moveTarget === null) {
              if (!refuseOccupiedPickup(state, "r", targetId, now, diagnostics)) state.grab = {propId: targetId, t: 0, notBefore:intent.contactAt, accent};
            }
            else if (prop) { state.grabTarget = targetId; state.grabAccent = accent; } // grab on arrival
          }
        } else if (intent.intent === "release") {
          const targetId = intent.target!;
          if (intent.hand === "hand_l") {
            if (state.off.holding === targetId) propOpenHandOff(state, props, intent.releaseMode === 'free');
            continue;
          }
          if (state.holding === targetId) {
            const prop = props.get(targetId)!;
            // Placing onto a support: if the prop's base sits BELOW a declared
            // surface at this x, the holder LIFTS it until the base clears the
            // surface, then opens the hand (a real placement, not a drop
            // through the shelf). Otherwise: open the hand and let it fall.
            const surface = (scene.supports ?? [])
              .filter((s) => prop.x + supportPoint(prop).x >= s.x0 && prop.x + supportPoint(prop).x <= s.x1 && s.y < scene.groundY!)
              .reduce((best, s) => Math.min(best, s.y), scene.groundY ?? 720);
            // A `place` release is an authored putdown even when the prop
            // already clears the top: the handle socket carries the prop high
            // enough that the height heuristic reads "nothing to lift", and
            // opening the hand there drops the prop on the holder (the M5
            // episode rested 9.9 px from the body instead of travelling out).
            if (intent.releaseMode === "place"
                || (intent.releaseMode !== "free" && surface < prop.y + supportPoint(prop).y - 4)) {
              state.place = surface;
              state.placeOut = Math.min(1, Math.max(0, Number(intent.settle ?? 0)));
            } else {
              state.placeOut = 0;
              propOpenHand(state, props, intent.releaseMode === 'free');
            }
          }
        } else if (intent.intent === "bow" || intent.intent === "nod" || intent.intent === "shiver") {
          // Torso-pitch gesture: the envelope is the whole motion — planted
          // support (I1), no contact (I2), no translation. A new gesture
          // supersedes an in-flight reach, which retracts through the shared path.
          state.handGesture = null;
          if (state.reach && !state.holding) state.retract = true;
          state.gesture = {kind: intent.intent, t: 0, dur: Math.max(0.2, intent.duration)};
        } else if (intent.intent === "point" || intent.intent === "wave" || intent.intent === "raise" || intent.intent === "think") {
          // Reach gesture: face the aim first (a hand cannot honestly point
          // where the body refuses to look); the hand then travels there at
          // real hand speed — no snap, no remote effect.
          state.gesture = null;
          if (intent.intent !== "think") {
            const tx = intent.target !== undefined ? scene.resolveX(intent.target) : undefined;
            if (tx !== undefined) state.facing = (Math.sign(tx - state.x) || state.facing) as 1 | -1;
          }
          state.handGesture = {kind: intent.intent, target: intent.target ?? "", t: 0, dur: Math.max(0.3, intent.duration),
            chin: intent.intent === "think" && intent.chin === true && !!state.skeletonViews && state.orientation === "front",
            sweep: intent.intent === "raise" && intent.sweep === true,
            from: state.reach ? [state.reach.tx, state.reach.ty] : restHandAt(state),
            accent: Math.min(1, Math.max(0, Number(intent.accent ?? 0))),
            settle: Math.min(1, Math.max(0, Number(intent.settle ?? 0))),
            keyAt: null};
          // A new reach owns the arm: an unfinished retract would otherwise
          // hold its withdrawal influence at 0 and the gesture would never be
          // drawn (the palm stays off its own reach point).
          state.retract = false;
          state.retractInfluence = 1;
        } else if (intent.intent === "swing") {
          startSwing(state, intent, scene.supports ?? [], rejectAction);
        } else if (intent.intent === "fall") {
          // Fall-classified event (slice 4): balance cuts directly; the
          // authored duration scales the collapse span (face the target first,
          // same as the reach gestures — a body falls where it faces).
          const tx = intent.target !== undefined ? scene.resolveX(intent.target) : undefined;
          if (tx !== undefined) state.facing = (Math.sign(tx - state.x) || state.facing) as 1 | -1;
          startFall(state, state.facing, clamp(Number(intent.duration) || FALL_DUR, 0.35, 1.5));
        }
      }
    }

    // Push hand drive (I2/I3): the force accelerates the HAND toward the
    // target. The arm follows; while the arm is not taut the body stays; once
    // taut, the hand's further motion drags the shoulder — the pusher's whole
    // body accelerates in the push direction. Force transfers to the target
    // only while the hand circle physically overlaps the target's box.
    for (const state of actors.values()) {
      const drive = state.handDrive;
      if (!drive || drive.phase === "approach") continue; // the walk drives the body; the hand waits at rest
      drive.t += delta;
      const targetActor = actors.get(drive.target);
      const targetProp = props.get(drive.target);
      const targetX = targetActor?.x ?? targetProp?.x;
      if (targetX === undefined) { state.handDrive = null; continue; }
      // After a served projectile leaves the hand, continued pursuit can
      // drag the server into the return. Let the shared withdrawal take over.
      if (drive.recover && drive.contactT !== null && drive.t - drive.contactT > drive.sec &&
          targetProp && targetProp.vx * state.facing < 0) drive.returnT ??= drive.t;
      if (drive.returnT !== undefined && drive.t - drive.returnT >= 1 / FPS) {
        const sh = geometryShoulder(state);
        const span = state.body.armReach * state.scale;
        const guard: [number,number] = [sh[0] - state.facing * .2 * span, sh[1] + .45 * span];
        drive.hand = travelHand(drive.hand, guard, 0, 480, delta);
        state.reach = {tx: drive.hand[0], ty: drive.hand[1], target: drive.target, contact: false};
        if (drive.t - drive.returnT > .35 || Math.hypot(drive.hand[0]-guard[0],drive.hand[1]-guard[1]) < 1) {
          state.handDrive = null;
          state.retract = true;
        }
        continue;
      }
      if (drive.t > (drive.contactT ?? 0) + drive.sec + (drive.contactT === null ? 1.2 : 0.45)) {
        // Force window over: the arm relaxes back to rest and the brace lean
        // releases, both at honest rates (not an unbounded ease).
        const rest = restHandAt(state);
        const blend = clamp((drive.t - drive.sec - 0.45) / 0.3, 0, 1);
        state.lean = approach(state.lean, 0, WAIST_RATE * delta);
        drive.hand = travelHand(drive.hand, rest, 0, 480 * (1 - blend), delta);
        if (blend >= 1) {
          // A strike that never touched is a silent no-op without this: the
          // author staged the prop where no hand can reach it, and the cue
          // they expect never comes. Say it where check/make will show it.
          if (drive.contactT === null && targetProp?.projectile) {
            diagnostics.push(`strike missed: ${state.id} never touched ${drive.target}; a struck contact needs the prop inside the ${Math.round(state.body.armReach * state.scale)} px arm envelope — stage it held or in flight, not on the floor`);
          }
          // Hand off to the shared retract: clearing the reach outright would
          // snap the extended arm to the authored rest pose in one substep
          // (57° forearm swing — the whole-body proposal correctly rejects it;
          // repaired pre-existing defect).
          state.handDrive = null;
          state.retract = state.reach !== null;
          continue;
        }
        state.reach = {tx: drive.hand[0], ty: drive.hand[1], target: drive.target, contact: false};
        continue;
      }
      const dir = (Math.sign(targetX - state.x) || state.facing) as 1 | -1;
      state.facing = dir;
      // Contact geometry: the target's declared torso box / prop body box.
      const targetBody = targetActor?.body;
      const targetBox = targetActor && targetBody
        ? {
            a: [targetActor.x - targetBody.halfWidth * targetActor.scale, targetActor.groundY - (targetBody.groundToWaist - targetBody.crouchDrop * targetActor.crouch + (targetBody.waist[1] - targetBody.torsoTop)) * targetActor.scale] as [number, number],
            b: [targetActor.x + targetBody.halfWidth * targetActor.scale, targetActor.groundY - (targetBody.groundToWaist - targetBody.crouchDrop * targetActor.crouch) * targetActor.scale] as [number, number],
          }
        : targetProp
          ? propBoxWorld(targetProp, targetProp.falling && drive.contactT === null
              ? targetProp.strikeBox : targetProp.touchBox)
          : undefined;
      const inContact = targetBox !== undefined && circleOverlapsBox({center: drive.hand, radius: state.body.handRadius * state.scale}, targetBox);
      drive.contact = inContact;
      // The force window opens at FIRST CONTACT (the reach + waist bend take
      // whatever time they take), then conducts for `sec` seconds. An instant
      // strike is decided on this one substep and never again in the window.
      const firstTouch = inContact && drive.contactT === null;
      if (inContact && drive.contactT === null) drive.contactT = drive.t;
      const forcing = drive.contactT !== null && drive.t - drive.contactT <= drive.sec;
      if (forcing && inContact) {
        // Force conducts through the touching surfaces only (I2).
        const impulse = drive.force * 680 * delta;
        if (targetActor) {
          targetActor.stagger += impulse;
          targetActor.facing = (-dir) as 1 | -1; // pushed body faces the pusher
        } else if (targetProp?.projectile) {
          // A declared projectile is struck, not shoved: the rule decides
          // whether the whole hit lands in one substep or conducts for the
          // window, and the declared mass scales both.
          if (targetProp.projectile.struck === "instant") {
            if (firstTouch) {
              strikeProjectile(targetProp, dir, drive.force, drive.sec, now + delta);
              // The serve: a strike on the prop the striker HOLDS leaves the
              // hand in the substep it lands. The Hold block below runs after
              // this drive, and while `holding` is set it writes the prop back
              // onto the palm and zeroes its velocity — the launch would be
              // undone in the same substep it was made.
              for (const holder of actors.values()) if (holder.holding === targetProp.id) clearHandHold(holder);
            }
          } else {
            targetProp.vx += dir * impulse * 6 * strikeMassRatio(targetProp.projectile);
            if (firstTouch) targetProp.strike = {at: now + delta, velocity: [targetProp.vx, targetProp.vy]};
          }
        } else if (targetProp) {
          targetProp.vx += dir * impulse * 6;
        }
        // I3 reaction: the pusher leans back against the exertion — easing at
        // the waist rate; a body cannot snap 28° in one substep (the snap
        // yanked the taut hand and froze the whole-body proposal).
        state.lean = approach(state.lean, -dir * REACTION_LEAN * drive.force, WAIST_RATE * delta);
      }
      // An airborne projectile is intercepted, not chased at its stale height.
      // Search the live ballistic path for an aim inside the bent arm envelope;
      // locomotion and the ordinary contact test remain the only authorities.
      let intercept: [number, number] | undefined;
      if (state.skeletonViews && targetProp?.projectile && targetProp.falling && drive.contactT === null) {
        const shoulder = geometryShoulder(state);
        const reach = state.body.armReach * state.scale * POINT_BONE_EXTENSION;
        for (let ahead = delta; ahead <= INTERCEPT_LOOKAHEAD_SEC; ahead += DT) {
          const aim: [number, number] = [targetProp.x + targetProp.vx * ahead,
            targetProp.y + targetProp.vy * ahead + 0.5 * GRAVITY * ahead * ahead];
          if (Math.hypot(aim[0] - shoulder[0], aim[1] - shoulder[1]) > reach) continue;
          if (Math.hypot(aim[0] - drive.hand[0], aim[1] - drive.hand[1]) > INTERCEPT_PLAN_SPEED * ahead) continue;
          intercept = aim;
          break;
        }
      }
      // Hand motion: accelerate toward the target; brace on contact. The
      // drive hand obeys the same 480 px/s honest-travel cap as every other
      // hand motion (grab/withdraw) — including the vertical aim chase, so
      // the combined diagonal step stays within the cap (a faster stylized
      // speed is not renderable palm motion and the whole-body proposal
      // correctly rejects it).
      if (!inContact || !forcing) {
        drive.speed = Math.min(drive.speed + HAND_ACC * drive.force * delta, Math.min(HAND_MAX * drive.force, 480));
        const targetAimY = targetActor && targetBody
          ? targetActor.groundY - (targetBody.groundToWaist - targetBody.crouchDrop * targetActor.crouch + (targetBody.waist[1] - targetBody.torsoTop) * 0.5) * targetActor.scale
          : targetProp
            ? propAim(targetProp)[1]
            : state.groundY - 300 * state.scale;
        const step = drive.speed * delta;
        const goalX = intercept ? drive.hand[0] + clamp(intercept[0] - drive.hand[0], -step, step) : drive.hand[0] + dir * step;
        const goalY = drive.hand[1] + clamp((intercept?.[1] ?? targetAimY) - drive.hand[1], -step, step);
        const span = Math.hypot(goalX - drive.hand[0], goalY - drive.hand[1]);
        const share = span > step ? step / span : 1;
        drive.hand = [drive.hand[0] + (goalX - drive.hand[0]) * share, drive.hand[1] + (goalY - drive.hand[1]) * share];
      } else {
        drive.speed = Math.max(0, drive.speed - HAND_ACC * drive.force * delta * 2);
        // Brace against the contact: the hand rests just inside the box edge.
        const aim = targetActor ? [targetX, drive.hand[1]] as [number, number] : propAim(targetProp!);
        const held = handTargetAt(state, aim, state.waist, state.crouch);
        drive.hand = travelHand(drive.hand, held, 0, 480, delta);
      }
      // Arm constraint: a taut arm drags the body (I3).
      const k = state.scale;
      const sh = geometryShoulder(state);
      const dx = drive.hand[0] - sh[0];
      const dy = drive.hand[1] - sh[1];
      const d = Math.hypot(dx, dy);
      const reach = state.body.armReach * k;
      if (d > reach) {
        const excess = d - reach;
        drive.hand[0] -= (dx / d) * excess;
        drive.hand[1] -= (dy / d) * excess;
        // The taut arm pulls the shoulder along the hand's motion — but the
        // body never steps through another body (same I1 clamp as the walk).
        let nextX = state.x + dir * excess;
        for (const other of actors.values()) {
          if (other.id === state.id) continue;
          // A body behind the taut arm bounds nothing: clamping to it would
          // pull the root BACKWARD through its own stance — an 885 px teleport
          // in one substep that the root-rate gate refuses, which then leaves
          // the stance feet behind and the whole-body proposal freezes the
          // bake (the same direction-of-travel guard the walk already keeps).
          if ((other.x - state.x) * dir <= 0) continue;
          const required = separationGap(state, other);
          if (dir > 0) nextX = Math.min(nextX, other.x - required);
          else nextX = Math.max(nextX, other.x + required);
        }
        state.x = nextX;
        state.walkPhase = (state.walkPhase + delta * nativeCadence(state)) % 1;
      }
      // Keep the reaction lean while the force window holds and the arm is
      // loaded (contact or fully taut — the pusher is bracing either way);
      // the lean eases in at the waist rate, never snaps.
      if (drive.contactT !== null && drive.t - drive.contactT <= drive.sec && (inContact || d >= reach * 0.98)) {
        state.lean = approach(state.lean, -dir * REACTION_LEAN * drive.force, WAIST_RATE * delta);
      }
      state.reach = {tx: drive.hand[0], ty: drive.hand[1], target: drive.target, contact: inContact && forcing};
    }

    const integrateRoot=(state:ActorState)=>{
      const giver=state.pursue?actors.get(state.pursue):undefined;
      // Chasing the grip while it is still rising can drive the receiver
      // into a full floor bend. Start walking halfway through the grip blend.
      const waitingForPickup = state.skeletonViews && state.grabTarget && giver && (
        giver.holding === state.grabTarget
          ? giver.holdRel && giver.holdRel.t < giver.holdRel.dur / 2
          : giver.grab?.propId === state.grabTarget || giver.grabTarget === state.grabTarget
      );
      // Pursuit: walk toward an active move target (planted-feet walk), but
      // never step into another body — halt at adjacency (I1).
      if (state.moveTarget !== null && !waitingForPickup) {
        // Native handover: halt once the live carried object lies in the
        // receiver's arm reach. Binding still occurs in the grab controller;
        // this only avoids walking into the giver after reach is available.
        if (state.skeletonViews && state.grabTarget) {
          const targetProp=props.get(state.grabTarget);
          if (targetProp) {
            const box=propBoxWorld(targetProp),sh=geometryShoulder(state);
            const aim=propAim(targetProp,true);
            const reachable=targetProp.grip ? Math.hypot(sh[0]-aim[0],sh[1]-aim[1])<=state.body.armReach*state.scale+targetProp.grip.radius : circleOverlapsBox({center:sh,radius:state.body.armReach*state.scale},box);
            // Reach alone would halt at drawn-touch (root distance = the two
            // torso reaches), which draws one mass; the transfer clearance is
            // the rest of the stop condition, and the arms cross it.
            const clear=giver?Math.abs(state.x-giver.x)>=separationGap(state,giver):true;
            if (reachable&&clear) {
              state.moveTarget=null;
              arriveMotorWalk(state, props, now, diagnostics);
            }
          }
        }
      }
      // Recheck after native arrival, but always run body separation below.
      if (state.moveTarget !== null && !waitingForPickup) {
        // Live pursuit: chase the target's current position (the staged stop
        // point goes stale the moment the target walks).
        if (state.pursue) {
          const live = actors.get(state.pursue);
          if (live) state.moveTarget = live.x;
          else state.pursue = null;
        }
        const distance = state.moveTarget - state.x;
        if (Math.abs(distance) <= WALK_SPEED * delta) {
          // Arrival: same body-edge clamp as the step — a move target inside
          // another body's exclusion zone stops at adjacency, never snaps in.
          let arrival = state.moveTarget;
          for (const other of actors.values()) {
            if (other.id === state.id) continue;
            // A body bounds the walk only in the direction of travel; a body
            // behind the walker must not clamp the arrival (it would reverse
            // the step — the backward correction the walk contract forbids).
            if ((other.x - state.x) * (arrival - state.x) <= 0) continue;
            const required = separationGap(state, other);
            if (arrival >= state.x) arrival = Math.min(arrival, other.x - required);
            else arrival = Math.max(arrival, other.x + required);
          }
          state.x = arrival;
          state.moveTarget = null;
          arriveMotorWalk(state, props, now, diagnostics);
        } else {
          const direction = Math.sign(distance) as 1 | -1;
          if (!state.walkBackward) state.facing = direction;
          if (state.walkEase > 0) {
            // The feet settle under the body at zero velocity; the walk then
            // starts from a coherent stance instead of the old swing.
            state.walkEase = Math.max(0, state.walkEase - delta);
            state.walkPhase = (state.walkPhase + delta * nativeCadence(state)) % 1;
          } else {
          // Clamp the step at every other body's edge — a walker never
          // overlaps and never gets a backward correction. A carrying
          // step-back travels at half speed, so each backward step lands
          // inside the stance leg's reach instead of overstretching it.
          const walkSpeed = state.walkBackward ? WALK_SPEED * 0.5 : WALK_SPEED;
          let stepX = state.x + direction * walkSpeed * delta;
          let clampedBy: ActorState | null = null;
          for (const other of actors.values()) {
            if (other.id === state.id) continue;
            // Direction-of-travel guard: see the arrival clamp above.
            if ((other.x - state.x) * direction <= 0) continue;
            const required = separationGap(state, other);
            const before = stepX;
            if (direction > 0) stepX = Math.min(stepX, other.x - required);
            else stepX = Math.max(stepX, other.x + required);
            if (stepX !== before) clampedBy = other;
          }
          state.x = stepX;
          state.walkPhase = (state.walkPhase + delta * nativeCadence(state)) % 1;
          // Pinned at another body's edge: if the target is beyond (or IS the
          // body we pressed into), this is as close as bodies allow — arrival.
          if (clampedBy && ((state.moveTarget - state.x) * direction <= 0 || clampedBy.id === state.pursue)) {
            state.moveTarget = null;
            state.pursue = null;
            arriveMotorWalk(state, props, now, diagnostics);
          }
          }
        }
      } else if (state.fall || (state.fallen && Math.abs(state.stagger) > 1)) {
        // Slice 4 collapse: balance is cut — no stepping, no recovery. The
        // hip sinks through the shared FK crouch, the waist hinges into the
        // fall direction, momentum skids the body until friction kills it,
        // and the feet drag along (support is gone once balance cuts).
        const f = state.fall!;
        f.t += delta;
        const p = smoothstep01(Math.min(1, f.t / f.dur));
        const direction = f.dir;
        // The feet stay PLANTED (the contract: a supported foot never
        // drifts); the root may only slide within what the folding legs
        // still reach, so the slide rate follows the collapse progress.
        const slide = Math.min(Math.abs(state.stagger), (20 + 120 * p) * delta);
        state.x += direction * slide;
        state.stagger -= direction * slide;
        state.lean *= 0.9;
        state.crouch = Math.max(state.crouch, p);
        state.waist = direction * state.facing * FALL_PITCH * p;
        // The envelope holds the down pose; the branch stays alive only
        // while momentum remains to skid.
        if (f.t >= f.dur && Math.abs(state.stagger) <= 1) state.fall = null;
      } else if (Math.abs(state.stagger) > 1 && !state.fallen) {
        // Stagger: momentum slides the body with foot friction; when the
        // slide exceeds the declared step allowance, the feet take a
        // recovery step that catches part of the remaining momentum
        // (capture-point stepping, thresholds from the figure data).
        const direction = Math.sign(state.stagger);
        const slide = Math.min(Math.abs(state.stagger), 140 * delta);
        state.x += direction * slide;
        state.stagger -= direction * slide;
        state.staggerSlide += slide;
        state.walkPhase = (state.walkPhase + delta * 3) % 1;
        state.lean *= 0.96;
        // Recovery step: after ~stepLength of slide the feet reposition and
        // catch catchFraction of the remaining momentum. Once maxSteps are
        // spent and the slide demand still passes stepLength, the imbalance
        // exceeds capture capacity — balance cuts and the figure falls
        // (slice 4).
        if (state.staggerSlide >= state.body.stepLength) {
          if (state.stepsTaken < state.body.maxSteps) {
            state.stagger -= direction * Math.abs(state.stagger) * state.body.catchFraction;
            state.staggerSlide = 0;
            state.stepsTaken += 1;
            state.stepPlanted = true;
          } else {
            startFall(state, direction as 1 | -1);
          }
        }
      } else {
        state.stagger = 0;
        state.staggerSlide = 0;
        state.stepsTaken = 0;
        // A pre-roll holds its own weight shift; the idle decay would fight it.
        if (state.stroke?.hit !== undefined) {
          const elapsed = now - state.stroke.hit;
          const recoil = -7 * Math.sin(Math.PI * clamp(elapsed / .42, 0, 1));
          state.lean = approach(state.lean, recoil, WAIST_RATE * delta);
        } else if (!state.prep) state.lean *= 0.9;
        if (state.skeletonViews) {
          // Finish the stride at its rest endpoint rather than deleting a
          // nonzero leg target when root travel stops.
          const sk=state.skeleton!,facing=geometryFacing(state);
          // A shaped beat settles within the last step's sub-pixel remainder:
          // its stance anchors were placed at an earlier root mark and are
          // never rewritten, so an exact rest test would cycle forever. The
          // swing test uses the phase (not last substep's flag), so the check
          // does not see a foot that is about to be landed this substep.
          const settleTolerance=(state.grabSettle??0)>0||state.walkBackward?2:.02;
          const settlePhase=state.walkPhase%1;
          const settled=state.feet&&(['l','r'] as const).every(side=>{
            const foot=sk.joints[`foot_${side}`]!;
            const restX=state.x+facing*(foot[0]-sk.space.width/2)*state.scale;
            const local=side==='l'?settlePhase:(settlePhase+.5)%1;
            const inSwing=state.walkPhase>0&&local<.5;
            return !inSwing&&Math.abs(state.feet![side].target[0]-restX)<settleTolerance;
          });
          const phase=state.walkPhase%1;
          const boundary=phase<.5?.5:1;
          state.walkEase=Math.max(0,state.walkEase-delta);
          // Do not wrap into the next swing before support has landed and
          // tested the completed stride in this same atomic proposal. A
          // fallen body never steps again (balance is cut).
          state.walkPhase=settled||state.fallen?0:Math.min(boundary,phase+delta*nativeCadence(state));
        } else if (!state.reach) state.walkPhase = 0;
      }
      // Body separation (I1): hard projection — two actors cannot share
      // ground. Walkers already halt at adjacency; this resolves contact
      // between staggered/shoved bodies deterministically.
      for (const other of actors.values()) {
        if (other.id <= state.id) continue;
        const gap = Math.abs(other.x - state.x);
        const required = separationGap(state, other);
        if (gap >= required || gap === 0) continue;
        const overlap = required - gap;
        // A drawn-body overlap is a hard projection. The remainder that only a
        // transfer clearance asks for is a staging distance, restored at a
        // walking creep so a body never snaps apart.
        const drawn = drawnGap(state, other);
        const push = gap < drawn ? overlap : Math.min(overlap, TRANSFER_CLEARANCE_RATE * delta);
        const dir = Math.sign(state.x - other.x) || (state.facing as number);
        state.x += dir * push / 2;
        other.x -= dir * push / 2;
      }
    };
    const previousRoots=new Map([...actors].map(([id,a])=>[id,a.x]));
    if(presentationSampling){
      for(const state of actors.values())integrateRoot(state);
      for(const state of actors.values())advanceSupport(state,previousRoots.get(state.id)!,delta);
    }
    // Actor integration.
    for (const state of actors.values()) {
      // M5 anticipation pre-roll: the beat waits while the torso shifts weight
      // opposite the intended motion; the release is the same rate-limited
      // return the waist already obeys (no snap into the beat's first frame).
      if (state.prep) {
        const p = state.prep;
        p.t += delta;
        const goal = p.t < p.dur ? p.sign * p.peak * anticipationEnvelope(p.t, p.dur) : 0;
        state.lean = approach(state.lean, goal, WAIST_RATE * delta);
        if (p.t >= p.dur && state.lean === 0) state.prep = null;
      }
      // Grab controller (I2/I4): bend the waist and crouch — the MINIMUM
      // posture whose fully-extended hand physically touches the object's
      // declared body box — then bind. The posture motion is the body's own
      // motion at real joint rates; the object never moves toward the hand.
      if (state.grab) {
        const g = state.grab;
        g.t += delta;
        const k = state.scale;
        const liveProp = props.get(g.propId)!;
        const box = propBoxWorld(liveProp);
        // A socket prop is taken by its handle; a socketless one by its drawn
        // body. Neither can use the staging anchor: grabbing is contact.
        const aim = liveProp.grip ? propAim(liveProp, true) : propBodyAim(liveProp);
        // Face the object: a hand cannot honestly grab what is behind the back.
        if (!state.skeletonViews || !state.reach) state.facing = (Math.sign(aim[0] - state.x) || state.facing) as 1 | -1;
        const contact = (hand: [number,number]) => liveProp.grip
          ? Math.hypot(hand[0]-aim[0],hand[1]-aim[1]) <= Math.min(liveProp.grip.radius,state.skeletonViews?1.6:Infinity)
          : circleOverlapsBox({center:hand,radius:state.body.handRadius*k},box);
        const touches = (pitch: number, crouch: number): boolean => contact(handTargetAt(state,aim,pitch,crouch));
        // Possible posture contact is not actual contact: move the visible hand
        // from its previous target (or rest) before testing the live touch box.
        state.retract = false;
        if(state.skeletonViews){
          // Least-touch posture: least waist pitch, then least crouch.
          const goal = minimalTouchPosture(state, touches);
          const onset = state.skeletonViews ? smoothstep01(g.t / .5) : 1;
          state.waist = approach(state.waist, goal.pitch, WAIST_RATE * delta * onset);
          state.crouch = approach(state.crouch, Math.max(goal.crouch,state.supportMinimum??0), CROUCH_RATE * delta * onset);
        }
        const targetHand = handTargetAt(state, aim, state.waist, state.crouch);
        const shNow=geometryShoulder(state),shBefore=state.reachShoulder??shNow;
        const previousHand: [number, number] = state.reach
          ? [state.reach.tx+(state.skeletonViews?shNow[0]-shBefore[0]:0),state.reach.ty+(state.skeletonViews?shNow[1]-shBefore[1]:0)] : restHandAt(state);
        // M5 accent: the approach runs slower away from the object and at the
        // full 480 px/s cap through the final approach into the bind (the key
        // pose). The cap itself is unchanged — contrast, not new speed.
        const span = g.span ?? (g.span = Math.hypot(targetHand[0] - previousHand[0], targetHand[1] - previousHand[1]) || 1);
        const approachSpeed = 480 * smoothstep01(g.t / .25)
          * accentSpeed(Math.hypot(targetHand[0] - previousHand[0], targetHand[1] - previousHand[1]), span, g.accent);
        const hand = travelHand(previousHand, targetHand, 0, approachSpeed, delta);
        state.reach = {tx: hand[0], ty: hand[1], target: g.propId, contact: false};
        if (contact(hand) && now >= (g.notBefore ?? 0)) {
          // The grip takes the weight: any previous holder's hand opens.
          for (const other of actors.values()) {
            if (other.id !== state.id && other.holding === g.propId) {
              other.holding = null;
              delete other.refusal;
              other.holdRel = null;
              other.holdShape = 0;
              other.holdT = 0;
              other.holdBreath = [0, 0];
              other.retract = other.reach !== null;
              other.grip = null;
              other.gripGoal = null;
            }
          }
          state.propAngleAtBind = liveProp.rotation;
          state.holding = g.propId;
          state.grab = null;
          state.holdShape = state.grabSettle ?? 0;
          state.holdT = 0;
          state.holdBreath = [0, 0];
          const sh = geometryShoulder(state);
          // The grip starts where the hand physically touched, then eases to
          // the CENTER grip: the box center sits at the hand point (small
          // objects are carried at their middle, not by a distant offset).
          state.grip = {ox: liveProp.x - hand[0], oy: liveProp.y - hand[1]};
          state.gripGoal = state.skeletonViews&&!liveProp.grip ? {...state.grip} : {ox: liveProp.x - aim[0], oy: liveProp.y - aim[1]};
          state.holdRel = {from: [hand[0] - sh[0], hand[1] - sh[1]], t: 0, dur: 0.45};
          state.carryShoulder=sh;
        } else if (g.t > 2.5 && now > (g.notBefore ?? 0) + 2.5) {
          // Honest miss: no posture within the puppet model can touch it.
          state.grab = null;
          state.retract = true;
        } else if(!state.skeletonViews) {
          // Least-touch posture: least waist pitch, then least crouch.
          const goal = minimalTouchPosture(state, touches);
          const onset = state.skeletonViews ? smoothstep01(g.t / .5) : 1;
          state.waist = approach(state.waist, goal.pitch, WAIST_RATE * delta * onset);
          state.crouch = approach(state.crouch, Math.max(goal.crouch,state.supportMinimum??0), CROUCH_RATE * delta * onset);
        }
      }
      // Hold (I4): the bound prop's position IS the hand's position — through
      // walking, staggering, rising from a crouch, everything — until an
      // explicit release.
      if (state.holding) {
        const advance = (dt: number) => {
          if (!state.holding) return;
          const heldProp = props.get(state.holding)!;
          const recipient = state.offer?.prop===state.holding && now<state.offer.until ? actors.get(state.offer.recipient) : undefined;
          let carryGoal=carryHandAt(state);
          let openHand = false;
          if (recipient) {
            const sh=geometryShoulder(state),other=geometryShoulder(recipient);
            carryGoal=handTargetAt(state,[(sh[0]+other[0])/2,Math.max(sh[1],other[1])+state.body.armReach*state.scale*.65],state.waist,state.crouch);
          }
          // The posture returns to neutral at real joint rates; the hand keeps
          // its shoulder-relative shape (the arm holds the object as the body
          // straightens), then relaxes to the carry pose. A fallen holder
          // keeps the down pose; the carried prop rides the hand down (I4).
          if (!state.fallen && !state.off.grab) {
            state.waist = approach(state.waist, 0, WAIST_RATE * dt);
            state.crouch = recoverCrouch(state, dt);
          }
          if(state.skeletonViews){
            carryGoal=carryHandAt(state);
            if(recipient){
              const sh=geometryShoulder(state),other=geometryShoulder(recipient);
              carryGoal=handTargetAt(state,[(sh[0]+other[0])/2,Math.max(sh[1],other[1])+state.body.armReach*state.scale*.65],state.waist,state.crouch);
            }
          }
          if (state.holdRel) {
            state.holdRel.t += dt;
            const blend = smoothstep01(state.holdRel.t / state.holdRel.dur);
            // The grip eases from the bind-time touch offset to the center grip
            // while the hand settles to carry — the fingers close around the
            // object; the prop never jumps (the ease spans the whole settle).
            const gripNow = state.grip && state.gripGoal
              ? {
                  ox: state.grip.ox + (state.gripGoal.ox - state.grip.ox) * blend,
                  oy: state.grip.oy + (state.gripGoal.oy - state.grip.oy) * blend,
                }
              : state.grip;
            const k = state.scale;
            const sh = geometryShoulder(state);
            const carry = carryGoal;
            const rel: [number, number] = [
              state.holdRel.from[0] + ((carry[0] - sh[0]) - state.holdRel.from[0]) * blend,
              state.holdRel.from[1] + ((carry[1] - sh[1]) - state.holdRel.from[1]) * blend,
            ];
            const desired:[number,number]=[sh[0]+rel[0],sh[1]+rel[1]];
            const breath = holdBreath(state, dt);
            state.holdBreath = breath;
            const hand = clampHandToReach(state,[desired[0] + breath[0], desired[1] + breath[1]]);
            heldProp.x = hand[0] + (gripNow?.ox ?? 0);
            heldProp.y = hand[1] + (gripNow?.oy ?? 0);
            heldProp.vx = 0;
            heldProp.falling = false;
            state.reach = {tx: hand[0], ty: hand[1], target: state.holding, contact: true};
            if (blend >= 1) {
              state.grip = state.gripGoal ?? state.grip;
              state.holdRel = null;
            }
          } else if (state.place !== null) {
            // Placing: raise the hand (the prop rides the grip) until the prop
            // base clears the support surface, then open the hand. A shaped
            // release also carries the hand outward (M5 putdown visibility):
            // the prop comes to rest clear of the holder's body, against the
            // open painted top, and 0 keeps the previous vertical placement.
            // The travel is the PROP's, so a DECLARED handle socket puts the
            // hand mark back along the carried offset: the prop hangs that far
            // off its hand and a hand-sized mark would leave it short of the
            // authored clearance. A bind-captured carry keeps the hand mark.
            const base = carryHandAt(state);
            const carried = heldProp.grip
              ? rotateVector([state.grip?.ox ?? 0, state.grip?.oy ?? 0], heldProp.rotation - state.propAngleAtBind)
              : null;
            const outward = base[0] + geometryFacing(state)
              * PLACE_OUT_FRACTION * state.body.armReach * state.scale * state.placeOut;
            const prev: [number, number] = state.reach ? [state.reach.tx, state.reach.ty] : [base[0], base[1]];
            const outX = clampHandToReach(state, [outward - (carried?.[0] ?? 0), prev[1]])[0];
            const targetHandY = state.place - supportPoint(heldProp).y - 6 - (state.grip?.oy ?? 0);
            // Travel from the PREVIOUS hand position (the carry pose recomputes
            // every substep and would otherwise swallow the accumulated lift).
            const outStep = clamp(outX - prev[0], -480 * dt, 480 * dt);
            // The placement LIFTS the prop until its base clears the top; it
            // never lowers the hand, because a prop already above the top needs
            // only the outward travel and the arm cannot always reach a low
            // surface (a forced descent froze the rotated putdown).
            const liftY = targetHandY < prev[1] ? Math.max(targetHandY, prev[1] - 260 * dt) : prev[1];
            const liftHand = clampHandToReach(state, [prev[0] + outStep, liftY]);
            heldProp.x = liftHand[0] + (state.grip?.ox ?? 0);
            heldProp.y = liftHand[1] + (state.grip?.oy ?? 0);
            heldProp.vx = 0;
            heldProp.falling = false;
            state.reach = {tx: liftHand[0], ty: liftHand[1], target: state.holding, contact: true};
            // The shaped placement finishes its outward travel before the hand
            // opens, so the prop's rest is clear of the body rather than
            // wherever the lift happened to clear the surface.
            openHand = heldProp.y + supportPoint(heldProp).y <= state.place + 2
              && Math.abs(outX - liftHand[0]) < 0.5;
          } else {
            const sh=geometryShoulder(state),oldSh=state.carryShoulder??sh;
            const previous: [number,number]=state.reach
              ? [state.reach.tx+(state.skeletonViews?sh[0]-oldSh[0]:0)-state.holdBreath[0],
                state.reach.ty+(state.skeletonViews?sh[1]-oldSh[1]:0)-state.holdBreath[1]] : carryGoal;
            const refusal = !recipient && !state.handGesture && !state.handDrive && !state.fallen && !state.hang && state.refusal?.held === state.holding ? state.refusal : undefined;
            const refusedProp = refusal ? props.get(refusal.target) : undefined;
            const goal = refusal && refusedProp ? pickupRefusalGoal(state, refusal, refusedProp, sh, carryGoal, now) : carryGoal;
            const hand = refusal ? retractHand(state, previous, goal, dt, sh)
              : state.skeletonViews || state.offer?.prop === state.holding ? travelHand(previous, carryGoal, 0.1, 480, dt) : carryGoal;
            if (refusal && now - refusal.at >= PICKUP_REFUSAL_END && Math.hypot(hand[0] - carryGoal[0], hand[1] - carryGoal[1]) < .01) delete state.refusal;
            const breath = holdBreath(state, dt);
            state.holdBreath = breath;
            const reached = clampHandToReach(state,[hand[0] + breath[0], hand[1] + breath[1]]);
            heldProp.x = reached[0] + (state.grip?.ox ?? 0);
            heldProp.y = reached[1] + (state.grip?.oy ?? 0);
            heldProp.vx = 0;
            heldProp.falling = false;
            state.reach = {tx: reached[0], ty: reached[1], target: state.holding, contact: true};
          }
          if (state.holding && state.reach) {
            state.carryShoulder=geometryShoulder(state);
            const prop=props.get(state.holding)!;
            if (prop.grip) {
              // A carried prop keeps its authored orientation. The rig has no
              // wrist joint, so driving the rotation from the forearm's
              // absolute angle turned the whole arm swing into object rotation
              // (the thermos read 70.9deg at the carried key, spilling).
              const hand: [number,number]=[state.reach.tx,state.reach.ty];
              // The declared socket is re-solved against the prop's rotation
              // every substep, so the hand point sits on the drawn socket
              // through the whole carry instead of drifting on a bind-time
              // offset.
              for(const pour of pours){
                if(pour.actor===state.id && pour.pot.id===prop.id && now>=pour.start)
                  prop.rotation=tilt((now-pour.start)/pour.duration);
              }
              const socket=rotateVector(prop.grip.at,prop.rotation);
              prop.x=hand[0]-socket[0];prop.y=hand[1]-socket[1];
            }
          }
          // Open only after the socket block has put the prop where the drawn
          // socket holds it: releasing before that placement leaves the prop at
          // the un-rotated grip offset, a 9.7 px jump the whole-body proposal
          // rightly rejects (the M5 putdown freezes on it).
          if (openHand && state.holding) propOpenHand(state, props);
        };
        advance(delta);

      }
      // Off hand (R7): the LEFT hand's own grab controller and carry. It is a
      // narrower channel than the right hand's — reach, bind, carry, release —
      // so the striking hand keeps its exact pre-R7 behaviour, and a prop in
      // the off hand rides the left palm the way a held prop rides the right.
      if (state.off.grab) {
        const g = state.off.grab;
        state.off.retract = null;
        g.t += delta;
        const k = state.scale;
        const liveProp = props.get(g.propId)!;
        const box = propBoxWorld(liveProp);
        const aim = propAim(liveProp, true);
        if (!state.skeletonViews || !state.off.reach) state.facing = (Math.sign(aim[0] - state.x) || state.facing) as 1 | -1;
        const contact = (hand: [number, number]) => liveProp.grip
          ? Math.hypot(hand[0] - aim[0], hand[1] - aim[1]) <= Math.min(liveProp.grip.radius, state.skeletonViews ? 1.6 : Infinity)
          : circleOverlapsBox({center: hand, radius: state.body.handRadius * k}, box);
        const touches = (pitch: number, crouch: number): boolean => contact(handLeftTargetAt(state, aim, pitch, crouch));
        if (state.skeletonViews) {
          // Least-touch posture: least waist pitch, then least crouch.
          const goal = minimalTouchPosture(state, touches);
          const onset = smoothstep01(g.t / .5);
          state.waist = approach(state.waist, goal.pitch, WAIST_RATE * delta * onset);
          state.crouch = approach(state.crouch, Math.max(goal.crouch, state.supportMinimum ?? 0), CROUCH_RATE * delta * onset);
        }
        const targetHand = handLeftTargetAt(state, aim, state.waist, state.crouch);
        const shNow = geometryShoulderL(state), shBefore = state.off.shoulder ?? shNow;
        const previousHand: [number, number] = state.off.reach
          ? [state.off.reach.tx + (state.skeletonViews ? shNow[0] - shBefore[0] : 0), state.off.reach.ty + (state.skeletonViews ? shNow[1] - shBefore[1] : 0)]
          : restHandLeftAt(state);
        const span = g.span ?? (g.span = Math.hypot(targetHand[0] - previousHand[0], targetHand[1] - previousHand[1]) || 1);
        const approachSpeed = 480 * smoothstep01(g.t / .25)
          * accentSpeed(Math.hypot(targetHand[0] - previousHand[0], targetHand[1] - previousHand[1]), span, g.accent);
        const hand = travelHand(previousHand, targetHand, 0, approachSpeed, delta);
        state.off.reach = {tx: hand[0], ty: hand[1], target: g.propId, contact: false};
        state.off.shoulder = shNow;
        if (contact(hand) && now >= (g.notBefore ?? 0)) {
          // The grip takes the weight: any previous holder's hand opens.
          for (const other of actors.values()) {
            if (other.holding === g.propId) { clearHandHold(other); other.retract = other.reach !== null; }
            if (other.off.holding === g.propId) clearOffHand(other);
          }
          state.off.angleAtBind = liveProp.rotation;
          state.off.holding = g.propId;
          state.off.grab = null;
          state.off.t = 0;
          const sh = geometryShoulderL(state);
          state.off.grip = {ox: liveProp.x - hand[0], oy: liveProp.y - hand[1]};
          state.off.gripGoal = state.skeletonViews && !liveProp.grip ? {...state.off.grip} : {ox: liveProp.x - aim[0], oy: liveProp.y - aim[1]};
          state.off.rel = {from: [hand[0] - sh[0], hand[1] - sh[1]], t: 0, dur: 0.45};
          state.off.shoulder = sh;
        } else if (g.t > 2.5 && now > (g.notBefore ?? 0) + 2.5) {
          // Honest miss: no posture reaches it. The hand withdraws to rest.
          state.off.grab = null;
          state.off.retract = state.off.reach ? {t: 0} : null;
        }
      }
      if (state.off.holding) {
        // Hold (I4) on the off hand: the bound prop's position IS the left
        // hand's position, through walking, crouching and settling.
        const heldProp = props.get(state.off.holding)!;
        // The posture belongs to whichever channel is still working: an
        // off-hand carry never straightens a body that is bending to pick
        // something up with the striking hand (the pickup would then never
        // reach its own touch box).
        if (!state.fallen && !state.grab && !state.holding && !state.handDrive && !state.handGesture) {
          state.waist = approach(state.waist, 0, WAIST_RATE * delta);
          state.crouch = recoverCrouch(state, delta);
        }
        const carry = carryHandLeftAt(state);
        const sh = geometryShoulderL(state);
        let desired: [number, number];
        if (state.off.rel) {
          state.off.rel.t += delta;
          const blend = smoothstep01(state.off.rel.t / state.off.rel.dur);
          const gripNow = state.off.grip && state.off.gripGoal
            ? {ox: state.off.grip.ox + (state.off.gripGoal.ox - state.off.grip.ox) * blend,
               oy: state.off.grip.oy + (state.off.gripGoal.oy - state.off.grip.oy) * blend}
            : state.off.grip;
          const from = state.off.rel.from;
          const rel: [number, number] = [from[0] + ((carry[0] - sh[0]) - from[0]) * blend,
            from[1] + ((carry[1] - sh[1]) - from[1]) * blend];
          desired = [sh[0] + rel[0], sh[1] + rel[1]];
          state.off.grip = gripNow;
          if (blend >= 1) { state.off.grip = state.off.gripGoal ?? state.off.grip; state.off.rel = null; }
        } else {
          const previous: [number, number] = state.off.reach
            ? [state.off.reach.tx + (state.skeletonViews ? sh[0] - (state.off.shoulder?.[0] ?? sh[0]) : 0),
               state.off.reach.ty + (state.skeletonViews ? sh[1] - (state.off.shoulder?.[1] ?? sh[1]) : 0)]
            : carry;
          const refusal = !state.fallen && !state.hang && state.off.refusal?.held === state.off.holding ? state.off.refusal : undefined;
          const refusedProp = refusal ? props.get(refusal.target) : undefined;
          const goal = refusal && refusedProp ? pickupRefusalGoal(state, refusal, refusedProp, sh, carry, now) : carry;
          desired = refusal ? retractHand(state, previous, goal, delta, sh)
            : state.skeletonViews ? travelHand(previous, carry, 0.1, 480, delta) : carry;
          if (refusal && now - refusal.at >= PICKUP_REFUSAL_END && Math.hypot(desired[0] - carry[0], desired[1] - carry[1]) < .01) delete state.off.refusal;
        }
        const stroke=state.stroke;
        if (stroke && stroke.racket===heldProp.id) {
          const dir=state.facing, span=state.body.armReach*state.scale;
          const ready = stroke.serve && state.holding===stroke.target;
          const follow = stroke.hit!==undefined;
          const progress=smoothstep01((now-stroke.start)/.48);
          // Load under the serving hand, sweep up after release, then recover.
          const lift = stroke.recover && !stroke.serve && follow;
          const angle = lift ? 42 : follow ? 18 : ready ? 112 : stroke.serve ? 58 : 42;
          heldProp.rotation=approach(heldProp.rotation,dir*angle,88*delta);
          const extension = lift ? .80 : follow ? .74 : stroke.serve ? -.12 : .54;
          const height = lift ? -.54 : follow ? .23 : ready ? .88 : stroke.serve ? .38 : .31;
          const goal:[number,number]=[sh[0]+dir*span*extension,sh[1]+span*height];
          const prev=state.off.reach;
          if (prev) desired=travelHand([prev.tx,prev.ty],goal,.08,100+progress*230,delta);
        }
        const hand = clampHandToReach(state, desired, "l");
        heldProp.x = hand[0] + (state.off.grip?.ox ?? 0);
        heldProp.y = hand[1] + (state.off.grip?.oy ?? 0);
        heldProp.vx = 0;
        heldProp.falling = false;
        state.off.reach = {tx: hand[0], ty: hand[1], target: state.off.holding, contact: true};
        state.off.shoulder = sh;
        if (heldProp.grip) {
          // A declared socket is re-solved every substep, exactly as the right
          // hand's carry does: the hand point sits on the drawn handle.
          const socket = rotateVector(heldProp.grip.at, heldProp.rotation);
          heldProp.x = hand[0] - socket[0];
          heldProp.y = hand[1] - socket[1];
        }
      } else if (state.off.retract) {
        // The off hand returns to rest at real hand speed (never a snap: the
        // joint-rate gate refuses one, and a refused substep freezes the beat).
        state.off.retract.t += delta;
        const rest = restHandLeftAt(state);
        const previous: [number, number] = state.off.reach ? [state.off.reach.tx, state.off.reach.ty] : rest;
        const hand = travelHand(previous, rest, state.skeletonViews ? .05 : .1, state.skeletonViews ? 240 : 480, delta);
        if (Math.hypot(hand[0] - rest[0], hand[1] - rest[1]) < 0.01) {
          state.off.reach = null;
          state.off.retract = null;
        } else {
          state.off.reach = {tx: hand[0], ty: hand[1], target: state.off.reach?.target ?? "", contact: false};
        }
      }
      // Gesture intents (slice 3 vocabulary): torso-pitch envelopes and reach
      // gestures are baked motion — planted support, no contact (I1/I2).
      if (state.gesture) {
        const g = state.gesture;
        g.t += delta;
        if (g.t >= g.dur) {
          state.waist = 0;
          state.gesture = null;
        } else if (g.kind === "bow") state.waist = BOW_PITCH * bowEnvelope(g.t, g.dur);
        else if (g.kind === "nod") state.waist = NOD_PITCH * nodEnvelope(g.t, g.dur);
        else state.lean = SHIVER_AMP * Math.sin(SHIVER_HZ * 2 * Math.PI * g.t);
      }

      if (state.handGesture) {
        const g = state.handGesture;
        g.t += delta;
        const sh = geometryShoulder(state);
        // Reach gestures aim along the arm's BONE reach, not the
        // hand-radius-inclusive cap: a target beyond the bones is unreachable
        // (the IK clamps, the palm misses its own reach point by the hand
        // radius), and at the cap a point's elbow is almost straight.
        const bone = (state.skeleton ? state.skeleton.arm.upper + state.skeleton.arm.fore : state.body.armReach) * state.scale;
        // A reach gesture whose target is a prop aims at that prop's real
        // touch box. The shoulder-height formulas below encode a stage
        // direction ("point along the arm at the target's side"); applied to
        // a prop they ignore the target's own y, so pointing at something on
        // the ground aims over it. Actor targets keep the formulas verbatim.
        const aimProp = g.target ? props.get(g.target) : undefined;
        const aim: [number, number] = aimProp ? propAim(aimProp) : g.kind === "raise"
          ? g.sweep ? [sh[0] + state.facing * bone * .32, sh[1] - bone * .89]
            : [sh[0] + state.facing * bone * 0.28, sh[1] - bone * 0.98]
          : g.kind === "think"
            ? thinkingAim(state, sh, bone, g.chin)
            : g.kind === "point"
              ? [sh[0] + state.facing * bone * POINT_BONE_EXTENSION, sh[1]]
              : [sh[0] + state.facing * bone * 0.94, sh[1] + Math.sin(g.t * 14) * bone * 0.05];
        // M5 settle: once the key pose is reached the hand carries a decaying
        // overshoot past it (the span's direction, 6% of the span, at most
        // 14 px) and returns exactly to the aim — one overshoot, no oscillation.
        const span = Math.hypot(aim[0] - g.from[0], aim[1] - g.from[1]) || 1;
        const overshoot = settleOffset(span, g.settle, g.keyAt === null ? -1 : g.t - g.keyAt);
        const overshot: [number, number] = [aim[0] + (aim[0] - g.from[0]) / span * overshoot,
          aim[1] + (aim[1] - g.from[1]) / span * overshoot];
        // The overshoot is a hand excursion, and a hand cannot leave its arm:
        // keep it inside the bone reach so the drawn palm still lands on the
        // motor's reach point (the IK otherwise clamps and the palm-contact
        // proposal rejects the beat).
        const odx = overshot[0] - sh[0], ody = overshot[1] - sh[1], od = Math.hypot(odx, ody);
        const goal: [number, number] = reachableHand(state, sh, od > bone
          ? [sh[0] + (odx / od) * bone, sh[1] + (ody / od) * bone] as [number, number] : overshot);
        const previous: [number, number] = state.reach ? [state.reach.tx, state.reach.ty] : restHandAt(state);
        // An overhead or prop aim can sit outside the arm. When it does, the hand settles
        // on the reachable point of the bone circle, and THAT point is what the
        // travel is measured against: measuring to the unreachable aim keeps
        // `remaining` above 1 forever, so the key pose is never reached and the
        // gesture never ends (it would hold the arm out to the end of the cut).
        const aimGap = Math.hypot(aim[0] - sh[0], aim[1] - sh[1]);
        const terminus: [number, number] = aimGap > bone
          ? [sh[0] + (aim[0] - sh[0]) / aimGap * bone, sh[1] + (aim[1] - sh[1]) / aimGap * bone]
          : aim;
        const remaining = Math.hypot(terminus[0] - previous[0], terminus[1] - previous[1]);
        // A shaped reach must reach and hold its key pose: away from the pose
        // the accent runs at 55% of the hand cap, so an authored interval that
        // only covers the fast leg ends mid-travel and never draws the pose.
        if (g.keyAt === null && g.dur < g.t + remaining / GESTURE_SLOW_SPEED + KEYPOSE_HOLD_SEC) {
          g.dur = g.t + remaining / GESTURE_SLOW_SPEED + KEYPOSE_HOLD_SEC;
        }
        // M5 accent: hard acceleration into the key pose, slower elsewhere,
        // inside the unchanged 480 px/s hand cap.
        const hand = travelHand(previous, g.sweep ? sweepGoal(previous, goal, bone, state.facing) : goal, 0,
          480 * smoothstep01(g.t / 0.25) * accentSpeed(remaining, span, g.accent), delta);
        if (g.keyAt === null && remaining <= 1) g.keyAt = g.t;
        const placed = reachableHand(state, sh, hand as [number, number]);
        state.reach = {tx: placed[0], ty: placed[1], target: g.target, contact: false, chin: g.chin, sweepSpan: g.sweep ? bone : undefined};
        if (g.t >= g.dur) {
          state.handGesture = null;
          state.retract = true;
        }
      }
      // Posture return when nothing is held or grabbed. A fallen body keeps
      // the down pose (slice 4: get-up is out of scope).
      if (!state.fallen && !state.grab && !state.holding && !state.gesture && !state.off.grab && (state.waist !== 0 || state.crouch !== 0)) {
        state.waist = approach(state.waist, 0, WAIST_RATE * delta);
        state.crouch = recoverCrouch(state,delta);
      }
      if (!state.retract) {state.retractInfluence = 1;state.retractElapsed = 0;}
      if (state.retract && !state.grab && !state.holding && !state.handDrive && !state.handGesture) {
        const rest = restHandAt(state);
        if (state.retractElapsed === 0) {
          const span = state.reach ? Math.hypot(state.reach.tx-rest[0],state.reach.ty-rest[1]) : 0;
          state.retractDuration = state.skeletonViews ? Math.max(.65, 1.5*span/240) : .65;
        }
        state.retractElapsed += delta;
        state.retractInfluence = 1 - smoothstep01(state.retractElapsed / state.retractDuration);
        const previous: [number, number] = state.reach ? [state.reach.tx, state.reach.ty] : rest;
        // Decelerate near rest: a constant-speed wrist can make the elbow
        // whip through the final near-straight IK pose before the target clears.
        const sweepSpan = state.reach?.sweepSpan;
        const target = sweepSpan ? sweepGoal(previous, rest, sweepSpan, state.facing) : rest;
        const hand = retractHand(state, previous, target, delta);
        if (Math.hypot(hand[0] - rest[0], hand[1] - rest[1]) < 0.01 && state.retractInfluence === 0 &&
            (!state.skeletonViews || state.retractElapsed >= state.retractDuration + 1 / FPS)) {
          state.reach = null;
          state.retract = false;
        } else {
          state.reach = {tx: hand[0], ty: hand[1], target: state.reach?.target ?? "", contact: false, chin: state.reach?.chin, sweepSpan};
        }
      }
      if (!presentationSampling && !state.hang) integrateRoot(state);
      if (state.hang) advanceHang(state, delta, rejectAction);
    }

    for (const state of actors.values()) {
      const stroke=state.stroke;
      if (!stroke) continue;
      const bird=props.get(stroke.target)!;
      const gear=props.get(stroke.racket)!;
      if (stroke.hit===undefined && bird.falling && state.off.holding===gear.id &&
          racketTouches(gear,propBoxWorld(bird,bird.strikeBox))) {
        strikeProjectile(bird,state.facing,stroke.force,stroke.sec,now+delta);
        stroke.hit=now+delta;
      }
      if (stroke.hit!==undefined && now-stroke.hit>(stroke.recover ? (stroke.serve ? .22 : .9) : .5)) delete state.stroke;
      if (stroke.hit===undefined && now-stroke.start>2.5) {
        rejectAction(`racket missed: ${state.id} could not reach ${bird.id} with ${gear.id} after ${stroke.start.toFixed(3)}s; check release and racket reach`);
        delete state.stroke;
      }
    }
    // Prop integration (I4): a prop moves only by carrying (handled in the
    // hold block), gravity after release, or friction slide from an impulse.
    for (const prop of props.values()) {
      if ([...actors.values()].some(actor=>actor.holding===prop.id||actor.off.holding===prop.id)) {
        const previous=previousProps.get(prop.id)!;
        prop.carryVelocity=[(prop.x-previous[0])/(presentationSampling?DT:delta),(prop.y-previous[1])/(presentationSampling?DT:delta)];
      }
      if (prop.falling) {
        prop.x += prop.vx * delta;
        prop.vy += GRAVITY * delta;
        prop.y += prop.vy * delta;
        const point = supportPoint(prop);
        const surface = supportYAt(prop.x + point.x, prop.y - prop.vy * delta + point.y,
          prop.projectile ? floorY() : groundLineY());
        if (prop.vy >= 0 && prop.y + point.y >= surface) {
          prop.y = surface - point.y;
          // A projectile keeps the bounce it declares: the surface returns the
          // impact speed times restitution, horizontally too, so each bounce is
          // narrower than the last. Below the settle speed the bounce would not
          // be drawn, and the prop comes to rest with its `projectile.settled`
          // beat. Every other prop lands dead, exactly as it always has.
          const bounce = prop.projectile ? prop.vy * prop.projectile.restitution : 0;
          if (bounce > PROJECTILE_SETTLE_SPEED) {
            prop.vy = -bounce;
            prop.vx *= prop.projectile!.restitution;
          } else {
            prop.vy = 0;
            prop.falling = false;
            if (prop.projectile) {
              prop.vx = 0;
              prop.settle = {at: now + delta, position: [prop.x, prop.y]};
            }
          }
        }
      } else if (Math.abs(prop.vx) > 1) {
        prop.x += prop.vx * delta;
        const friction = Math.sign(prop.vx) * PROP_FRICTION * delta;
        prop.vx = Math.abs(prop.vx) <= Math.abs(friction) ? 0 : prop.vx - friction;
        // A sustained strike leaves the prop sliding rather than flying; when
        // friction brings it inside the rest threshold the prop is AT rest
        // (a friction step can stop short of exactly 0), and that is its
        // `projectile.settled` beat.
        if (Math.abs(prop.vx) <= 1 && prop.projectile) {
          prop.vx = 0;
          prop.settle = {at: now + delta, position: [prop.x, prop.y]};
        }
      } else {
        prop.vx = 0;
      }
    }

    };
    if(!presentationSampling){advanceSubstep(DT);publishProjectileEvents();}
    else {
      const baseline=capture(now-DT);
      const isPresentation=step%SUBSTEPS===0;
      const result=resolveWholeBodyProposal({accepted:baseline,time:now-DT,dt:DT,maxAttempts:12,
        presentationTimes:isPresentation?[DT]:[],
        ...(isPresentation?{presentationReference:{state:lastPresentation??baseline,time:lastPresentationTime??now-DT}}:{}),
      },(snapshot,progress)=>{
        actors=snapshot.controllers.actors;props=snapshot.controllers.props;queues=snapshot.controllers.queues;
        failedActions=snapshot.controllers.failedActions;
        diagnostics=snapshot.controllers.diagnostics;exhaustedActors=snapshot.controllers.exhaustedActors;
        const reduction=-Math.log2(progress);
        const realizedProgress=reduction<8?(8-reduction)/8:2**(4-reduction);
        advanceSubstep(DT*realizedProgress);
        // Root integration saw the previous pose. A reaching actor may have
        // bent farther during this step. Re-solve against the same foot and
        // hand targets before the proposal checks rate, grip and support.
        const heads = new Map<string,{headTilt:number;headY:number}>();
        let candidate=capture(now,heads);
        let moved=false;
        for (const a of actors.values()) for (const b of actors.values()) {
          if (a.id >= b.id || !heads.has(a.id) || !heads.has(b.id) || a.hang || b.hang) continue;
          const dir = a.x <= b.x ? 1 : -1;
          const gap = drawnBodyReach(a,dir,heads.get(a.id)) + drawnBodyReach(b,dir===1?-1:1,heads.get(b.id));
          const push = gap - Math.abs(a.x-b.x);
          if (push <= 1e-6) continue;
          a.x -= dir*push/2;
          b.x += dir*push/2;
          moved=true;
        }
        if (moved) candidate=capture(now);
        const events:OwnershipEvent[]=Object.entries(candidate.props).flatMap(([id,prop])=>{
          const old=snapshot.props[id]!;
          return old.owner===prop.owner?[]:[{prop:id,from:old.owner,to:prop.owner,
            notBefore:prop.owner?(baseline.controllers.actors.get(prop.owner)?.grab?.notBefore??now):now}];
        });
        return {state:candidate,samples:isPresentation?[candidate]:[],events};
      });
      actors=result.state.controllers.actors;props=result.state.controllers.props;queues=result.state.controllers.queues;
      failedActions=result.state.controllers.failedActions;
      diagnostics=result.state.controllers.diagnostics;exhaustedActors=result.state.controllers.exhaustedActors;
      publishProjectileEvents();
      if(!result.accepted){
        const v=result.rejections.at(-1)!;
        const key=v.actor??(v.prop?result.state.props[v.prop]?.owner:undefined)??v.prop??'scene';
        if(!exhaustedActors.has(key)){
        exhaustedActors.add(key);
        diagnostics.push(`whole-body proposal exhausted: ${key} at ${now.toFixed(3)}s; ${v.constraint}/${v.joint??''} ${v.measured.toFixed(3)} > ${v.limit.toFixed(3)}; original controllers/ownership retained`);
        }
      }
      if(isPresentation){lastPresentation=structuredClone(result.state);lastPresentationTime=now;}
    }

    // Native contact channels share the indexed presentation timestamp.
    // Preserve historical frame-end sampling for legacy-only motor scenes.
    if ((presentationSampling ? step : step + 1) % SUBSTEPS === 0) {
      for (const [id, frames] of actorFrames) {
        const state = actors.get(id)!;
        const planted = state.stepPlanted;
        state.stepPlanted = false;
        const precision=state.skeletonViews?1e6:100;
        const round=(value:number)=>Math.round(value*precision)/precision;
        // The shared IK chain follows the midpoint. Open the projected
        // shoulders and palms together before the rail carries the weight.
        const {hang,skeleton:sk}=state;
        let pose=state.skeletonPose;
        if (hang?.tuck && sk && pose && pairedProfile(state,sk)) {
          const rail=hang.support.grip!;
          const half=Math.min(2*sk.arm.handRadius,(rail.x1-rail.x0)/(2*state.scale));
          const u=hang.engaged?1:Math.min(1,hang.t/.2);
          pose={...pose,railHalfSpan:half*u*u*(3-2*u),
            ...(hang.engaged && rail.oblique ? {railView:rail.oblique} : {})};
        }
        frames.push({
          ...(state.feet?{worldFootTargets:{l:state.feet.l.target,r:state.feet.r.target},
            // A hanging body's feet are not on a surface: the grip carries it.
            footSupport:state.hang?.engaged?{l:false,r:false}:{l:!state.feet.l.swing,r:!state.feet.r.swing},
            ...(scene.actors.find(a=>a.id===id)!.poseTracks?{skeletonPose:pose}:{}),
            orientation:state.orientation}:{}),
          x: round(state.x),
          // The hang placement's ground line differs from the staged one, and the
          // whole body turns about the grip: both are data the renderer needs.
          // `y` is the placement the body is AT, not the one it is heading for, so
          // the mount descends continuously in the bake.
          ...(state.hang?{y:round(state.groundY)}:{}),
          ...(state.hang?.engaged?{rotation:round(-swingAngle(state.hang)),
            // On the first loaded samples the root can still be moving
            // under the hands. Express the fixed rail in this frame's box.
            grip:(pose?.railView ? [
              round(state.hang.grip[0]+(state.hang.x-state.x)/state.scale),
              round(state.hang.grip[1]+(state.hang.groundY-state.groundY)/state.scale),
            ] : [round(state.hang.grip[0]),round(state.hang.grip[1])]) as [number,number]}:{}),
          lean: round(state.lean),
          facing: state.facing,
          walk: Math.round(state.walkPhase * 1000) / 1000,
          ...(state.waist ? {waist: round(state.waist)} : {}),
          ...(state.crouch > (state.skeletonViews?0:0.01) ? {crouch: round(state.crouch)} : {}),
          ...(state.holding ? {holds: state.holding, ...(props.get(state.holding)?.grip ? {gripDepth:props.get(state.holding)!.grip!.depth} : {})} : {}),
          ...(state.off.holding ? {holdsL: state.off.holding, ...(props.get(state.off.holding)?.grip ? {[state.holding ? "gripDepthL" : "gripDepth"]:props.get(state.off.holding)!.grip!.depth} : {})} : {}),
          ...(state.off.reach ? {reachL: [round(state.off.reach.tx), round(state.off.reach.ty)] as [number,number]} : {}),
          ...(planted ? {step: 1} : {}),
          ...(state.reach ? {
            reach: [round(state.reach.tx), round(state.reach.ty)],
            ...(state.reach.chin ? {chin:true} : {}),
            ...(state.retract ? {reachInfluence: state.retractInfluence} : {}),
            ...(state.reach.contact ? { contact: true } : {}),
          } : {}),
        });
      }
      for (const [id, frames] of propFrames) {
        const prop = props.get(id)!;
        frames.push({ ...(prop.grip || prop.solid ? {rotation: prop.rotation} : {}), x: prop.solid ? prop.x : Math.round(prop.x * 100) / 100, y: prop.solid ? prop.y : Math.round(prop.y * 100) / 100, ...(prop.falling ? {falling: true} : {}) });
      }
    }
  }

  for (const {id,stroke} of actors.values()) {
    if (stroke && stroke.hit===undefined)
      rejectAction(`racket missed: ${id} did not strike ${stroke.target} with ${stroke.racket} before the cut; check release and stroke timing`);
  }
  for(const {actor,pot,cup,start,duration} of pours){
    const frames=actorFrames.get(actor)!;
    if(frames.length < Math.floor((start+duration)*FPS) ||
       frames.slice(Math.round(start*FPS),Math.ceil((start+duration)*FPS)).some(f=>f.holds!==pot.id))
      throw new Error("pour requires an uninterrupted right-hand grip through recovery");
    const beats=bakeTea(propFrames.get(pot.id)!,propFrames.get(cup.id)!,pot.scale??1,cup.scale??1,start,duration,FPS);
    events.push(...beats.map(e=>({...e,prop:pot.id})));
  }
  if(pours.length)events.sort((a,b)=>a.at-b.at);
  return {
    actors: Object.fromEntries(actorFrames),
    props: Object.fromEntries(propFrames),
    ...(diagnostics.length ? {diagnostics} : {}),
    ...(failedActions.length ? {failedActions} : {}),
    ...(events.length ? {events} : {}),
  };
}

export interface MotorSceneSource {
  durationSec: number;
  /** Normalized staging positions keyed by instance id. */
  actors: Record<string, {at: readonly [number, number]; facing?: number; scale?: number; skeleton?: Skeleton;skeletonViews?:Record<FigureView,Skeleton>}>;
  /** Global scene start, used by native figures' absolute IR event times. */
  startSec?: number;
  objects: Record<string, {art?: string; at: readonly [number, number]; size?: [number, number]; scale?: number; solid?: PropSolid; grip?: MotorGrip; rotation?: number; strikeBox?: MotorPropInput["touchBox"]; touchBox?: MotorPropInput["touchBox"]; aim?: [number, number]; projectile?: Projectile; heldBy?: {actor: string; hand?: MotorHand}}>;
  /** Declared support surfaces in stage space (released props land here; a
   *  hanging one carries a body, slice B). */
  supports?: MotorSupport[];
  /** Scene performance tracks (motor intents live here, subject-keyed). */
  tracks: Array<{subject?: string; events?: Array<{start?: number; end?: number; tracks?: Array<{kind?: string; events?: Array<Record<string, unknown>>}>}>}>;
}

/**
 * Extract motor intents from a compiled scene and run the simulation.
 * Returns undefined when the scene declares no motor intents — unmigrated
 * actions keep the legacy semantic path.
 */
export function bakeSceneMotor(
  source: MotorSceneSource,
  video: {width: number; height: number} = {width: 1920, height: 1080},
): MotorTrajectory | undefined {
  const actorInputs: MotorActorInput[] = [];
  const intentsByActor = new Map<string, MotorIntent[]>();
  for (const [id, staged] of Object.entries(source.actors ?? {})) {
    actorInputs.push({id, x: staged.at[0] * video.width, groundY: staged.at[1] * video.height, facing: staged.facing === -1 ? -1 : 1, scale: staged.scale ?? 1, skeleton: staged.skeleton, skeletonViews:staged.skeletonViews, orientations:[], poseTracks:[], intents: []});
    intentsByActor.set(id, []);
  }
  for (const track of source.tracks ?? []) {
    const subject = track.subject;
    for (const event of track.events ?? []) {
      for (const recipe of event.tracks ?? []) {
        if(subject&&source.actors[subject]?.skeletonViews&&recipe.kind!=='motor'){
          const start=Math.round((Number(event.start??0)-(source.startSec??0))*FPS);
          actorInputs.find(a=>a.id===subject)!.poseTracks!.push({kind:recipe.kind??'',
            events:(recipe.events??[]).map(item=>({...item,
              frame:start+Math.round(Number(item.at??0)*FPS),
              endFrame:start+Math.round(Number(item.at??0)*FPS)+Math.max(1,Math.round(Number(item.duration??(Number(event.end??event.start??0)-Number(event.start??0)))*FPS)),
              active:false,progress:0,
            }))});
        }
        if (recipe.kind === "bone" && subject && source.actors[subject]?.skeletonViews) {
          for (const item of recipe.events ?? []) {
            const value=(item.value??item) as Record<string,unknown>;
            if (typeof value.orientation !== 'string') continue;
            figureViewForOrientation(value.orientation);
            actorInputs.find((a)=>a.id===subject)!.orientations!.push({at:Number(event.start??0)-(source.startSec??0)+Number(item.at??item.frame??0),orientation:value.orientation});
          }
          continue;
        }
        if (recipe.kind === "binding") {
          // Binding events drive the physical hold: a release opens the
          // holder's hand; a bind starts the grab controller (reach/bend/
          // contact/bind) for the holder — no easing, no grace periods.
          for (const item of recipe.events ?? []) {
            const value = (item.value ?? item) as Record<string, unknown>;
            const op = String(value.operation ?? "bind");
            const object = String(value.object ?? value.target ?? track.subject ?? "");
            const holder = String(value.holder ?? value.actorId ?? value.actor ?? subject ?? "");
            if (!object || !intentsByActor.has(holder)) continue;
            const at = Number(event.start ?? 0) - (source.actors[holder]?.skeletonViews ? source.startSec??0 : 0) + Number(item.at ?? item.frame ?? 0);
            // A binding that names the hand drives that hand (R7); absent
            // keeps the right hand, which is every pre-R7 binding.
            const hand = value.hand === "hand_l" || value.hand === "left" ? "hand_l" as const : undefined;
            if (op === "release") {
              intentsByActor.get(holder)!.push({at, duration: 0.01, intent: "release", target: object, ...(hand ? {hand} : {})});
            } else {
              intentsByActor.get(holder)!.push({at, duration: 1, intent: "grab", target: object, ...(hand ? {hand} : {})});
            }
          }
          continue;
        }
        if (recipe.kind !== "motor") continue;
        for (const item of recipe.events ?? []) {
          const intent = (item.value ?? item) as Record<string, unknown>;
          const GESTURE_INTENTS = ["bow", "nod", "shiver", "point", "wave", "raise", "think", "fall", "swing", "pour"] as const;
          const kind = String(intent.intent);
          if (kind !== "move" && kind !== "push" && kind !== "release" && kind !== "grab" && !(GESTURE_INTENTS as readonly string[]).includes(kind)) continue;
          // An intent may drive an actor other than the invoking subject
          // (e.g. a handover walks the RECEIVER to the giver).
          const driven = typeof intent.actor === "string" && intentsByActor.has(intent.actor) ? intent.actor : subject;
          if (!driven || !intentsByActor.has(driven)) continue;
          intentsByActor.get(driven)!.push({
            at: Number(event.start ?? 0) - (source.actors[driven]?.skeletonViews ? source.startSec??0 : 0) + Number(intent.at ?? 0),
            duration: Number(intent.duration ?? (Number(event.end ?? Number(event.start ?? 0) + 1) - Number(event.start ?? 0))),
            intent: kind as MotorIntent["intent"],
            target: intent.target as string | undefined,
            ...(intent.halfway === true ? {halfway:true} : {}),
            ...(intent.backward === true ? {backward:true} : {}),
            ...(intent.tuck === true ? {tuck:true} : {}),
            ...(intent.chin === true ? {chin:true} : {}),
            ...(intent.sweep === true ? {sweep:true} : {}),
            ...(typeof intent.cup === "string" ? {cup:intent.cup} : {}),
            force: typeof intent.force === "number" ? intent.force : undefined,
            reach: typeof intent.reach === "number" ? intent.reach : undefined,
            forceSec: typeof intent.forceSec === "number" ? intent.forceSec : undefined,
            ...(typeof intent.racket === "string" ? {racket:intent.racket} : {}),
            ...(intent.recover === true ? {recover:true} : {}),
            grab: typeof intent.grab === "string" ? intent.grab : undefined,
            releaseMode: intent.releaseMode === 'free' ? 'free' : 'place',
            // M5 acting shape (docs/7_SCHEMAS.md): data on the intent, 0 = pre-M5.
            anticipation: typeof intent.anticipation === "number" ? intent.anticipation : undefined,
            accent: typeof intent.accent === "number" ? intent.accent : undefined,
            settle: typeof intent.settle === "number" ? intent.settle : undefined,
            ...(intent.hand === "hand_l" || intent.hand === "left" ? {hand: "hand_l" as const} : {}),
          });
        }
      }
    }
  }
  const totalIntents = [...intentsByActor.values()].reduce((sum, list) => sum + list.length, 0);
  // A prop that starts in a hand is motor content on its own: the hold is the
  // bake, even with no intent to move anybody.
  const startsHeld = Object.values(source.objects ?? {}).some((staged) => staged.heldBy !== undefined);
  if (totalIntents === 0 && !startsHeld) return undefined;
  const planned: Array<{actor:string;giver:string;prop:string;cue:number}> = [];
  for (const actor of actorInputs) {
    actor.intents = intentsByActor.get(actor.id)!;
    for (const intent of [...actor.intents].sort((a,b)=>a.at-b.at)) {
      // Redirected move+grab is the existing handover intent, not a new DSL.
      const giver=actorInputs.find(a=>a.id===intent.target);
      if (intent.intent !== 'move' || !intent.grab || !giver || giver.id===actor.id) continue;
      const cue=intent.at;
      const earlier=actor.intents.filter(i=>i!==intent&&(i.contactAt??i.at)<cue);
      const earliest=Math.max(0,...earlier.map(i=>(i.contactAt??i.at)+i.duration));
      const lead=Math.abs(actor.x-giver.x)/(actor.skeletonViews?WALK_SPEED/2:WALK_SPEED) + .85
        // A prepared receiver spends his pre-roll before he walks: the lead
        // carries the anticipation so the plan stays honest to the cue.
        + Math.min(ANTICIPATION_MAX_SEC, Math.max(0, Number(intent.anticipation ?? 0)));
      intent.at=Math.max(earliest,cue-lead);
      intent.contactAt=cue;
      planned.push({actor:actor.id,giver:giver.id,prop:intent.grab,cue});
      const priorGiver=(intentsByActor.get(giver.id)??[]).filter(i=>(i.contactAt??i.at)<cue);
      const giverEarliest=Math.max(0,...priorGiver.map(i=>(i.contactAt??i.at)+i.duration));
      intentsByActor.get(giver.id)!.push({intent:'grab',target:intent.grab,offerTo:actor.id,at:Math.max(giverEarliest,cue-.95),contactAt:cue,duration:intent.duration});
    }
  }
  const movie = simulateScene({
    durationSec: source.durationSec,
    actors: actorInputs,
    props: Object.entries(source.objects ?? {}).map(([id, staged]) => ({id, art:staged.art, scale:staged.scale, x: staged.at[0] * video.width, y: staged.at[1] * video.height, size: staged.size ?? [80, 120] as [number, number], touchBox: staged.touchBox, strikeBox: staged.strikeBox, aim: staged.aim, solid: staged.solid, grip: staged.grip, rotation: staged.rotation, projectile: staged.projectile, ...(staged.heldBy ? {heldBy: staged.heldBy} : {}), intents: []})),
    supports: source.supports,
    groundY: actorInputs[0]?.groundY,
    resolveX: (id) => {
      const actor = source.actors?.[id];
      if (actor) return actor.at[0] * video.width;
      const object = source.objects?.[id];
      return object ? object.at[0] * video.width : undefined;
    },
  });
  const diagnostics: string[]=[...(movie.diagnostics ?? [])];
  for (const plan of planned) {
    const frames=movie.actors[plan.actor]!;
    const cueFrame=Math.ceil(plan.cue*FPS);
    const holds = (actor:string, index:number) => {
      if (index < 0) return source.objects[plan.prop]?.heldBy?.actor === actor;
      const frame = movie.actors[actor]?.[index];
      return frame?.holds === plan.prop || frame?.holdsL === plan.prop;
    };
    // A possession that started before the cue cannot prove a handover.
    const contact = frames.findIndex((_, i) => i >= cueFrame &&
      holds(plan.giver, i-1) && !holds(plan.actor, i-1) &&
      holds(plan.actor, i) && !holds(plan.giver, i));
    if (contact >= 0 && contact <= cueFrame+1) continue;
    const reason = contact >= 0 ? `contact at ${(contact/FPS).toFixed(3)}s`
      : holds(plan.actor, cueFrame-1) ? `${plan.actor} already held ${plan.prop} before the cue`
      : !holds(plan.giver, cueFrame-1) ? `${plan.giver} did not hold ${plan.prop} before the cue. Check pickup timing and earlier releases`
      : "no contact";
    const message=`contact cue missed: ${plan.actor} receiving ${plan.prop} at ${plan.cue.toFixed(3)}s; ${reason}. Provide sufficient scene pre-roll or free earlier motor motion; no snapping was applied.`;
    diagnostics.push(message);
    if(contact<0) (movie.missingTransfers??=[]).push(message);
  }
  if (diagnostics.length) movie.diagnostics=diagnostics;
  return movie;
}

function clamp(value: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, value));
}
