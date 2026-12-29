import { existsSync, statSync, writeFileSync } from "node:fs";
import { basename, dirname, join, relative, resolve } from "node:path";
import {
  compileEpisode as coreCompileEpisode,
  recipeAudioCues,
  hashFile,
  hashJson,
  loadAssetRegistry as coreLoadAssetRegistry,
  loadAudioCues as coreLoadAudioCues,
  loadNarrowEpisode,
  loadPlugins as coreLoadPlugins,
  synchronizeYamlAudioStarts,
  segmentYamlAudio,
  yamlAudioSourceFromEpisode,
  writeGenerated,
  YamlAudioPreparationSchema,
  resolvePath,
  type AssetRegistry,
  type AudioCueAsset,
  type LoadedPlugin,
  type CompiledEpisode,
  type ProcedureResolver,
  type RenderReport,
  type SpeechTimingProvider,
  type YamlAudioPreparationArtifact,
} from "@anim/core";
import type { LipsyncAdapter, RendererAdapter } from "@anim/core";
import type { StageContext } from "../runtime/context";
import { assembleYamlAudio, recordingSheet, withYamlAudio } from "./yamlAudio";
import { stageNow } from "./audioSupport";

import { detectCameraOverflows, describeCameraOverflows, detectPropDiscontinuities, describePropDiscontinuities, detectTeleports, describeTeleports } from "@anim/studio";

/**
 * Episodes whose accepted delivery audio came from a specific TTS adapter.
 *
 * A complete alternate cache can silently replace all delivered takes
 * with a different voice and change the timeline. Keep the provider pin
 * local to these episodes even with rollback on incomplete preparation.
 */
const PINNED_TTS_PROVIDER: Record<string, string> = {
  "comedy-checkin": "sapi",
  "comedy-checkin-2shot": "sapi",
  "comedy-checkin-2shot-b": "sapi",
  "showcase-props": "sapi",
};

/**
 * The provider a canonical run must use for this episode, or `undefined` when the
 * caller/config decides. An explicit conflicting `--provider` is refused instead
 * of honoured: silently accepting it would swap the delivered track, which is the
 * exact failure this pin exists to prevent.
 */
function resolveTtsProvider(slug: string, requested?: string): string | undefined {
  const pinned = PINNED_TTS_PROVIDER[slug];
  if (!pinned) return requested;
  if (requested && requested !== pinned) {
    throw new Error(
      `make: episode "${slug}" pins TTS provider "${pinned}" (its delivered audio was synthesized by it); ` +
      `refusing --provider ${requested}. Drop the pin in PINNED_TTS_PROVIDER to re-record with another provider.`,
    );
  }
  if (!requested) {
    process.stdout.write(`make: episode "${slug}" pins TTS provider "${pinned}" (configured adapters.tts stays untouched)\n`);
  }
  return pinned;
}

export const YAML_PERFORMANCE_MANIFEST_NAME = "performance.json";
export const YAML_AUDIO_ARTIFACT_NAME = "yaml-audio.json";

export interface YamlMakeOptions {
  provider?: string;
  synthesizeUnmatched?: boolean;
  voiceSpeed?: number;
}

export interface YamlRenderOptions {
  threads?: number;
  duration?: number;
  scale?: number;
  fps?: number;
  crf?: number;
  force?: boolean;
  voiceSpeed?: number;
  /** Override the TTS adapter id used to prepare audio. */
  provider?: string;
  /** Prepare audio for exact-text misses with the selected local TTS adapter. */
  synthesizeUnmatched?: boolean;
  /** Opt in to a soft (mov_text) subtitle track in the delivered MP4. Off by default. */
  softSubs?: boolean;
}

export interface YamlRenderRequest {
  manifestPath: string;
  outPath: string;
  fps: number;
  crf: number;
  threads: number;
  duration?: number;
  scale?: number;
  force?: boolean;
  encode?: {codec?: "auto" | "av1" | "h265" | "h264"; crf?: number; preset?: number | string; audioBitrate?: string};
  /** Opt in to a soft subtitle track; when false the MP4 has picture+audio only. */
  softSubs?: boolean;
}

