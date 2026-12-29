import type { CompiledEpisode, CompiledScene, PerformanceEvent, PerformanceTrack, Skeleton, FigureArtwork } from "@anim/core";
import type {SkeletonPose} from "@anim/core/skeleton";
import type { Ease } from "../lib/interpolate";

export interface PerformanceVideo {
  width: number;
  height: number;
  fps: number;
}

export interface PerformancePlacement {
  at?: [number, number];
  position?: [number, number];
  x?: number;
  y?: number;
  scale?: number;
  rotation?: number;
  flip?: boolean;
  /** Declared compositing plane (D1). Carried from staging so a declared set
   * depth can stand between two actor planes; absent means "no plane named". */
  z?: number;
}

export interface SemanticPlacement {
  mark: string;
  offset?: [number, number];
  scale?: number;
  rotation?: number;
  flip?: boolean;
}

export type PerformancePlacementValue = PerformancePlacement | [number, number];

export interface PerformanceExpression {
  name?: string;
  smile?: number;
  brow?: number;
  eyeOpen?: number;
  lipsPart?: number;
  gaze?: [number, number];
  [key: string]: unknown;
}

export interface PerformanceExpressionKey extends PerformanceExpression {
  frame?: number;
  t?: number;
  startFrame?: number;
  value?: PerformanceExpression;
  expression?: PerformanceExpression | string;
  endFrame?: number;
  end?: number;
  durationFrames?: number;
  duration?: number;
  ease?: Ease;
  [key: string]: unknown;
}

export interface PerformanceGesture {
  name?: string;
  phase?: string;
  [key: string]: unknown;
}

export interface PerformanceGestureKey {
  frame?: number;
  t?: number;
  at?: number;
  startFrame?: number;
  value?: PerformanceGesture;
  gesture?: PerformanceGesture | string;
  name?: string;
  endFrame?: number;
  end?: number;
  durationFrames?: number;
  duration?: number;
  [key: string]: unknown;
}

export type PerformanceTrackKind =
  | "motor" | "bone" | "transform" | "expression" | "gaze" | "movement" | "binding" | "speech"
  | "object" | "camera" | "vfx" | "sfx" | "lifecycle";

export interface PerformanceTrackEvent {
  frame?: number;
  t?: number;
  at?: number;
  endFrame?: number;
  end?: number;
  durationFrames?: number;
  duration?: number;
  ease?: Ease;
  [key: string]: unknown;
}

export interface PerformanceGenericTrack {
  kind: PerformanceTrackKind;
  subject?: string;
  target?: string;
  events: PerformanceTrackEvent[];
}

export interface PerformancePositionKey {
  frame?: number;
  t?: number;
  at?: [number, number];
  x?: number;
  y?: number;
  to?: [number, number];
  scale?: number;
  rotation?: number;
  flip?: boolean;
  ease?: Ease;
}

export interface PerformancePlacementKey {
  frame?: number;
  t?: number;
  placement: PerformancePlacement | SemanticPlacement | string;
  ease?: Ease;
  at?: [number, number];
  x?: number;
  y?: number;
}

export interface PerformanceVisual {
  src?: string;
  width?: number;
  height?: number;
  size?: [number, number];
  [key: string]: unknown;
}

export interface PerformanceActor {
  id: string;
  /** Declared figure skeleton (joints/parts/arm/waist) — see figure skeleton.json. */
  skeleton?: Skeleton;
  artwork?: FigureArtwork;
  placement?: PerformancePlacement | SemanticPlacement | string;
  semanticPlacement?: PerformancePlacement | SemanticPlacement | string;
  at?: [number, number];
  place?: PerformancePlacement | SemanticPlacement | string;
  anchors?: Record<string, [number, number]>;
  sockets?: Record<string, [number, number]>;
  expression?: PerformanceExpression;
  expressionTrack?: PerformanceExpressionKey[];
  expressions?: PerformanceExpressionKey[];
  gestureTrack?: PerformanceGestureKey[];
  gestures?: PerformanceGestureKey[];
  positionTrack?: PerformancePositionKey[];
  placementTrack?: PerformancePlacementKey[];
  constraints?: PerformanceConstraint[];
  z?: number;
  present?: boolean;
  pose?: string;
  presentTrack?: PerformancePresenceKey[];
  poseTrack?: PerformanceStateKey[];
  asset?: string;
  src?: string;
  visual?: PerformanceVisual;
  width?: number;
  height?: number;
  tracks?: PerformanceGenericTrack[];
}

export interface PerformancePresenceKey {
  frame?: number;
  t?: number;
  present: boolean;
}

export interface PerformanceStateKey {
  frame?: number;
  t?: number;
  value: string;
}

