import {dialogueExpressions, inlineSpeed, inlineSpeech, interruptionId} from "../invocation/dialogue";
import {scanInlineGroups} from "../schemas/narrowEpisode";
import {isThermosArt,stagedGrip,thermosSolid,transformSolid} from "../motor/propGeometry";
import {projectPropAim,resolvePropPlacement} from "./propAim";
import {
  type NarrowEpisode,
  type ProcedureCall,
  type Scalar,
} from "../schemas/narrowEpisode";
import {loadNarrowEpisode} from "../narrowEpisode/load";
import {buildScope, calleeOf, evaluateExpression, runInvocationSync, splitExpressions} from "../invocation/runner";
import type {Invocation, LoadedPlugin, World} from "../invocation/types";
import {facePlacedObjects, stageScene, type StageRect, type StagingResult} from "../staging";
import {landingFrame} from "./landingFrame";
import {bakeSceneMotor} from "../motor";
import {assertCapabilityImplemented} from "./capabilities";
import type {Skeleton, NormalizedSetLayer, NormalizedSetWorld, Projectile} from "../schemas/libraryMeta";
import {FIGURE_VIEWS, type FigureArtwork, type FigureView} from "../schemas/figureArtwork";

export type CompilerAssetKind = "actor" | "voice" | "location" | "object";

export interface AssetResolveContext {
  kind: CompilerAssetKind;
  instance: string;
  sceneId?: string;
}

export interface AssetResolveRequest extends AssetResolveContext { ref: string; }
export type AssetResolver = (ref: string, context: AssetResolveContext) => unknown | Promise<unknown>;

export interface RegistryLocals {
  actors: Record<string, any>;
  objects: Record<string, any>;
}

export interface RegistryProcedureCall {
  subject: string;
  id: string;
  path: string;
  args: Scalar[];
  kwargs: Record<string, Scalar>;
}

/** The compiler talks to the registry through typed seams only. */
export interface EpisodeRegistry {
  resolveAsset?: AssetResolver;
  resolve?: (request: AssetResolveRequest) => unknown | Promise<unknown>;
  assets?: Readonly<Record<string, unknown>>;
}

export interface ProcedureResolveContext {
  sceneId: string;
  subject: string;
  source: "inline";
  start: number;
  call: ProcedureCall;
  episode: NarrowEpisode;
}

export interface ProcedureResolution {
  durationSec?: number;
  kind?: "timed" | "state" | "speech";
  timing?: {defaultDuration?: number; scalable?: boolean};
  markers?: Readonly<Record<string, number>>;
  events?: readonly ProcedureMarker[];
  performance?: unknown;
  tracks?: readonly ProcedureTrack[];
  actorState?: Partial<ActorState>;
}

export interface ProcedureTrack { kind: string; target?: string; events: readonly Record<string, unknown>[]; }

export interface ProcedureMarker { name: string; at: number; }

export type ProcedureResolver =
  | ((call: ProcedureCall, context: ProcedureResolveContext) => ProcedureResolution | Promise<ProcedureResolution>)
  | {
      resolve?: (call: ProcedureCall, context: ProcedureResolveContext) => ProcedureResolution | Promise<ProcedureResolution>;
      resolveProcedure?: (call: ProcedureCall, context: ProcedureResolveContext) => ProcedureResolution | Promise<ProcedureResolution>;
      [name: string]: unknown;
    };

export interface SpeechTimingRequest {
  sceneId: string;
  statementIndex: number;
  lineId: string;
  actor: string;
  voice: string;
  language: string;
  text: string;
  sourceText: string;
  inlineTokens: readonly string[];
  speed: number;
}

export interface SpeechBoundary {
  kind?: "word" | "character";
  text?: string;
  startSec: number;
  endSec?: number;
  startChar?: number;
  endChar?: number;
}

export interface SpeechTiming {
  durationSec: number;
  markers?: Readonly<Record<string, number>>;
  inline?: Readonly<Record<string, number>>;
  events?: readonly {token?: string; name?: string; start?: number; startSec?: number}[];
  boundaries?: readonly SpeechBoundary[];
}

export type SpeechTimingProvider =
  | ((request: SpeechTimingRequest) => SpeechTiming | Promise<SpeechTiming>)
  | {
      getTiming?: (request: SpeechTimingRequest) => SpeechTiming | Promise<SpeechTiming>;
      resolve?: (request: SpeechTimingRequest) => SpeechTiming | Promise<SpeechTiming>;
      measure?: (request: SpeechTimingRequest) => SpeechTiming | Promise<SpeechTiming>;
      [name: string]: unknown;
    };

export interface CompileEpisodeOptions {
  registry: EpisodeRegistry | AssetResolver;
  /** Loaded category plugins; brace expressions evaluate against their namespaces. */
  plugins: LoadedPlugin[];
  speechTimingProvider?: SpeechTimingProvider;
  speechTiming?: SpeechTimingProvider;
  voiceSpeed?: number;
}

export interface ResolvedAsset { instance: string; ref: string; resolved: unknown; }

export interface CompiledAssets {
  actors: Record<string, {use: ResolvedAsset; voice: ResolvedAsset}>;
  locations: Record<string, ResolvedAsset>;
  objects: Record<string, ResolvedAsset>;
}

export interface ActorState {
  present: boolean;
  pose: string;
  placement?: unknown;
  face?: string;
  gaze?: string;
  voice?: string;
  heldProps: string[];
}

export type PropStatus = "loose" | "held" | "supported";

export interface PropState {
  status: PropStatus;
  placement?: unknown;
  holder?: string;
  support?: string;
  state?: string;
}

export interface EpisodeState {
  actors: Record<string, ActorState>;
  props: Record<string, PropState>;
}

export interface SpeechPerformanceEvent {
  captionStart?: number;
  kind: "speech";
  subject: string;
  start: number;
  end: number;
  text: string;
  speed: number;
  boundaries?: readonly SpeechBoundary[];
  /** Rhubarb viseme cues, scene-absolute seconds (docs/8_MOTOR.md). */
  mouth?: ReadonlyArray<{start: number; end: number; viseme: string}>;
  interruption?: true;
}

export interface CallPerformanceEvent {
  kind: "call";
  subject: string;
  start: number;
  end: number;
  call: ProcedureCall;
  source: "inline";
  concurrent?: boolean;
  performance?: unknown;
  tracks?: readonly unknown[];
}

export type PerformanceEvent = SpeechPerformanceEvent | CallPerformanceEvent;
export interface PerformanceTrack { subject: string; captionName?: string; kind: "actor" | "world"; events: PerformanceEvent[]; }

export interface BindingConstraint {
  object: string;
  holder: string;
  start: number;
  end: number;
  sceneId: string;
  continuous: true;
}

export interface CompiledScene {
  id: string;
  index: number;
  location: string;
  layout: string;
  start: number;
  end: number;
  duration: number;
  staging: StagingResult;
  /** Declared world of the scene's location, normalized (absent for legacy sets). */
  setLayers?: ReadonlyArray<NormalizedSetLayer>;
  safeArea?: StageRect;
  supportSurfaces?: ReadonlyArray<{name: string; x: readonly [number, number]; y: number}>;
  /** Intrinsic coordinateSpace extents of the set art (SVG viewBox). */
  setViewBox?: readonly [number, number];
  initial: EpisodeState;
  final: EpisodeState;
  performanceTracks: PerformanceTrack[];
  activeBindingConstraints: BindingConstraint[];
  motor?: ReturnType<typeof bakeSceneMotor>;
}

export interface CompiledEpisode {
  episode: NarrowEpisode["episode"];
  assets: CompiledAssets;
  sceneTrack: CompiledScene[];
  performanceTracks: PerformanceTrack[];
  bindingConstraints: BindingConstraint[];
  totalDuration: number;
}