export interface YamlPipelineDependencies {
  loadAssetRegistry?: (libraryRoot: string) => Promise<AssetRegistry>;
  loadPlugins?: (libraryRoot: string) => Promise<LoadedPlugin[]>;
  loadAudioCues?: (libraryRoot: string) => Promise<Record<string, AudioCueAsset>>;
  compileEpisode?: typeof coreCompileEpisode;
  prepareAudio?: (
    ctx: StageContext,
    episodePath: string,
    provider?: string,
    _synthesizeUnmatched?: boolean,
    _voiceSpeed?: number,
  ) => Promise<YamlAudioPreparationArtifact>;
  speechTimingProvider?: SpeechTimingProvider;
  renderManifest?: (ctx: StageContext, request: YamlRenderRequest) => Promise<RenderReport>;
  /** Compiler timing seam for procedure implementations, never guessed by CLI. */
  procedureResolver?: ProcedureResolver;
  now?: () => string;
}

export interface YamlCheckResult {
  episodePath: string;
  episodeId: string;
  scenes: number;
  spokenTakes: number;
}

export interface YamlMakeResult extends YamlCheckResult {
  audioPath: string;
  manifestPath: string;
  totalDuration: number;
}

export interface YamlRenderResult extends YamlMakeResult {
  rendered: boolean;
  outPath?: string;
  report?: RenderReport;
}

interface ResolvedEpisode {
  path: string;
  dir: string;
  slug: string;
  episode: Awaited<ReturnType<typeof loadNarrowEpisode>>;
}

/** Resolve the author input without making the caller cd into the project. */
export async function resolveYamlEpisode(ctx: StageContext, input: string): Promise<ResolvedEpisode> {
  const candidates = [resolve(ctx.rootDir, input), resolve(process.cwd(), input)];
  const path = candidates.find((candidate) => existsSync(candidate));
  if (!path) throw new Error(`yaml: episode file does not exist: ${candidates[0]}`);
  if (basename(path) !== "episode.yml") {
    throw new Error(`yaml: canonical input must be named episode.yml (got ${path})`);
  }
  const episode = await loadNarrowEpisode(path);
  return { path, dir: dirname(path), slug: basename(dirname(path)), episode };
}

async function validateRecipeCues(stage: "check" | "make", ctx: StageContext, deps: YamlPipelineDependencies, compiled: CompiledEpisode) {
  const assets = await (deps.loadAudioCues ?? coreLoadAudioCues)(libraryDir(ctx));
  const seen = new Set<string>();
  for (const {cue, kind} of recipeAudioCues(compiled.performanceTracks)) {
    const asset = Object.hasOwn(assets, cue) ? assets[cue] : undefined;
    if (!asset) throw new Error(`${stage}: missing audio cue "${cue}" in library plugins (expected ${kind})`);
    if (asset.kind !== kind) throw new Error(`${stage}: audio cue "${cue}" is ${asset.kind}, recipe requires ${kind}`);
    if (seen.has(cue)) continue;
    const path = join(asset.dir, asset.file);
    if (!statSync(path, {throwIfNoEntry:false})?.isFile()) throw new Error(`${stage}: audio cue "${cue}" asset missing: ${path}`);
    seen.add(cue);
  }
  return assets;
}

/** Validate YAML, immutable assets, procedure contracts, and compiler state. */
export async function checkYamlEpisode(
  ctx: StageContext,
  input: string,
  deps: YamlPipelineDependencies = {},
  showRecordings = false,
): Promise<YamlCheckResult> {
  const resolved = await resolveYamlEpisode(ctx, input);
  const registry = await (deps.loadAssetRegistry ?? coreLoadAssetRegistry)(libraryDir(ctx));
  const plugins = await (deps.loadPlugins ?? coreLoadPlugins)(libraryDir(ctx));
  const compiled = await (deps.compileEpisode ?? coreCompileEpisode)(resolved.path, {
    registry,
    plugins,
    speechTiming: deps.speechTimingProvider ?? dryRunSpeechTiming,
  });
  await validateRecipeCues("check", ctx, deps, compiled);
  const result = resultOf(resolved, compiled, spokenTakeCount(resolved));
  if (showRecordings) {
    for (const {path, actor, text} of recordingSheet(resolved.episode)) {
      process.stdout.write(`${path}\t${actor}\t${JSON.stringify(text)}\n`);
    }
  }
  process.stdout.write(
    `check: OK ${resolved.path} (${result.scenes} scene(s), ${result.spokenTakes} spoken take(s))\n`,
  );
  return result;
}