export interface PerformanceConstraint {
  type?: string;
  actor?: string;
  actorId?: string;
  holder?: string;
  prop?: string;
  object?: string;
  hand?: string;
  socket?: string;
  offset?: [number, number];
  startFrame?: number;
  endFrame?: number;
  start?: number;
  end?: number;
  durationFrames?: number;
  duration?: number;
  continuous?: boolean;
  [key: string]: unknown;
}

export interface PerformancePropBinding {
  actor?: string;
  actorId?: string;
  holder?: string;
  hand?: string;
  socket?: string;
  prop?: string;
  object?: string;
  offset?: [number, number];
  startFrame?: number;
  endFrame?: number;
  start?: number;
  end?: number;
  durationFrames?: number;
  duration?: number;
}

export interface PerformanceProp {
  id: string;
  label?: string;
  /** Art-space y of the prop's base line (bottom-center anchor). */
  base?: number;
  /** Declared support surfaces in art space (furniture). */
  supports?: Array<{name: string; x: [number, number]; y: number}>;
  /** Drawn-body bounds in art space — the physical object a hand must touch. */
  body?: [number, number, number, number];
  at?: [number, number];
  position?: [number, number];
  placement?: PerformancePlacement | SemanticPlacement | string;
  size?: [number, number];
  width?: number;
  height?: number;
  rotation?: number;
  scale?: number;
  z?: number;
  boundTo?: PerformancePropBinding;
  binding?: PerformancePropBinding;
  constraint?: PerformancePropBinding;
  bind?: PerformancePropBinding;
  src?: string;
  asset?: string;
  positionTrack?: PerformancePositionKey[];
  placementTrack?: PerformancePlacementKey[];
  tracks?: PerformanceGenericTrack[];
}

export interface PerformanceCameraKey {
  frame?: number;
  t?: number;
  at?: number;
  x?: number;
  y?: number;
  z?: number;
  rotation?: number;
  ease?: Ease;
}

export interface PerformanceCameraTrack {
  keys: PerformanceCameraKey[];
}

export interface PerformanceSubtitle {
  captionName?: string;
  id: string;
  startFrame?: number;
  endFrame?: number;
  start?: number;
  end?: number;
  durationFrames?: number;
  duration?: number;
  text: string;
}

export interface PerformanceVfx {
  id: string;
  type: string;
  startFrame?: number;
  endFrame?: number;
  start?: number;
  at?: number;
  end?: number;
  durationFrames?: number;
  duration?: number;
  color?: string;
  opacity?: number;
  text?: string;
  [key: string]: unknown;
}

export interface PerformanceAsset {
  id?: string;
  src?: string;
  path?: string;
  width?: number;
  height?: number;
  size?: [number, number];
  [key: string]: unknown;
}

/** Renderer-facing manifest. Its timebase applies to every timed field. */
export interface PerformanceManifestData {
  version?: number;
  video?: PerformanceVideo;
  duration?: number;
  durationInFrames?: number;
  total?: number;
  totalDuration?: number;
  timebase?: "frames" | "seconds";
  placements?: Record<string, PerformancePlacementValue>;
  marks?: Record<string, PerformancePlacementValue>;
  camera?: PerformanceCameraKey[] | PerformanceCameraTrack;
  cameraTrack?: PerformanceCameraKey[] | PerformanceCameraTrack;
  actors?: PerformanceActor[];
  props?: PerformanceProp[];
  objects?: PerformanceProp[];
  subtitles?: PerformanceSubtitle[];
  subtitleTrack?: PerformanceSubtitle[];
  captions?: PerformanceSubtitle[];
  vfx?: PerformanceVfx[];
  effects?: PerformanceVfx[];
  constraints?: PerformanceConstraint[];
  propConstraints?: PerformanceConstraint[];
  bindingConstraints?: PerformanceConstraint[];
  background?: string;
  /** Preloaded checked-in set artwork, keyed by compiled location instance. */
  locationScenes?: Record<string, string>;
  assets?: unknown;
  /** Optional renderer-neutral scene/track fields accepted from compiled output. */
  episode?: unknown;
  sceneTrack?: CompiledScene[];
  performanceTracks?: PerformanceTrack[];
  tracks?: PerformanceGenericTrack[];
}

/**
 * Both the direct renderer shape and the core compiler's actual output are
 * valid inputs. Compiler fields stay optional because the small direct shape
 * is useful for composition tests and previews.
 */
export type PerformanceManifest = PerformanceManifestData;