interface ParsedGroup { expressions: string[]; raw: string; }
interface SpeechLine {
  start: number;
  end: number;
  text: string;
  timing: SpeechTiming;
  tokens: string[];
}
interface ValidatedCall {
  call: ProcedureCall;
  procedure?: Record<string, unknown>;
  kwargs: Record<string, Scalar>;
}
interface PendingCall {
  event: CallPerformanceEvent;
  resolution: ProcedureResolution;
  sequence: number;
  blocking: boolean;
}
interface OpenSpan { key: string; pending: PendingCall; sceneId: string; }
interface MutableState { actors: Map<string, ActorState>; props: Map<string, PropState>; }
interface CompileContext {
  episode: NarrowEpisode;
  options: CompileEpisodeOptions & {speechTimingProvider: SpeechTimingProvider};
  assets: CompiledAssets;
  assetCache: Map<string, ResolvedAsset>;
  plugins: LoadedPlugin[];
  scope: Record<string, unknown>;
}

const WORLD_SUBJECTS = new Set(["camera", "effect", "sound", "music"]);
const STATE_NAMESPACES = new Set(["emotion", "gaze", "voice", "prop"]);
const SILENT_BEAT_SEC = 0.55;
const DEFAULT_VOICE_SPEED = 1;
const LOGICAL_STAGE = {width: 1, height: 1} as const;

/** Compile NarrowEpisode source into deterministic renderer-neutral IR. */
export async function compileEpisode(yamlPath: string, options: CompileEpisodeOptions): Promise<CompiledEpisode> {
  const episode = await loadNarrowEpisode(yamlPath);
  const speechTimingProvider = options.speechTimingProvider ?? options.speechTiming;
  if (!speechTimingProvider) throw new Error("compileEpisode: speech timing provider is required");
  if (!options.plugins?.length) throw new Error("compileEpisode: loaded plugins are required");

  const scope = buildScope(
    Object.fromEntries([...Object.keys(episode.actors), ...Object.keys(episode.objects)].map((name) => [name, {id: name}])),
    options.plugins,
  );
  const context: CompileContext = {
    episode,
    options: {...options, speechTimingProvider},
    plugins: options.plugins,
    scope,
    assets: {actors: {}, locations: {}, objects: {}},
    assetCache: new Map(),
  };
  await resolveAssets(context);
  assertDeclaredCapabilities(context);

  const state = initialState(episode);
  const scenes: CompiledScene[] = [];
  const constraints: BindingConstraint[] = [];
  let sceneStart = 0;
  let sequence = 0;

  for (const [index, scene] of episode.scenes.entries()) {
    const locationWorld = setWorldFor(context, scene.location);
    const locationSupports = setSupportSurfacesStagePx(locationWorld, context, scene.location);
    const floor = locationWorld?.supports.find(surface => surface.actorScale !== undefined);
    const layout = stageScene({
      location: {id: scene.location, ...(floor ? {standing: {...floor, actorScale: floor.actorScale!}} : {}), ...(locationWorld?.safeArea ? {safeActorArea: locationWorld.safeArea} : {})},
      actors: scene.actors,
      objects: Object.fromEntries(Object.entries(scene.objects).map(([id, placement]) => [id, relationFor(placement)])),
    }, LOGICAL_STAGE);
    resolveSupportSurfaces(layout, scene.objects, context, scene.location);
    const staging = facePlacedObjects(layout, scene.actors);
    const initial = snapshotState(state, episode);
    const compiled = await compileScene(scene, sceneStart, context, sequence);
    resolveGazeGeometry(compiled.calls, staging);
    sequence = compiled.nextSequence;
    applyLifecycle(compiled.calls, state);
    constraints.push(...compiled.constraints);
    const duration = round(Math.max(0, compiled.cursor - sceneStart, ...compiled.calls.map((item) => item.event.end - sceneStart)));
    const end = round(sceneStart + duration);
    const final = snapshotState(state, episode);
    const sceneTracks = buildTracks(compiled.events, episode);
    warnOrientationCollisions(scene.id, sceneTracks);
    scenes.push({
      id: scene.id,
      index,
      location: scene.location,
      layout: scene.location,
      start: sceneStart,
      end,
      duration,
      staging,
      initial,
      final,
      ...(locationWorld ? {
        setLayers: locationWorld.layers,
        ...(locationWorld.safeArea ? {safeArea: locationWorld.safeArea} : {}),
        supportSurfaces: locationWorld.supports,
        setViewBox: [locationWorld.coordinateSpace.width, locationWorld.coordinateSpace.height],
      } : {}),
      performanceTracks: sceneTracks,
      activeBindingConstraints: constraints.filter((item) => item.start < end && item.end > sceneStart),
      motor: bakeSceneMotor({
        durationSec: duration,
        startSec: sceneStart,
        supports: [...locationSupports, ...propHangingSupports(staging, context)].map((surface) => ({
          x0: surface.x[0], x1: surface.x[1], y: surface.y, name: surface.name,
          ...("owner" in surface ? {owner: String(surface.owner)} : {}),
          ...(surface.kind ? {kind: surface.kind} : {}),
          ...(surface.grip ? {grip: {oblique:surface.grip.oblique, x0: surface.grip.x[0], x1: surface.grip.x[1], y: surface.grip.y}} : {}),
          ...(surface.rotationLimit ? {rotationLimit: surface.rotationLimit} : {}),
        })),
        actors: Object.fromEntries(Object.entries(staging.actors).map(([id, staged]) => {
          const resolved = context.assets.actors[id]?.use.resolved as {skeleton?: Skeleton;artwork?:FigureArtwork} | undefined;
          const skeletonViews = resolved?.artwork ? Object.fromEntries(FIGURE_VIEWS.map(view=>[view,resolved.artwork!.views[view].skeleton])) as Record<FigureView,Skeleton> : undefined;
          // A figure drawn from the legacy puppet parts has no articulated
          // posture: the motor can still move a prop along its pickup path, so
          // the object lifts while the figure never bends — a magic lift. Say so
          // where the author will see it (check/make) instead of shipping it.
          if (!skeletonViews) {
            const script = JSON.stringify(scene.script);
            const contact = /prop\.(?:pickup|handover|putdown|release|place)|action\.unroll/.test(script);
            if (contact) {
              process.stderr.write(`compileEpisode: warning: scene ${scene.id} actor ${id} uses a legacy puppet figure with no artwork views, but the script performs a contact procedure; the prop will move while the figure cannot bend. Use a native artwork figure (library/figure/<name>/artwork.json).\n`);
            }
          }
          return [id, {at: staged.at, facing: staged.facing === -1 ? -1 : 1, scale: staged.scale ?? 1, skeleton: resolved?.skeleton, skeletonViews}];
        })),
        objects: Object.fromEntries(Object.entries(staging.objects).map(([id, staged]) => {
          const declared = (context.assets.objects[id]?.resolved as {placement?: {base?: number; size?: [number, number]; body?: [number, number, number, number]; aim?: [number, number]; grip?: {at:[number,number];radius:number;depth:"front"|"behind"}; projectile?: Projectile}} | undefined)?.placement;
          // An episode may pin the anchor it was built against (`anchor`, #910).
          // The record lives with the episode, not in the shared asset: the
          // library keeps one declaration per prop and a rendition keeps its own.
          const placement = resolvePropPlacement(declared, episode.objects[id]?.anchor);
          const scale = staged.scale ?? 1;
          // The CONTACT box: the drawn body a hand must overlap (#910 keeps it
          // contact-only — nothing aims with it any more).
          const projectBox = ([x0,y0,x1,y1]: [number,number,number,number]) => {
            const base = placement?.base ?? 160;
            return {
              a: [(x0 - 100) * scale, (y0 - base) * scale] as [number,number],
              b: [(x1 - 100) * scale, (y1 - base) * scale] as [number,number],
            };
          };
          const touchBox = placement?.body && projectBox(placement.body);
          const zone = placement?.projectile?.strikeBody;
          const strikeBox = zone && projectBox(zone);
          // The AIM/ANCHOR, a separate declaration: where a hand is sent and
          // where a drive hand aims. Declared `aim` is an art-space point
          // projected exactly like `grip.at`; undeclared, it is the centre of
          // the prop's own drawn frame — NOT the body box's centre, so a prop
          // can be aimed at without declaring (or inheriting) a contact box.
          const aim = projectPropAim(placement, scale);
          const grip=placement?.grip ? stagedGrip(placement.grip,placement.base??160,scale) : undefined;
          // The prop is drawn at its staged scale about its base anchor, so the
          // motor's solid must be scaled the same way: otherwise a placed prop
          // rests (4 - 4*scale) px off the surface it is drawn against.
          const solid=isThermosArt(id) ? transformSolid(thermosSolid,placement?.size??[200,160],placement?.base??160,scale) : undefined;
          // Declared flight physics reach the motor as data: the motor owns how
          // a projectile moves, the manifest owns how it is struck (E1).
          // A `held-by(actor[, hand])` placement starts the prop in that hand:
          // the motor owns the hold from frame 0 (R7).
          const heldBy = staged.relation === "held-by" && staged.target
            ? {actor: staged.target, ...(staged.hand === "left" ? {hand: "hand_l" as const} : {})}
            : undefined;
          return [id, {art:episode.objects[id]?.use, at: staged.at, size: placement?.size, scale, touchBox, strikeBox, aim, grip, solid, projectile: placement?.projectile, ...(heldBy ? {heldBy} : {})}];
        })),
        tracks: sceneTracks as never,
      }),
    });
    resolveMotorSounds(scenes[scenes.length - 1]!);
    sceneStart = end;
  }

  return {
    episode: episode.episode,
    assets: context.assets,
    sceneTrack: scenes,
    performanceTracks: buildTracks(scenes.flatMap((scene) => scene.performanceTracks.flatMap((track) => track.events)), episode),
    bindingConstraints: constraints.map((item) => ({...item, start: round(item.start), end: round(item.end)})),
    totalDuration: round(sceneStart),
  };
}