/** Prepare measured audio, then compile the one renderer-neutral manifest. */
export async function makeYamlEpisode(
  ctx: StageContext,
  input: string,
  opts: YamlMakeOptions = {},
  deps: YamlPipelineDependencies = {},
): Promise<YamlMakeResult> {
  validateVoiceSpeed(opts.voiceSpeed, "make");
  const resolved = await resolveYamlEpisode(ctx, input);
  const registry = await (deps.loadAssetRegistry ?? coreLoadAssetRegistry)(libraryDir(ctx));
  const plugins = await (deps.loadPlugins ?? coreLoadPlugins)(libraryDir(ctx));
  const provider = resolveTtsProvider(resolved.slug, opts.provider);
  const compileMeasured = async (preparation: YamlAudioPreparationArtifact) => {
    if (preparation.unmatchedCount) {
      throw new Error(
        `make: ${preparation.unmatchedCount} YAML speech take(s) have no exact source audio; ` +
        "rerun with --synthesize-unmatched or provide exact legacy takes",
      );
    }
    const timing = deps.speechTimingProvider ?? speechTimingFromPreparation(preparation);
    const compiled = await (deps.compileEpisode ?? coreCompileEpisode)(resolved.path, {
      registry,
      plugins,
      speechTiming: timing,
      voiceSpeed: opts.voiceSpeed ?? ctx.config.tts.speed,
    });
    const missed = compiled.sceneTrack.flatMap(scene =>
      [...(scene.motor?.missingTransfers ?? []), ...(scene.motor?.failedActions ?? [])].map(reason => `scene ${scene.id}: ${reason}`));
    if (missed.length) throw new Error("make: incomplete action after measuring speech\n" + missed.join("\n"));
    const cueAssets = await validateRecipeCues("make", ctx, deps, compiled);
    const starts = speechStarts(preparation, compiled);
    return {preparation, compiled, cueAssets, starts};
  };
  const args = [ctx, resolved.path, provider, opts.synthesizeUnmatched, opts.voiceSpeed] as const;
  const measured = deps.prepareAudio
    ? await compileMeasured(await deps.prepareAudio(...args))
    : await prepareYamlAudio(compileMeasured, ...args);
  const {compiled, cueAssets, starts} = measured;
  let preparation = measured.preparation;
  preparation = synchronizeYamlAudioStarts(preparation, starts);
  const audioPath = preparation.takes.some((take) => take.audioPath)
    ? await assembleYamlAudio(resolved.dir, preparation, compiled.totalDuration)
    : "";
  preparation = { ...preparation, ...(audioPath ? {mixPath: audioPath} : {}) };
  writeGenerated(join(resolved.dir, "audio", YAML_AUDIO_ARTIFACT_NAME), YamlAudioPreparationSchema, preparation, {
    stage: "yaml-audio",
    tool: "yaml-audio-migration",
    at: deps.now?.() ?? stageNow(),
    inputs: { episode: resolved.episode, provider: provider ?? ctx.config.adapters.tts, starts, totalDuration: compiled.totalDuration },
  });
  const manifestPath = join(resolved.dir, YAML_PERFORMANCE_MANIFEST_NAME);
  await attachMouthCues(ctx, resolved, preparation);
  attachSpeechCues(compiled, preparation);
  const manifest = performanceManifest(ctx, resolved, compiled, preparation, deps.now?.() ?? stageNow());
  // Cue audio is plugin-owned: resolve each cue's file here so the manifest is
  // self-contained and the renderer never looks up library paths itself.
  const embeddedCues: Record<string, {kind: string; path: string}> = {};
  for (const [cue, asset] of Object.entries(cueAssets)) {
    const abs = join(asset.dir, asset.file);
    if (!existsSync(abs)) throw new Error(`make: audio cue "${cue}" asset missing: ${abs}`);
    embeddedCues[cue] = {kind: asset.kind, path: relative(resolved.dir, abs).replaceAll("\\", "/")};
  }
  const audioRecord = (manifest as Record<string, unknown>).audio;
  const manifestWithCues = {...manifest, audio: {...(audioRecord ?? {} as Record<string, unknown>), cues: embeddedCues}};
  writeFileSync(manifestPath, JSON.stringify(manifestWithCues, null, 2) + "\n");
  const result = resultOf(resolved, compiled, preparation.takes.filter(take => !take.silence).length, {
    audioPath,
    manifestPath,
    totalDuration: compiled.totalDuration,
  });
  process.stdout.write(`make: wrote ${manifestPath} (${compiled.totalDuration.toFixed(3)}s)\n`);
  // Shift-left defect detection: loud warnings right after compile.
  for (const line of describeTeleports(detectTeleports(manifestWithCues as never))) {
    process.stderr.write(`[make] ${line}\n`);
  }
  for (const line of describeCameraOverflows(detectCameraOverflows(manifestWithCues as never))) {
    process.stderr.write(`[make] ${line}\n`);
  }
  for (const scene of (manifestWithCues as {sceneTrack?: Array<{motor?: {diagnostics?: string[]}}>}).sceneTrack ?? []) {
    for (const diagnostic of scene.motor?.diagnostics ?? []) console.warn(`motor warning: ${diagnostic}`);
  }
  for (const line of describePropDiscontinuities(detectPropDiscontinuities(manifestWithCues as never))) {
    process.stderr.write(`[make] ${line}\n`);
  }
  return result;
}