export interface NormalizedPerformanceManifest extends PerformanceManifestData {
  version: number;
  video: PerformanceVideo;
  timebase: "frames";
  durationInFrames: number;
  actors: PerformanceActor[];
  props: PerformanceProp[];
  subtitles: PerformanceSubtitle[];
  vfx: PerformanceVfx[];
  constraints: PerformanceConstraint[];
  camera?: PerformanceCameraKey[];
}

export interface EvaluatedExpression extends PerformanceExpression {
  name: string;
  smile: number;
  brow: number;
  eyeOpen: number;
  lipsPart: number;
  gaze: [number, number];
}

export interface EvaluatedGesture extends PerformanceGesture {
  progress: number;
}

export interface EvaluatedActor {
  id: string;
  x: number;
  y: number;
  scale: number;
  rotation: number;
  /**
   * Design-space point the body turns about (docs/8_MOTOR.md,
   * slice B). Present while a body hangs from a support's grip line; absent,
   * the body turns about its ground point (the div's bottom-centre).
   */
  grip?: [number, number];
  flip: boolean;
  z: number;
  present: boolean;
  pose?: string;
  expression: EvaluatedExpression;
  /** Present when the actor follows a baked motor trajectory (docs/8_MOTOR.md). */
  motor?: boolean;
  /** Torso lean in degrees from the motor (reaction + gait). */
  lean?: number;
  /** Walk cycle phase 0..1. */
  walk?: number;
  facing?: 1 | -1;
  /**
   * Presented body orientation (docs/8_MOTOR.md §45-degree facing):
   * "front" is the full camera-facing figure; the four diagonals render the
   * quarter-front / back views so characters can face each other naturally.
   * Left/right selects the mirror. Absent = "front".
   */
  orientation?: "front" | "back" | "left" | "right" | "front-left" | "front-right" | "back-left" | "back-right";
  /** World-space hand position while reaching/exerting. */
  reach?: [number, number];
  reachInfluence?: number;
  chin?: boolean;
  gripDepth?: "front" | "behind"; gripDepthL?: "front" | "behind";
  /** Declared figure skeleton (threaded to the renderer for FK painting). */
  skeleton?: Skeleton;
  artwork?: FigureArtwork;
  /** Speech cue timebase; carried for asset-native visemes. */
  fps?: number;
  /** Hand circle radius in stage px (skeleton-derived). */
  handRadius?: number;
  /** Motor-driven waist pitch in degrees (0 = upright). */
  waist?: number;
  /** Motor-driven crouch 0..1 (knees bend, hip drops). */
  crouch?: number;
  skeletonPose?:SkeletonPose;
  worldFootTargets?:{l:[number,number];r:[number,number]};
  footSupport?:{l:boolean;r:boolean};
  /** The prop currently bound to this actor's hand (motor bake, I4). */
  holds?: string;
  /** The prop bound to this actor's OFF hand (motor bake, R7). */
  holdsL?: string;
  /** The off hand's world point while it holds or reaches (motor bake, R7). */
  reachLeft?: [number, number];
  contact?: boolean;
  gesture?: EvaluatedGesture;
  anchors: Record<string, [number, number]>;
  src?: string;
  width?: number;
  height?: number;
  /** All authored procedure channels, retained for renderer-neutral consumers. */
  tracks: EvaluatedTrack[];
}

export interface EvaluatedTrack extends PerformanceGenericTrack {
  events: EvaluatedTrackEvent[];
}

export interface EvaluatedTrackEvent extends PerformanceTrackEvent {
  progress: number;
  active: boolean;
}

export interface EvaluatedProp {
  flightAngle?: number;
  returnMark?: {x:number; y:number; age:number};
  tea?: {level:number; steam:number; stream?:[number,number]};
  id: string;
  /** Art-space y of the base line (bottom-center anchor; default = art bottom). */
  base?: number;
  /** Drawn-body bounds in art space (grab/contact box). */
  body?: [number, number, number, number];
  label?: string;
  x: number;
  y: number;
  rotation: number;
  scale: number;
  z: number;
  size: [number, number];
  src?: string;
  /** Marks written onto this prop so far by `prop.mark`; absent when none. */
  marks?: number;
  checkIn?: "daily" | "perSecond";
  tracks: EvaluatedTrack[];
}

export interface EvaluatedCamera {
  x: number;
  y: number;
  z: number;
  rotation: number;
}

export interface EvaluatedVfx extends PerformanceVfx {
  progress: number;
}

export interface PerformanceFrameState {
  frame: number;
  camera: EvaluatedCamera;
  actors: EvaluatedActor[];
  props: EvaluatedProp[];
  subtitles: PerformanceSubtitle[];
  vfx: EvaluatedVfx[];
  tracks: EvaluatedTrack[];
}

export type { CompiledEpisode, CompiledScene, PerformanceEvent, PerformanceTrack };