async function resolveAssets(context: CompileContext): Promise<void> {
  const {episode} = context;
  for (const [instance, declaration] of Object.entries(episode.actors)) {
    context.assets.actors[instance] = {
      use: await resolveAsset(context, declaration.use, {kind: "actor", instance}),
      voice: await resolveAsset(context, declaration.voice, {kind: "voice", instance}),
    };
  }
  for (const [instance, declaration] of Object.entries(episode.locations)) {
    context.assets.locations[instance] = await resolveAsset(context, declaration.use, {kind: "location", instance});
  }
  for (const [instance, declaration] of Object.entries(episode.objects)) {
    context.assets.objects[instance] = await resolveAsset(context, declaration.use, {kind: "object", instance});
  }
}

/**
 * Fail loud for every capability kind the episode's own declarations ask of
 * the engine, before a scene is compiled. Zod admits `support.kind: "hanging"`
 * and `prop.kind: "projectile"` as data; only this call decides whether the
 * motor can act on them, so a kind no slice implements is a compile error
 * naming its owner instead of a manifest whose motor silently ignores it (the
 * defect E1 opened with: a projectile compiled and nothing moved).
 */
function assertDeclaredCapabilities(context: CompileContext): void {
  /** One declaration's `kind`, whatever shape carries it: a prop placement, a
   *  prop's own support surface, a world support, or a legacy set support. */
  const checkKind = (surface: {name?: string; kind?: string} | undefined, where: string): void => {
    if (surface?.kind !== undefined) assertCapabilityImplemented("support", surface.kind, `${where} support "${surface.name ?? "?"}"`);
  };
  for (const asset of Object.values(context.assets.objects)) {
    const payload = asset.resolved as {placement?: {kind?: string; supports?: ReadonlyArray<{name?: string; kind?: string}>}} | undefined;
    const placement = payload?.placement;
    if (!placement) continue;
    const where = `object ${asset.instance} (${asset.ref})`;
    if (placement.kind !== undefined) assertCapabilityImplemented("prop", placement.kind, where);
    for (const surface of placement.supports ?? []) checkKind(surface, where);
  }
  for (const asset of Object.values(context.assets.locations)) {
    const payload = asset.resolved as {
      world?: {supports?: ReadonlyArray<{name?: string; kind?: string}>};
      supports?: ReadonlyArray<{name?: string; kind?: string}>;
    } | undefined;
    const where = `location ${asset.instance} (${asset.ref})`;
    for (const surface of [...(payload?.world?.supports ?? []), ...(payload?.supports ?? [])]) checkKind(surface, where);
  }
}

async function resolveAsset(context: CompileContext, ref: string, resolveContext: AssetResolveContext): Promise<ResolvedAsset> {
  const cacheKey = `${resolveContext.kind}:${ref}`;
  const cached = context.assetCache.get(cacheKey);
  if (cached) return cached;
  const registry = context.options.registry;
  let resolved: unknown;
  if (typeof registry === "function") resolved = await registry(ref, resolveContext);
  else if (registry.resolveAsset) resolved = await registry.resolveAsset(ref, resolveContext);
  else if (registry.resolve) resolved = await registry.resolve({...resolveContext, ref});
  else if (registry.assets && Object.prototype.hasOwnProperty.call(registry.assets, ref)) resolved = registry.assets[ref];
  if (resolved === undefined) throw new Error(`compileEpisode: registry could not resolve ${resolveContext.kind} asset ${ref} (${resolveContext.instance})`);
  const asset = {instance: resolveContext.instance, ref, resolved};
  context.assetCache.set(cacheKey, asset);
  return asset;
}

async function compileScene(
  scene: NarrowEpisode["scenes"][number],
  sceneStart: number,
  context: CompileContext,
  firstSequence: number,
): Promise<{cursor: number; calls: PendingCall[]; events: PerformanceEvent[]; constraints: BindingConstraint[]; nextSequence: number}> {
  let cursor = sceneStart;
  let voiceSpeed = context.options.voiceSpeed ?? DEFAULT_VOICE_SPEED;
  let sequence = firstSequence;
  const calls: PendingCall[] = [];
  const events: PerformanceEvent[] = [];
  const constraints: BindingConstraint[] = [];

  for (const [statementIndex, statement] of scene.script.entries()) {
    const [speaker, source] = Object.entries(statement)[0]!;
    if (!scene.actors[speaker]) throw new Error(`compileEpisode: script actor ${speaker} is not declared in scene ${scene.id}`);
    let chunkIndex = 0;
    let interruptionIndex = 0;
    let lastSpeech: SpeechLine | undefined;
    for (const chunk of splitDialogue(source)) {
      if ("text" in chunk) {
        const text = chunk.text;
        if (text.length === 0) continue;
        if (isSilent(text)) {
          cursor = round(cursor + [...text].filter((char) => char === "…").length * SILENT_BEAT_SEC);
        } else {
          const timing = await resolveSpeechTiming(context.options.speechTimingProvider, {
            sceneId: scene.id,
            statementIndex,
            lineId: `${scene.id}.${statementIndex}.${chunkIndex}`,
            actor: speaker,
            voice: context.assets.actors[speaker]!.voice.ref,
            language: context.episode.episode.language,
            text,
            sourceText: source,
            inlineTokens: splitDialogue(source).filter((item): item is ParsedGroup => "expressions" in item).flatMap((item) => item.expressions),
            speed: voiceSpeed,
          });
          const start = round(cursor);
          const end = round(start + timing.durationSec);
          events.push({kind: "speech", subject: speaker, start, end, text, speed: voiceSpeed, ...(timing.boundaries ? {boundaries: timing.boundaries} : {})});
          lastSpeech = {start, end, text, timing, tokens: splitDialogue(source).flatMap((item) => "expressions" in item ? item.expressions : [])};
          cursor = end;
        }
        chunkIndex++;
        continue;
      }

      const group = chunk as ParsedGroup;
      const groupStart = lastSpeech ? round(Math.min(lastSpeech.end, cursor)) : round(cursor);
      let groupEnd = groupStart;
      const groupCalls: PendingCall[] = [];
      for (const expression of group.expressions) {
        const say = inlineSpeech(expression);
        if (say) {
          if (say.subject !== speaker) throw new Error(`compileEpisode: actor.say subject must be the statement actor in scene ${scene.id}`);
          const lineId = interruptionId(`${scene.id}.${statementIndex}`, interruptionIndex++);
          const speech = await compileInterruption(say.text, expression, lineId, speaker, scene, statementIndex, context, groupStart, voiceSpeed);
          events.push(speech);
          groupEnd = Math.max(groupEnd, speech.end);
          continue;
        }
        const speed = inlineSpeed(expression);
        if (speed !== undefined) {
          voiceSpeed = speed;
          continue;
        }
        const pending = await makeCall(evaluateCall(context, expression), scene, lastSpeech, groupStart, sequence++, context, group.expressions.length > 1);
        if (!pending) continue;
        groupCalls.push(pending);
        calls.push(pending);
        events.push(pending.event);
        constraints.push(...bindingConstraints(pending, scene.id));
        if (pending.blocking) groupEnd = Math.max(groupEnd, pending.event.end);
      }
      if (!lastSpeech) cursor = round(groupEnd);
    }
  }
  return {cursor, calls, events, constraints, nextSequence: sequence};
}