/** Prepare/check and render a short QA preview when a manifest renderer exists. */
export async function previewYamlEpisode(
  ctx: StageContext,
  input: string,
  deps: YamlPipelineDependencies = {},
  options: YamlMakeOptions = {},
): Promise<YamlRenderResult> {
  const made = await makeYamlEpisode(ctx, input, options, deps);
  const outPath = join(dirname(made.manifestPath), "dist", `${basename(dirname(made.manifestPath))}-preview.mp4`);
  const report = await renderYamlManifest(ctx, made, {duration: 5, force: true}, deps, outPath, true);
  if (!report) {
    process.stdout.write(`preview: prepared ${made.manifestPath}; manifest renderer is not installed\n`);
    return {...made, rendered: false};
  }
  process.stdout.write(`preview: wrote ${report.outPath}\n`);
  return {...made, rendered: true, outPath: report.outPath, report};
}

/** Prepare/check and render the canonical performance manifest. */
export async function renderYamlEpisode(
  ctx: StageContext,
  input: string,
  opts: YamlRenderOptions = {},
  deps: YamlPipelineDependencies = {},
): Promise<YamlRenderResult> {
  validateVoiceSpeed(opts.voiceSpeed, "render-yaml");
  const made = await makeYamlEpisode(ctx, input, {
    ...(opts.provider ? {provider: opts.provider} : {}),
    voiceSpeed: opts.voiceSpeed,
    ...(opts.synthesizeUnmatched ? {synthesizeUnmatched: true} : {}),
  }, deps);
  const outPath = join(dirname(made.manifestPath), "dist", `${basename(dirname(made.manifestPath))}.mp4`);
  const report = await renderYamlManifest(ctx, made, opts, deps, outPath, false);
  if (!report) throw manifestRendererMissing();
  process.stdout.write(`render-yaml: wrote ${report.outPath} (${report.frames} frames)\n`);
  return {...made, rendered: true, outPath: report.outPath, report};
}

async function prepareYamlAudio<T>(
  beforePublish: (artifact: YamlAudioPreparationArtifact) => Promise<T>,
  ctx: StageContext,
  episodePath: string,
  provider?: string,
  synthesizeUnmatched?: boolean,
  voiceSpeed?: number,
): Promise<T> {
  const resolved = await resolveYamlEpisode(ctx, episodePath);
  const audioContext: StageContext = {
    ...ctx,
    rootDir: dirname(resolved.dir),
    config: {
      ...ctx.config,
      paths: {
        ...ctx.config.paths,
        episodes: ".",
      },
    },
  };
  return withYamlAudio(audioContext, {
    episode: resolved.slug,
    ...(provider ? {provider} : {}),
    ...(synthesizeUnmatched ? {synthesizeUnmatched: true} : {}),
    ...(voiceSpeed !== undefined ? {voiceSpeed} : {}),
  }, beforePublish);
}

async function renderYamlManifest(
  ctx: StageContext,
  made: YamlMakeResult,
  opts: YamlRenderOptions,
  deps: YamlPipelineDependencies,
  outPath: string,
  optional: boolean,
): Promise<RenderReport | undefined> {
  validateRenderOptions(opts);
  const request: YamlRenderRequest = {
    manifestPath: made.manifestPath,
    outPath,
    fps: opts.fps ?? ctx.config.video.fps,
    crf: opts.crf ?? ctx.config.video.crf,
    threads: opts.threads ?? ctx.config.render.concurrency,
    ...(ctx.config.render.encode !== undefined ? {encode: ctx.config.render.encode} : {}),
    ...(opts.duration !== undefined ? {duration: opts.duration} : {}),
    ...(opts.scale !== undefined ? {scale: opts.scale} : {}),
    ...(opts.force !== undefined ? {force: opts.force} : {}),
    ...(opts.softSubs ? {softSubs: true} : {}),
  };
  if (deps.renderManifest) return deps.renderManifest(ctx, request);
  const renderer = ctx.registry.find("renderer", ctx.config.adapters.renderer) as (RendererAdapter & {
    renderManifest?: (request: YamlRenderRequest) => Promise<RenderReport>;
  }) | undefined;
  if (renderer?.renderManifest) return renderer.renderManifest(request);
  if (optional) return undefined;
  return undefined;
}

function validateRenderOptions(opts: YamlRenderOptions): void {
  if (opts.threads !== undefined && (!Number.isInteger(opts.threads) || opts.threads < 1)) {
    throw new Error("render-yaml: --threads must be a positive integer");
  }
  if (opts.duration !== undefined && (!Number.isFinite(opts.duration) || opts.duration <= 0)) {
    throw new Error("render-yaml: --duration must be greater than zero");
  }
  if (opts.scale !== undefined && (!Number.isFinite(opts.scale) || opts.scale <= 0)) {
    throw new Error("render-yaml: --scale must be greater than zero");
  }
  if (opts.fps !== undefined && (!Number.isInteger(opts.fps) || opts.fps < 1)) {
    throw new Error("render-yaml: --fps must be a positive integer");
  }
  if (opts.crf !== undefined && (!Number.isInteger(opts.crf) || opts.crf < 0 || opts.crf > 51)) {
    throw new Error("render-yaml: --crf must be an integer from 0 to 51");
  }
}

function validateVoiceSpeed(speed: number | undefined, command: "make" | "render-yaml"): void {
  if (speed !== undefined && (!Number.isFinite(speed) || speed <= 0)) {
    throw new Error(`${command}: --voice-speed must be greater than zero`);
  }
}

function performanceManifest(
  ctx: StageContext,
  resolved: ResolvedEpisode,
  compiled: CompiledEpisode,
  preparation: YamlAudioPreparationArtifact,
  at: string,
): Record<string, unknown> {
  const {generatedBy: _source, reuseCount: _reuse, ...audio} = preparation;
  const mixHash = audio.mixPath ? hashFile(resolve(resolved.dir, audio.mixPath)) : undefined;
  return {
    version: 1,
    timebase: "seconds",
    video: ctx.config.video,
    duration: compiled.totalDuration,
    total: compiled.totalDuration,
    ...compiled,
    audio: preparation,
    generatedBy: {
      stage: "yaml-make",
      tool: "@anim/core/compileEpisode",
      at,
      inputHash: hashJson({episode: resolved.episode, audio, mixHash}),
    },
  };
}

// Reuse the synchronized start. A failed analysis leaves only that take bare.
function attachSpeechCues(compiled: CompiledEpisode, preparation: YamlAudioPreparationArtifact): void {
  for (const take of preparation.takes) {
    if (take.silence) continue;
    const shift = take.timing.startSec;
    const mouth = take.mouth?.map(cue => ({
      start: shift + cue.start, end: shift + cue.end, viseme: cue.viseme,
    }));
    for (const track of compiled.performanceTracks) {
      if (track.subject !== take.actor) continue;
      for (const event of track.events) {
        if (event.kind === "speech" && event.start === shift &&
            event.text.trim() === take.text.trim() && !!event.interruption === !!take.interruptOf) {
          if (mouth?.length) event.mouth = mouth;
          const onset = take.captions[0]?.startSec;
          if (onset !== undefined && onset > shift) event.captionStart = onset;
        }
      }
    }
  }
}