function splitDialogue(source: string): Array<{text: string} | ParsedGroup> {
  const result: Array<{text: string} | ParsedGroup> = [];
  let cursor = 0;
  const groups = scanInlineGroups(source);
  if (!groups) throw new Error("compileEpisode: unbalanced or nested brace group");
  for (const {start, end, raw} of groups) {
    result.push({text: source.slice(cursor, start)});
    let expressions: string[];
    try {
      // Override groups (...call(args), key: value) stay one expression.
      expressions = dialogueExpressions(raw);
    } catch (error) {
      throw new Error(`compileEpisode: invalid procedure group: ${raw} — ${(error as Error).message}`);
    }
    result.push({expressions, raw});
    cursor = end;
  }
  result.push({text: source.slice(cursor)});
  return result;
}

/** Static call metadata for the compiler and occurrence audit. Never execute a plugin here. */
export function describeInvocation(expression: string) {
  const trimmed = expression.trim();
  // Override form: {...category.terminal(args), durationSec: 1.2, mode: "nonblock"}
  // (the braces may be omitted inside a brace group). It evaluates as a real
  // JS object spread; the callee is the first spread part.
  let calleeSource = trimmed;
  let evalSource = trimmed;
  if (trimmed.startsWith("...")) {
    evalSource = `{${trimmed}}`;
    calleeSource = splitExpressions(trimmed).map((part) => part.replace(/^\.\.\.\s*/, ""))[0]!;
  } else if (trimmed.startsWith("{") && trimmed.endsWith("}")) {
    if (!/^\.\.\./.test(trimmed.slice(1, -1).trim())) {
      throw new Error(`compileEpisode: override expressions must start with "...": ${trimmed}`);
    }
    calleeSource = splitExpressions(trimmed.slice(1, -1)).map((part) => part.replace(/^\.\.\.\s*/, ""))[0]!;
  }
  const callee = calleeOf(calleeSource);
  const segments = callee.split(".");
  if (segments.length !== 2) throw new Error(`compileEpisode: call must be category.terminal(...): ${expression}`);
  const [namespace, terminal] = segments as [string, string];
  const call = shimCall(calleeSource, namespace, terminal);
  call.raw = trimmed;
  return {call, evalSource, calleeSource};
}

/**
 * Evaluate one brace expression to an invocation descriptor plus the shim
 * ProcedureCall metadata downstream staging consumes (subject, namespace,
 * terminal, simple args).
 */
function evaluateCall(context: CompileContext, expression: string): {descriptor: Invocation; call: ProcedureCall; declaredSec?: number} {
  const {call, evalSource, calleeSource} = describeInvocation(expression);
  const {namespace, terminal} = call;
  assertCapabilityImplemented("intent", terminal, calleeSource);
  const plugin = context.plugins.find((candidate) => candidate.category === namespace);
  if (!plugin) throw new Error(`compileEpisode: unknown plugin category "${namespace}" in ${expression}`);
  const evaluated = evaluateExpression(evalSource, context.scope);
  if (!isRecord(evaluated) || typeof (evaluated as {run?: unknown}).run !== "function") {
    throw new Error(`compileEpisode: ${expression} did not return an invocation descriptor`);
  }
  // When the call site overrides durationSec, keep the factory-declared value
  // for body validation (declaredSec) while the scheduler uses the override.
  let declaredSec: number | undefined;
  if (evaluated !== null && typeof evaluated === "object" && evalSource !== calleeSource) {
    const base = evaluateExpression(calleeSource, context.scope);
    if (isRecord(base) && base.durationSec !== (evaluated as {durationSec?: unknown}).durationSec) {
      declaredSec = typeof base.durationSec === "number" ? base.durationSec : undefined;
    }
  }
  return {descriptor: evaluated as unknown as Invocation, call, declaredSec};
}