/** Rhubarb viseme analysis: attach per-take mouth cues for lip sync. */
async function attachMouthCues(ctx: StageContext, resolved: ResolvedEpisode, preparation: YamlAudioPreparationArtifact): Promise<void> {
  const lipsyncId = ctx.config.adapters.lipsync as string | undefined;
  if (!lipsyncId || lipsyncId === "none") return;
  const adapter = ctx.registry.find("lipsync", lipsyncId) as (LipsyncAdapter & { analyze?: unknown }) | undefined;
  if (!adapter?.analyze) return;
  const audioDir = join(resolved.dir, "audio");
  let analyzed = 0;
  for (const take of preparation.takes) {
    if (take.silence) continue;
    const wav = join(audioDir, `yaml-${take.id.replace(/[^a-zA-Z0-9._-]/g, "_")}.wav`);
    if (!existsSync(wav)) continue;
    try {
      const cues = await adapter.analyze({ audioPath: wav, dialogText: take.text });
      if (cues.length) {
        (take as { mouth?: unknown }).mouth = cues;
        analyzed++;
      }
    } catch (error) {
      process.stderr.write(`lipsync:${lipsyncId} — take ${take.id}: ${(error as Error).message?.split("\n")[0] ?? "unknown"}\n`);
    }
  }
  if (analyzed) process.stdout.write(`lipsync:${lipsyncId} — analyzed ${analyzed} take(s)\n`);
}

function speechStarts(preparation: YamlAudioPreparationArtifact, compiled: CompiledEpisode): Record<string, number> {
  const result: Record<string, number> = {};
  for (const scene of compiled.sceneTrack) {
    const speech = scene.performanceTracks.flatMap(track => track.events)
      .filter(event => event.kind === "speech")
      .sort((a, b) => a.start - b.start);
    for (const take of preparation.takes) {
      if (take.sceneId !== scene.id || take.silence) continue;
      const index = speech.findIndex(event => event.subject === take.actor &&
        event.text.trim() === take.text.trim() && !!event.interruption === !!take.interruptOf);
      if (index < 0) throw new Error(`make: no compiled speech for take "${take.id}"`);
      result[take.id] = speech.splice(index, 1)[0]!.start;
    }
  }
  for (const take of preparation.takes) {
    if (!take.silence && result[take.id] === undefined) {
      throw new Error(`make: no compiled scene for take "${take.id}"`);
    }
  }
  return result;
}

function resultOf(
  resolved: ResolvedEpisode,
  compiled: CompiledEpisode,
  spokenTakes: number,
  extra: Partial<YamlMakeResult> = {},
): YamlMakeResult {
  return {
    episodePath: resolved.path,
    episodeId: compiled.episode.id,
    scenes: resolved.episode.scenes.length,
    spokenTakes,
    audioPath: extra.audioPath ?? "",
    manifestPath: extra.manifestPath ?? "",
    totalDuration: extra.totalDuration ?? compiled.totalDuration,
  };
}

function libraryDir(ctx: StageContext): string {
  return resolvePath(ctx.rootDir, ctx.config.paths.library);
}

function spokenTakeCount(resolved: ResolvedEpisode): number {
  return segmentYamlAudio(yamlAudioSourceFromEpisode(resolved.episode)).filter(take => !take.silence).length;
}

const dryRunSpeechTiming: SpeechTimingProvider = (request) => ({
  durationSec: 1,
  markers: Object.fromEntries(request.inlineTokens.map((token) => [token, 0])),
});

function speechTimingFromPreparation(preparation: YamlAudioPreparationArtifact): SpeechTimingProvider {
  const byId = new Map(preparation.takes.map((take) => [take.id, take]));
  return (request) => {
    const take = byId.get(request.lineId);
    if (!take) throw new Error(`make: audio preparation has no take for ${request.lineId}`);
    const markers: Record<string, number> = {};
    // Brace groups are removed when audio is split. A call after a measured
    // chunk can use its end directly. Never infer timing within a recording.
    if (take.inlineEvents.length === 0) {
      for (const token of request.inlineTokens) markers[token] = take.durationSec;
    }
    for (const event of take.inlineEvents) {
      if (event.atSec === null) {
        throw new Error(
          `make: audio take ${take.id} has no alignment for inline event at source offset ${event.sourceStart}; ` +
            "use an alignment-capable TTS provider",
        );
      }
      const relative = Math.max(0, Math.min(take.durationSec, event.atSec - take.timing.startSec));
      markers[event.name] = relative;
    }
    return {durationSec: take.durationSec, markers};
  };
}

function manifestRendererMissing(): Error {
  return new Error(
    "render-yaml: no renderer exposing renderManifest(manifestPath, ...) is registered",
  );
}