const ACTOR_NAMESPACES = new Set(["action", "emotion", "gaze", "movement", "voice", "prop", "pose"]);
const SIMPLE_ARG = /^(?:[A-Za-z_$][\w$]*|-?(?:\d+(?:\.\d*)?|\.\d+)|true|false|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')$/;

function shimCall(expression: string, namespace: string, terminal: string): ProcedureCall {
  const args: Scalar[] = [];
  const match = expression.trim().match(/^[A-Za-z_$][\w$]*(?:\.[A-Za-z_$][\w$]*)*\(([\s\S]*)\)$/);
  const argText = match ? match[1]!.trim() : "";
  const parts = argText ? splitExpressions(argText) : [];
  // Read each argument on its own. A single options object used to fail a
  // WHOLE-LIST test (`parts.every(SIMPLE_ARG)`) and blank EVERY positional at
  // once, so `action.mark(apprentice, ledger, {count: 4})` compiled as
  // subject="action", args=[] — no actor, no target. bakeSceneMotor then found
  // zero intents and returned undefined (motor/index.ts:2761), which is why a
  // counted call never moved anybody.
  //
  // An options object is not a positional scalar: the call descriptor is
  // already evaluated from source (evaluateCall/evaluateExpression), and a
  // procedure that declares modifiers has them validated by the asset registry.
  // Skipping it here loses nothing and keeps the positionals around it.
  for (const part of parts) {
    if (!SIMPLE_ARG.test(part)) continue;
    if (/^-?(?:\d+(?:\.\d*)?|\.\d+)$/.test(part)) args.push({kind: "number", value: Number(part)});
    else if (part === "true" || part === "false") args.push({kind: "boolean", value: part === "true"});
    else if (/^["']/.test(part)) args.push({kind: "string", value: part.slice(1, -1)});
    else args.push({kind: "ref", value: part});
  }
  let subject = namespace;
  if (ACTOR_NAMESPACES.has(namespace)) {
    const firstRef = args.findIndex((arg) => arg.kind === "ref");
    if (firstRef >= 0) {
      subject = (args[firstRef] as {value: string}).value;
      args.splice(firstRef, 1);
    }
  }
  return {raw: expression.trim(), subject, namespace: namespace as ProcedureCall["namespace"], terminal, path: `${namespace}.${terminal}`, args, kwargs: {}};
}

async function makeCall(
  evaluated: {descriptor: Invocation; call: ProcedureCall; declaredSec?: number},
  scene: NarrowEpisode["scenes"][number],
  lastSpeech: SpeechLine | undefined,
  groupStart: number,
  sequence: number,
  context: CompileContext,
  concurrent: boolean,
): Promise<PendingCall | undefined> {
  void scene;
  const {descriptor, call, declaredSec} = evaluated;
  const start = lastSpeech ? speechMarker(lastSpeech, call, context.episode.episode.id) : groupStart;
  const blocking = descriptor.mode !== "nonblock";
  if (blocking && (descriptor.durationSec === undefined || !(descriptor.durationSec >= 0))) {
    throw new Error(`compileEpisode: blocking call needs durationSec: ${call.raw}`);
  }
  const kind = STATE_NAMESPACES.has(call.namespace) ? "state" : "timed";
  const world: World = {canvas: {aspect: 16 / 9, tracks: []}, plugins: {}, frame: 0, seconds: 0, fps: 24, seed: 0};
  const {elapsedSec} = runInvocationSync(descriptor, world, {id: `${call.path}.${sequence}`, category: call.namespace, asset: call.terminal, declaredSec});
  const duration = descriptor.durationSec ?? elapsedSec;
  const tracks = world.canvas.tracks;
  stampActingShape(descriptor, tracks);
  const resolution = {
    durationSec: duration,
    performance: {kind: "procedure" as const, id: call.path, durationSec: duration, params: [], phases: [], body: [], expression: [], gaze: [], camera: [], vfx: [], audio: [], recipe: {tracks}},
    tracks,
  };
  const end = round(start + (kind === "state" ? 0 : duration));
  return {
    event: callEvent(call, start, end, concurrent, resolution),
    resolution,
    sequence,
    blocking: kind !== "state" && blocking,
  };
}

async function compileInterruption(
  text: string,
  expression: string,
  lineId: string,
  subject: string,
  scene: NarrowEpisode["scenes"][number],
  statementIndex: number,
  context: CompileContext,
  start: number,
  speed: number,
): Promise<SpeechPerformanceEvent> {
  const timing = await resolveSpeechTiming(context.options.speechTimingProvider, {
    sceneId: scene.id,
    statementIndex,
    lineId,
    actor: subject,
    voice: context.assets.actors[subject]!.voice.ref,
    language: context.episode.episode.language,
    text,
    sourceText: expression,
    inlineTokens: [expression],
    speed,
  });
  return {kind: "speech", subject, start: round(start), end: round(start + timing.durationSec), text, speed, ...(timing.boundaries ? {boundaries: timing.boundaries} : {}), interruption: true};
}

// Resolve subscriptions before flattening scenes. Motor beats are local to
// the scene while track offsets are relative to the originating call.
function resolveMotorSounds(scene: CompiledScene): void {
  for (const lane of scene.performanceTracks) for (const call of lane.events) {
    if (call.kind !== "call" || !call.tracks) continue;
    call.tracks = call.tracks.map(raw => {
      const track = raw as ProcedureTrack;
      if (track.kind !== "sfx" || !track.events?.some(item => typeof item.onStrike === "string" || typeof item.onDrop === "string")) return raw;
      return {...track, events: track.events.flatMap(item => {
        if (typeof item.onDrop === "string") {
          const {onDrop, ...sound} = item;
          const from = Math.ceil(round((call.start - scene.start) * 24));
          const frame = landingFrame(scene.motor, onDrop, from);
          return frame === undefined ? [] : [{...sound, at: round(scene.start + frame / 24 - call.start)}];
        }
        if (typeof item.onStrike !== "string") return [item];
        const {onStrike, ...sound} = item;
        return (scene.motor?.events ?? []).flatMap(beat => {
          const at = round(scene.start + beat.at - call.start);
          return beat.kind === "projectile.struck" && beat.prop === onStrike && at >= 0 ? [{...sound, at}] : [];
        });
      })};
    });
  }
}

/**
 * M5 acting shape (docs/7_DSL.md): the call-site modifiers
 * `anticipation` (s), `accent` (0..1) and `settle` (0..1) of an override group
 * (`{...action.point(a,b), accent: .6}`) become motor intent fields on the
 * beats that call emits. A value the procedure set itself wins, so the recipe
 * stays the owner of its default and absent stays 0 (the pre-M5 trajectory).
 */
function stampActingShape(descriptor: Invocation, tracks: World["canvas"]["tracks"]): void {
  const shape: Record<string, number> = {};
  for (const key of ["anticipation", "accent", "settle"]) {
    const value = (descriptor as unknown as Record<string, unknown>)[key];
    if (typeof value === "number" && Number.isFinite(value)) shape[key] = value;
  }
  if (Object.keys(shape).length === 0) return;
  for (const track of tracks) {
    if (track.kind !== "motor") continue;
    for (const event of track.events ?? []) {
      const value = (event as {value?: Record<string, unknown>}).value ?? (event as unknown as Record<string, unknown>);
      for (const [key, amount] of Object.entries(shape)) if (value[key] === undefined) value[key] = amount;
    }
  }
}

function callEvent(call: ProcedureCall, start: number, end: number, concurrent: boolean, resolution: ProcedureResolution): CallPerformanceEvent {
  return {
    kind: "call",
    subject: call.subject,
    start: round(start),
    end: round(end),
    call,
    source: "inline",
    ...(concurrent ? {concurrent: true} : {}),
    ...(resolution.performance !== undefined ? {performance: resolution.performance} : {}),
    ...(resolution.tracks !== undefined ? {tracks: resolution.tracks} : {}),
  };
}


function speedAfterCalls(calls: readonly ProcedureCall[], current: number): number {
  let speed = current;
  for (const call of calls) {
    if (call.namespace !== "voice" || call.terminal !== "speed") continue;
    const value = call.args[0];
    if (value?.kind === "number" && Number.isFinite(value.value) && value.value > 0) speed = value.value;
  }
  return speed;
}

function speechMarker(line: SpeechLine, call: ProcedureCall, episodeId: string): number {
  const candidates = [call.raw, call.path, procedureId(call)];
  const markers = {...(line.timing.markers ?? {}), ...(line.timing.inline ?? {})};
  let relative = candidates.map((key) => markers[key]).find((value) => value !== undefined);
  if (relative === undefined && line.timing.events) {
    const event = line.timing.events.find((item) => candidates.includes(item.token ?? "") || candidates.includes(item.name ?? ""));
    relative = event?.startSec ?? event?.start;
  }
  if (relative === undefined && line.timing.boundaries?.length) {
    relative = line.timing.boundaries.find((item) => item.startChar === undefined || item.startChar >= 0)?.startSec;
  }
  if (relative === undefined) throw new Error(`compileEpisode: missing alignment marker for ${call.raw} in line ${episodeId}`);
  if (!Number.isFinite(relative) || relative < 0 || relative > line.timing.durationSec) throw new Error(`compileEpisode: speech marker ${call.raw} is outside line ${episodeId}`);
  return round(line.start + relative);
}

async function resolveProcedure(resolver: ProcedureResolver, call: ProcedureCall, context: ProcedureResolveContext): Promise<ProcedureResolution> {
  let result: unknown;
  if (typeof resolver === "function") result = await resolver(call, context);
  else if (resolver.resolve) result = await resolver.resolve(call, context);
  else if (resolver.resolveProcedure) result = await resolver.resolveProcedure(call, context);
  else {
    const implementation = resolver[call.path];
    result = typeof implementation === "function" ? await implementation(call, context) : implementation;
  }
  if (typeof result === "number") result = {durationSec: result};
  if (!isRecord(result)) throw new Error(`compileEpisode: resolver returned no resolution for ${call.raw}`);
  return {
    ...(typeof result.durationSec === "number" ? {durationSec: result.durationSec} : {}),
    ...(result.kind === "timed" || result.kind === "state" || result.kind === "speech" ? {kind: result.kind} : {}),
    ...(isRecord(result.timing) ? {timing: result.timing as ProcedureResolution["timing"]} : {}),
    ...(isRecord(result.markers) ? {markers: asNumberRecord(result.markers)} : {}),
    ...(Array.isArray(result.events) ? {events: asMarkers(result.events)} : {}),
    ...(result.performance !== undefined ? {performance: result.performance} : {}),
    ...(Array.isArray(result.tracks) ? {tracks: result.tracks as ProcedureTrack[]} : {}),
    ...(isRecord(result.actorState) ? {actorState: result.actorState as Partial<ActorState>} : {}),
  };
}

async function resolveSpeechTiming(provider: SpeechTimingProvider, request: SpeechTimingRequest): Promise<SpeechTiming> {
  let result: unknown;
  if (typeof provider === "function") result = await provider(request);
  else if (provider.getTiming) result = await provider.getTiming(request);
  else if (provider.resolve) result = await provider.resolve(request);
  else if (provider.measure) result = await provider.measure(request);
  else throw new Error("compileEpisode: speech timing provider has no timing method");
  if (typeof result === "number") result = {durationSec: result};
  if (!isRecord(result) || typeof result.durationSec !== "number" || !Number.isFinite(result.durationSec) || result.durationSec < 0) {
    throw new Error(`compileEpisode: invalid speech timing for ${request.lineId}`);
  }
  return {durationSec: round(result.durationSec), ...(isRecord(result.markers) ? {markers: asNumberRecord(result.markers)} : {}), ...(isRecord(result.inline) ? {inline: asNumberRecord(result.inline)} : {}), ...(Array.isArray(result.boundaries) ? {boundaries: result.boundaries as SpeechBoundary[]} : {})};
}

/** Lifecycle and binding projection deliberately consume generic recipe tracks. */
function applyLifecycle(calls: PendingCall[], state: MutableState): void {
  for (const pending of [...calls].sort((a, b) => a.event.start - b.event.start || a.sequence - b.sequence)) {
    const actor = state.actors.get(pending.event.subject);
    if (actor && pending.resolution.actorState) Object.assign(actor, safeActorState(pending.resolution.actorState));
    if (actor && pending.event.call.namespace === "emotion") actor.face = pending.event.call.terminal;
    if (actor && pending.event.call.namespace === "gaze") {
      const target = pending.event.call.args[0];
      if (target?.kind === "ref") actor.gaze = target.value;
    }
    for (const track of pending.resolution.tracks ?? []) {
      if (!isRecord(track) || track.kind !== "lifecycle" || !Array.isArray(track.events)) continue;
      for (const item of track.events) {
        if (!isRecord(item)) continue;
        const value = isRecord(item.value) ? item.value : item;
        if (actor) Object.assign(actor, safeActorState(value));
        const objectId = stringValue(value.object ?? value.target);
        const prop = objectId ? state.props.get(objectId) : undefined;
        if (prop) Object.assign(prop, safePropState(value));
      }
    }
  }
}

/**
 * Turn a gaze track's TARGET ID into a signed direction, using the scene's real
 * staged positions. Only the compiler knows where the two bodies stand: a
 * recipe body runs before staging exists, so `gaze.at(a, b)` can name the
 * target but cannot say which way that is. Without this pass the gaze event
 * carried no direction at all and every eyeline resolved to [0,0] — eyes ahead,
 * and `gaze.at(a, b)` vs `gaze.at(b, a)` rendered identical frames.
 *
 * * The pupil is offset along the unit vector from the subject's eyes to the
 * target's, scaled by the engine's own gaze range (±34 x, ±24 y in
 * motor/actorPose.ts gazeDirection). No new constant: a target at eye level to
 * the side is a full lock, which is what an eye does to look 90 degrees off
 * camera. Actor eye height is the staged ground line minus EYE_HEIGHT_PX of the
 * drawn body, so two actors staged on one line look level at each other.
 *
 * WHOSE eyes: only the track's own owner may be aimed. A recipe that writes a
 * gaze track onto somebody else's id (`action.point(a, b)` writes one on `b`,
 * `prop.handover(s, o, t)` writes one on `t`) is declaring a look for a body it
 * does not speak for, and the vector it would get is measured from the
 * DECLARER's position — an aim that belongs to nobody. Measured on
 * `comedy-checkin` before this rule: `action.point(apprentice, master)` left
 * `master` carrying `targetX: +34` toward himself, and `evaluate.ts:1433` then
 * turned that into a receiver reaction on the wrong head. Such events are left
 * unresolved (no targetX), which is what they meant.
 *
 * A self-aim (`target === owner`) is not an eyeline either and is skipped for
 * the same reason.
 */
function resolveGazeGeometry(calls: readonly PendingCall[], staging: StagingResult): void {
  const STAGE_WIDTH = 1920;
  const STAGE_HEIGHT = 1080;
  const EYE_HEIGHT_PX = 620;
  const anchor = (id: string): [number, number] | undefined => {
    const actor = staging.actors[id];
    if (actor) return [actor.at[0] * STAGE_WIDTH, actor.at[1] * STAGE_HEIGHT - EYE_HEIGHT_PX * (actor.scale ?? 1)];
    const object = staging.objects[id];
    if (object) return [object.at[0] * STAGE_WIDTH, object.at[1] * STAGE_HEIGHT - EYE_HEIGHT_PX * 0.5 * (object.scale ?? 1)];
    return undefined;
  };
  for (const pending of calls) {
    const subject = pending.event.subject;
    const from = anchor(subject);
    if (!from) continue;
    for (const track of pending.resolution.tracks ?? []) {
      if (!isRecord(track) || track.kind !== "gaze" || !Array.isArray(track.events)) continue;
      for (const item of track.events) {
        if (!isRecord(item)) continue;
        const value = isRecord(item.value) ? item.value : item;
        const targetId = stringValue(value.target ?? track.target);
        // "audience" is a camera-facing look, not a body in the scene.
        if (!targetId || targetId === "audience") continue;
        // Only the owner of the track may be aimed (see the note above), and an
        // owner looking at itself is not an eyeline.
        const owner = stringValue(("subject" in track ? track.subject : undefined) ?? track.target);
        if (owner !== subject || owner === targetId) continue;
        const to = anchor(targetId);
        if (!to) continue;
        const dx = to[0] - from[0];
        const dy = to[1] - from[1];
        const length = Math.hypot(dx, dy);
        if (!(length > 0)) continue;
        const gazeX = round((dx / length) * 34);
        const gazeY = round((dy / length) * 24);
        item.targetX = gazeX;
        item.targetY = gazeY;
        value.targetX = gazeX;
        value.targetY = gazeY;
      }
    }
  }
}

function bindingConstraints(pending: PendingCall, sceneId: string): BindingConstraint[] {
  const result: BindingConstraint[] = [];
  for (const track of pending.resolution.tracks ?? []) {
    if (!isRecord(track) || track.kind !== "binding" || !Array.isArray(track.events)) continue;
    for (const item of track.events) {
      if (!isRecord(item)) continue;
      const value = isRecord(item.value) ? item.value : item;
      const object = stringValue(value.object ?? value.prop ?? track.target);
      const holder = stringValue(value.holder ?? value.subject ?? pending.event.subject);
      if (!object || !holder) continue;
      const at = numberValue(item.at) ?? 0;
      const itemEnd = numberValue(item.end) ?? (numberValue(item.duration) === undefined ? pending.event.end - pending.event.start : at + numberValue(item.duration)!);
      result.push({object, holder, start: round(pending.event.start + at), end: round(pending.event.start + Math.max(at, itemEnd)), sceneId, continuous: true});
    }
  }
  return result;
}

function buildTracks(events: readonly PerformanceEvent[], episode: NarrowEpisode): PerformanceTrack[] {
  const bySubject = new Map<string, PerformanceTrack>();
  for (const [actor, {captionName}] of Object.entries(episode.actors)) {
    bySubject.set(actor, {subject: actor, kind: "actor", events: [], ...(captionName ? {captionName} : {})});
  }
  for (const event of events) {
    let track = bySubject.get(event.subject);
    if (!track) {
      track = {subject: event.subject, kind: WORLD_SUBJECTS.has(event.subject) || !episode.actors[event.subject] ? "world" : "actor", events: []};
      bySubject.set(event.subject, track);
    }
    track.events.push(event);
  }
  for (const track of bySubject.values()) track.events.sort((a, b) => a.start - b.start);
  return [...bySubject.values()];
}

/**
 * Two `pose.orient` declarations that land on the SAME frame cannot both be
 * honoured — a body has one orientation per frame — so the later one wins and
 * the earlier one is dropped. That is correct as body state; the defect this
 * reports is that it used to happen in SILENCE.
 *
 * `pose.orient` is `nonblock` (library/pose/orient/index.js): a line with no
 * speech starts at the group start, exactly like the line above it, so the
 * shape a screenwriter writes for "look at A, then at B" collapses onto one
 * frame unless something blocking sits between the two lines. Measured on the
 * bytes before this check (speech fixed at 0.5 s): `right` then `left` with no
 * dialogue rendered only `left` and wrote nothing to stderr, while the same
 * pair with a line of dialogue on each rendered both (f0 and f12).
 *
 * The frame index is the renderer's, not a second opinion: `evaluate.ts:1921`
 * and `:2009` stamp a nested event at
 * `round(event.start*fps) + round(item.at*fps)`. A check with its own rounding
 * would report collisions the picture never has (and miss ones it does).
 *
 * Only DIFFERENT values collide; repeating one orientation is redundant, not a
 * lost turn.
 */
function warnOrientationCollisions(sceneId: string, tracks: readonly PerformanceTrack[]): void {
  const FPS = 24;
  const seen = new Map<string, Map<number, string[]>>();
  for (const track of tracks) {
    for (const event of track.events) {
      const startFrame = Math.round(Number(event.start ?? 0) * FPS);
      const recipes = (event as {tracks?: Array<{kind?: string; events?: Array<Record<string, unknown>>}>}).tracks ?? [];
      for (const recipe of recipes) {
        if (recipe.kind !== "bone") continue;
        for (const item of recipe.events ?? []) {
          const value = (item.value ?? item) as {orientation?: unknown};
          if (typeof value.orientation !== "string") continue;
          const actor = track.subject;
          const frame = startFrame + Math.round(Number(item.at ?? 0) * FPS);
          if (!seen.has(actor)) seen.set(actor, new Map());
          const frames = seen.get(actor)!;
          if (!frames.has(frame)) frames.set(frame, []);
          frames.get(frame)!.push(value.orientation);
        }
      }
    }
  }
  for (const [actor, frames] of seen) {
    for (const [frame, values] of frames) {
      if (new Set(values).size < 2) continue;
      process.stderr.write(`compileEpisode: warning: scene ${sceneId} actor ${actor} declares ${values.length} different pose.orient values on frame ${frame} (${values.join(" then ")}); a body has one orientation per frame, so only "${values.at(-1)}" takes effect. pose.orient does not advance time, so adjacent lines without speech land on the same frame — put a blocking beat (a line of dialogue or an action) between the turns, or the earlier one is lost.\n`);
    }
  }
}

function initialState(episode: NarrowEpisode): MutableState {
  return {
    actors: new Map(Object.keys(episode.actors).map((id) => [id, {present: true, pose: "standing", heldProps: []}])),
    props: new Map(Object.keys(episode.objects).map((id) => [id, {status: "loose" as const}])),
  };
}

function snapshotState(state: MutableState, episode: NarrowEpisode): EpisodeState {
  const actors: Record<string, ActorState> = {};
  for (const id of Object.keys(episode.actors)) actors[id] = {...state.actors.get(id)!, heldProps: Object.keys(episode.objects).filter((object) => state.props.get(object)?.holder === id)};
  const props: Record<string, PropState> = {};
  for (const id of Object.keys(episode.objects)) props[id] = {...state.props.get(id)!};
  return {actors, props};
}

/**
 * "on(X)" placement resolves against DECLARED support surfaces (set or prop
 * manifests) — the object's base line stands on the surface, inside its x
 * range. No hard-coded offsets: a surface nobody declared cannot hold
 * anything (compile error). World-declaring sets resolve through their
 * normalized declarations (SCHEMAS.md "Set world declarations"); legacy
 * sets keep raw art-unit supports in the 1920x1080 stage frame.
 */
function setWorldFor(context: CompileContext, sceneLocation: string): NormalizedSetWorld | undefined {
  return (context.assets.locations[sceneLocation]?.resolved as {world?: NormalizedSetWorld} | undefined)?.world;
}

/** A declared support surface in stage px, with the hanging declaration a body
 * can attach to carried through rather than dropped (slice B). */
interface StageSupport {
  name: string;
  x: [number, number];
  y: number;
  kind?: "hanging";
  grip?: import("../schemas/libraryMeta").HangingGrip;
  rotationLimit?: {forward: number; back: number};
}

/** Declared set supports for a scene location, in 1920x1080 stage px. */
function setSupportSurfacesStagePx(locationWorld: NormalizedSetWorld | undefined, context: CompileContext, sceneLocation: string): StageSupport[] {
  if (locationWorld) {
    return locationWorld.supports.map((surface) => ({
      name: surface.name, x: [surface.x[0] * 1920, surface.x[1] * 1920], y: surface.y * 1080,
      ...(surface.kind ? {kind: surface.kind} : {}),
      ...(surface.grip ? {grip: {...surface.grip, x: [surface.grip.x[0] * 1920, surface.grip.x[1] * 1920], y: surface.grip.y * 1080}} : {}),
      ...(surface.rotationLimit ? {rotationLimit: surface.rotationLimit} : {}),
    }));
  }
  const legacy = (context.assets.locations[sceneLocation]?.resolved ?? {}) as {supports?: StageSupport[]};
  return (legacy.supports ?? []).map((surface) => surface);
}

/**
 * Hanging supports a PLACED object declares (slice B): a high bar is a prop, so
 * the grip line a body attaches to reaches the motor in the prop's staged
 * world position, resolved exactly like an `on(X)` placement resolves a prop's
 * own surface. Named after the surface; `owner` is the object id.
 */
function propHangingSupports(staging: {objects?: Readonly<Record<string, {at: readonly [number, number]; scale: number}>>}, context: CompileContext): Array<StageSupport & {owner: string}> {
  const supports: Array<StageSupport & {owner: string}> = [];
  for (const [id, staged] of Object.entries(staging.objects ?? {})) {
    const placement = (context.assets.objects[id]?.resolved as {placement?: {base: number; size: [number, number]; supports?: StageSupport[]}} | undefined)?.placement;
    if (!placement) continue;
    const baseY = staged.at[1] * 1080;
    const left = staged.at[0] * 1920 - (placement.size[0] / 2) * staged.scale;
    const worldY = (artY: number) => baseY - (placement.base - artY) * staged.scale;
    const worldX = (artX: number) => left + artX * staged.scale;
    for (const surface of placement.supports ?? []) {
      if (surface.kind !== "hanging" || !surface.grip || !surface.rotationLimit) continue;
      supports.push({
        name: surface.name, owner: id, kind: "hanging",
        x: [worldX(surface.x[0]), worldX(surface.x[1])], y: worldY(surface.y),
        grip: {...surface.grip, x: [worldX(surface.grip.x[0]), worldX(surface.grip.x[1])], y: worldY(surface.grip.y)},
        rotationLimit: surface.rotationLimit,
      });
    }
  }
  return supports;
}

function resolveSupportSurfaces(
  staging: {objects?: Readonly<Record<string, {at: readonly [number, number]; scale: number; z?: number}>>},
  sceneObjects: Record<string, string | undefined>,
  context: CompileContext,
  sceneLocation: string,
): void {
  const setSupports = setSupportSurfacesStagePx(setWorldFor(context, sceneLocation), context, sceneLocation);
  const objects: Record<string, {at: readonly [number, number]; scale: number; z?: number}> = {...(staging.objects ?? {})};
  // Normalize prop scales from declared stage widths (data-driven sizing) FIRST.
  // A prop used as an `on(X)` support must be measured with its DRAWN size:
  // staging's 0.18/0.22/0.14 object scale is a placeholder, and reading it here
  // put objects on a surface that does not exist on the drawn artwork. The desk
  // declares stageWidth 560 over size 200 => 2.8; `on(desk)` used 0.18 and put
  // the scroll 87*0.18 = 15.7 world px above the floor instead of 243.6.
  for (const [id] of Object.entries(sceneObjects)) {
    const staged = objects[id];
    if (!staged) continue;
    const decl = (context.assets.objects[id]?.resolved as {placement?: {size?: [number, number]; stageWidth?: number}} | undefined)?.placement;
    if (decl?.size && decl.size[0] > 0) staged.scale = (decl.stageWidth ?? 320) / decl.size[0];
  }
  for (const [id, placement] of Object.entries(sceneObjects)) {
    const match = (placement ?? "").match(/^on\(([a-z][a-z0-9_]*)\)$/);
    if (!match) continue;
    const target = match[1]!;
    const staged = objects[id];
    if (!staged) continue;
    const targetAsset = context.assets.objects[target];
    const targetPlacement = (targetAsset?.resolved as {placement?: {base: number; size: [number, number]; supports?: Array<{name: string; x: [number, number]; y: number}>}} | undefined)?.placement;
    const targetStaged = objects[target];
    const targetIsProp = targetPlacement !== undefined && targetStaged !== undefined;
    const surfaces = targetIsProp
      ? (targetPlacement?.supports ?? [])
      : setSupports.filter((surface) => surface.name === target);
    const surface = surfaces[0];
    if (!surface) {
      throw new Error(`compileEpisode: object "${id}" placed on "${target}" but no support surface is declared for it`);
    }
    let xStage: number;
    let yStage: number;
    if (targetIsProp) {
      // Prop target: its staged base line is at.at[1] (fraction); the surface
      // sits (base - surface.y) art-px above it, scaled.
      const targetBaseY = targetStaged.at[1] * 1080;
      const [tw] = targetPlacement!.size;
      yStage = targetBaseY - (targetPlacement!.base - surface.y) * targetStaged.scale;
      const [sx0, sx1] = surface.x;
      const cx0 = targetStaged.at[0] * 1920 - tw / 2 * targetStaged.scale + sx0 * targetStaged.scale;
      const cx1 = targetStaged.at[0] * 1920 - tw / 2 * targetStaged.scale + sx1 * targetStaged.scale;
      xStage = Math.min(Math.max(staged.at[0] * 1920, cx0), cx1);
    } else {
      // Set-space surfaces are already in the 1920x1080 stage frame.
      const [sx0, sx1] = surface.x;
      xStage = Math.min(Math.max(staged.at[0] * 1920, sx0), sx1);
      yStage = surface.y;
    }
    staged.at = [xStage / 1920, yStage / 1080];
    staged.z = (staged.z ?? 35) + 1;
  }
}

function relationFor(value: string): {relation?: "on" | "held-by"; target?: string; hand?: "left" | "right"} {
  const on = value.match(/^on\(([a-z][a-z0-9_]*)\)$/)?.[1];
  if (on) return {relation: "on", target: on};
  // held-by(actor) / held-by(actor, left): the prop is in that actor's hand
  // for the whole scene. The hand is optional and defaults to the right one.
  const held = value.match(/^held-by\(([a-z][a-z0-9_]*)(?:\s*,\s*(left|right))?\)$/);
  return held ? {relation: "held-by", target: held[1]!, ...(held[2] ? {hand: held[2] as "left" | "right"} : {})} : {};
}

function procedureKind(procedure: Record<string, unknown> | undefined, call: ProcedureCall): "timed" | "state" | "speech" {
  const kind = procedure?.procedureKind ?? procedure?.kind;
  if (kind === "state" || kind === "speech" || kind === "timed") return kind;
  return STATE_NAMESPACES.has(call.namespace) ? "state" : "timed";
}

function normalizedSpanKey(call: ProcedureCall, kwargs: Record<string, Scalar>): string {
  const modifiers = Object.keys(kwargs).filter((key) => key !== "mode").sort().map((key) => `${key}=${scalarKey(kwargs[key]!)}`);
  return `${call.subject}|${call.path}|${call.args.map(scalarKey).join(",")}|${modifiers.join(",")}`;
}

function procedureId(call: ProcedureCall): string { return `${call.namespace}.${call.terminal}`; }

function scalarKey(value: Scalar): string {
  return `${value.kind}:${typeof value.value === "string" ? JSON.stringify(value.value) : String(value.value)}`;
}
function scalarString(value: Scalar | undefined): string | undefined { return value?.kind === "string" ? value.value : undefined; }
function scalarNumber(value: Scalar | undefined): number | undefined { return value?.kind === "number" ? value.value : undefined; }
function numberValue(value: unknown): number | undefined { return typeof value === "number" && Number.isFinite(value) ? value : undefined; }
function stringValue(value: unknown): string | undefined { return typeof value === "string" && value ? value : undefined; }
function isSilent(text: string): boolean { return /^(?:\s*…\s*)+$/u.test(text); }

function scalarRecord(value: Record<string, unknown>): Record<string, Scalar> {
  return Object.fromEntries(Object.entries(value).flatMap(([key, item]) => isScalar(item) ? [[key, item]] : []));
}
function isScalar(value: unknown): value is Scalar {
  return isRecord(value) && (value.kind === "ref" || value.kind === "string" || value.kind === "number" || value.kind === "boolean") && ["string", "number", "boolean"].includes(typeof value.value);
}
function asNumberRecord(value: Record<string, unknown>): Record<string, number> | undefined {
  const result: Record<string, number> = {};
  for (const [key, item] of Object.entries(value)) if (typeof item === "number" && Number.isFinite(item)) result[key] = item;
  return Object.keys(result).length ? result : undefined;
}
function asMarkers(value: unknown[]): ProcedureMarker[] | undefined {
  const result = value.flatMap((item): ProcedureMarker[] => isRecord(item) && typeof item.name === "string" && typeof item.at === "number" ? [{name: item.name, at: item.at}] : []);
  return result.length ? result : undefined;
}
function safeActorState(value: Record<string, unknown>): Partial<ActorState> {
  const result: Partial<ActorState> = {};
  if (typeof value.present === "boolean") result.present = value.present;
  if (typeof value.pose === "string") result.pose = value.pose;
  if (["string", "number"].includes(typeof value.placement)) result.placement = value.placement;
  if (typeof value.face === "string") result.face = value.face;
  if (typeof value.gaze === "string") result.gaze = value.gaze;
  return result;
}
function safePropState(value: Record<string, unknown>): Partial<PropState> {
  const result: Partial<PropState> = {};
  if (value.status === "loose" || value.status === "held" || value.status === "supported") result.status = value.status;
  if (typeof value.holder === "string") result.holder = value.holder;
  if (typeof value.support === "string") result.support = value.support;
  if (["string", "number"].includes(typeof value.placement)) result.placement = value.placement;
  return result;
}
function isRecord(value: unknown): value is Record<string, any> { return typeof value === "object" && value !== null && !Array.isArray(value); }
function round(value: number): number { return Math.round(value * 1_000_000) / 1_000_000; }
