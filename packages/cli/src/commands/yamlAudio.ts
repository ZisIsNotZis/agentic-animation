import {prepareTakes} from "./preparedTakes";
import { createHash } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readFileSync } from "node:fs";
import { basename, isAbsolute, join, relative } from "node:path";
import {
  YamlAudioPreparationSchema,
  YamlAudioAlignmentsSchema,
  alignmentForTake,
  buildYamlAudioPreparation,
  cleanSpokenText,
  createYamlAudioCacheKey,
  DEFAULT_ELLIPSIS_BEAT_SEC,
  loadNarrowEpisode,
  measuredTts,
  readJson,
  writeGenerated,
  yamlAudioSourceFromEpisode,
  segmentYamlAudio,
  hashString,
  type BoundaryAlignment,
  type YamlAudioPreparationArtifact,
  type YamlAudioUnmatched,
  type TtsAdapter,
  type TtsMeasurement,
  type YamlAudioMeasurements,
} from "@anim/core";
import type { StageContext } from "../runtime/context";
import {
  HUMAN_TAKE_PROVIDERS,
  applyStorytellerRegister,
  recordingLevels,
  episodePaths,
  ffprobeDuration,
  stageNow,
} from "./audioSupport";
import { execa } from "execa";

function wavDigest(path: string): string {
  return createHash("sha256").update(readFileSync(path)).digest("hex");
}

function takeFile(id: string): string {
  return `yaml-${id.replace(/[^a-zA-Z0-9._-]/g, "_")}.wav`;
}

export function recordingSheet(episode: Awaited<ReturnType<typeof loadNarrowEpisode>>) {
  const paths = new Set<string>();
  return segmentYamlAudio(yamlAudioSourceFromEpisode(episode)).filter(chunk => !chunk.silence).map(chunk => {
    const path = "voice/" + takeFile(chunk.id);
    if (paths.has(path)) throw new Error("Ambiguous recording path: " + path);
    paths.add(path);
    return {path, actor: chunk.actor, text: cleanTextForSynthesis(chunk.text)};
  });
}

async function checkRecordings(dir: string, sheet: ReturnType<typeof recordingSheet>) {
  const invalid: string[] = [];
  const sources: NonNullable<YamlAudioPreparationArtifact["recordingSources"]> = [];
  const levels = new Map<string, {integrated:number; peak:number}>();
  for (const row of sheet) {
    const file = join(dir, row.path);
    const present = existsSync(file);
    const measured = present ? await recordingLevels(file) : undefined;
    if (!measured || !Number.isFinite(measured.peak)) {
      const reason = !present ? "missing" : !measured ? "undecodable" : "silent";
      invalid.push(`${reason} ${file} (${row.actor} ${JSON.stringify(row.text)})`);
      continue;
    }
    sources.push({...row, sha256: wavDigest(file)});
    const prior = levels.get(row.actor);
    levels.set(row.actor, {
      integrated: Math.max(prior?.integrated ?? -Infinity, measured.integrated),
      peak: Math.max(prior?.peak ?? -Infinity, measured.peak),
    });
  }
  if (invalid.length) throw new Error("Missing, undecodable or silent recordings. Run check --recording-sheet:\n" + invalid.join("\n"));
  const gains = new Map<string,number>();
  for (const [actor, {integrated, peak}] of levels) {
    const match = Number.isFinite(integrated) ? -17 - integrated : 0;
    gains.set(actor, Math.min(match, -2 - peak));
  }
  return {gains, sources};
}

// Preserve the initial association across rebuilds. A preview immediately
// after make must not silently accept an old reading of a rewritten line.
function compareRecordings(ctx: StageContext, artifact: string,
  sources: NonNullable<YamlAudioPreparationArtifact["recordingSources"]>) {
  const firstUse = new Map<string, typeof sources[number]>();
  const describe = (row: typeof sources[number]) => `${row.path} (${row.actor} ${JSON.stringify(row.text)})`;
  for (const row of sources) {
    const first = firstUse.get(row.sha256);
    if (!first) firstUse.set(row.sha256, row);
    else if (first.actor !== row.actor || first.text !== row.text) {
      ctx.log.stage("yaml-audio").warn(
        `Identical recording files for ${describe(first)} and ${describe(row)}. Check both takes.`);
    }
  }
  if (!existsSync(artifact)) return sources;
  let previous: YamlAudioPreparationArtifact;
  try {
    previous = readJson(artifact, YamlAudioPreparationSchema);
  } catch {
    ctx.log.stage("yaml-audio").warn("Cannot compare earlier recordings against " + artifact);
    return sources;
  }
  // A moved recording can keep its words even when all take IDs change.
  // One reading may also have served several lines in the previous build.
  const byHash = new Map<string, typeof sources>();
  for (const old of previous.recordingSources ?? []) {
    const matches = byHash.get(old.sha256);
    if (matches) matches.push(old);
    else byHash.set(old.sha256, [old]);
  }
  return sources.map(row => {
    const matches = byHash.get(row.sha256);
    if (!matches || matches.some(old => old.actor === row.actor && old.text === row.text)) return row;
    const old = matches.find(old => old.path === row.path) ?? matches[0]!;
    ctx.log.stage("yaml-audio").warn(
      `Unchanged recording ${row.path} was used for ${old.actor} "${old.text}", now ${row.actor} "${row.text}". Check the take against the script.`);
    return {...row, actor:old.actor, text:old.text};
  });
}

const DEFAULT_PROFILE = "storyteller";
const DEFAULT_COMPILER_VERSION = "yaml-audio-v1";
const ARTIFACT_NAME = "yaml-audio.json";

export interface YamlAudioOptions {
  episode: string;
  provider?: string;
  profile?: string;
  compilerVersion?: string;
  /** Optional JSON object keyed by take id or cache key with provider boundaries. */
  alignment?: string;
  /** Test/offline measurements; normal runs use the selected TTS adapter. */
  measurements?: YamlAudioMeasurements;
  /** Existing source-audio directory; defaults to this episode's audio dir. */
  reuseDir?: string;
  /** Opt in to network synthesis for exact-text misses. */
  synthesizeUnmatched?: boolean;
  voiceSpeed?: number;
}

type AlignmentFile = ReturnType<typeof YamlAudioAlignmentsSchema.parse>;

/**
 * Prepare YAML speech takes. The TTS adapter owns synthesis; this command owns
 * cleaning, final-duration measurement, cache reuse, and the shared timing
 * artifact consumed by later audio stages.
 */
export async function yamlAudioStage(ctx: StageContext, opts: YamlAudioOptions): Promise<void> {
  await withYamlAudio(ctx, opts, async () => {});
}

// The consumer sees measured timing before any stable take changes on disk.
export async function withYamlAudio<T>(
  ctx: StageContext,
  opts: YamlAudioOptions,
  beforePublish: (artifact: YamlAudioPreparationArtifact) => Promise<T>,
): Promise<T> {
  const provider = opts.provider ?? ctx.config.adapters.tts;
  const profile = opts.profile ?? DEFAULT_PROFILE;
  const compilerVersion = opts.compilerVersion ?? DEFAULT_COMPILER_VERSION;
  const tts = ctx.registry.require("tts", provider) as TtsAdapter & BoundaryTtsAdapter;
  const paths = episodePaths(ctx.config, ctx.rootDir, opts.episode);
  const yamlPath = join(paths.dir, "episode.yml");
  if (!existsSync(yamlPath)) throw new Error(`yaml audio: missing ${yamlPath}`);

  const episode = await loadNarrowEpisode(yamlPath);
  const recordings = provider === "dir" && existsSync(paths.voiceDir);
  const artifactPath = join(paths.audioDir, ARTIFACT_NAME);
  const checked = recordings ? await checkRecordings(paths.dir, recordingSheet(episode)) : undefined;
  const recordingSources = checked && compareRecordings(ctx, artifactPath, checked.sources);
  const voiceSpeed = opts.voiceSpeed ?? ctx.config.tts.speed;
  if (!Number.isFinite(voiceSpeed) || voiceSpeed <= 0) throw new Error("yaml audio: voice speed must be greater than zero");
  const source = {...yamlAudioSourceFromEpisode(episode), voiceSpeed};
  const alignment = opts.alignment ? readAlignment(opts.alignment) : undefined;
  const measurements = normalizeMeasurements(opts.measurements);
  const reuseDir = opts.reuseDir ?? paths.audioDir;
  const sourceLines = readLegacySourceLines(paths.dir);
  const unmatched: YamlAudioUnmatched[] = [];
  let reuseCount = 0;
  mkdirSync(paths.audioDir, { recursive: true });

  // Check all positional files before a cache copy can replace an earlier take.
  const archive = !recordings && !tts.cacheIdentityForVoice && existsSync(artifactPath)
    ? readJson(artifactPath, YamlAudioPreparationSchema)
    : undefined;
  const previous = archive && new Map(archive.takes.map(take => [take.id, take]));
  const history = new Map(archive?.recordingSources?.map(row => [row.path, row]));
  const retained: NonNullable<YamlAudioPreparationArtifact["recordingSources"]> = [];
  const plan = segmentYamlAudio(source, voiceSpeed).map(chunk => {
    const takeId = chunk.id;
    const cleanedText = cleanTextForSynthesis(chunk.text);
    const voice = source.actors[chunk.actor]?.voice ?? ctx.config.tts.voice;
    const cacheKey = createYamlAudioCacheKey({
      text: cleanedText,
      voiceAsset: voice,
      profile,
      compilerVersion,
      speed: chunk.speed,
    });
    const deliveryKey = tts.cacheIdentityForVoice
      ? hashString(tts.cacheIdentityForVoice(voice))
      : undefined;
    const outPath = join(paths.audioDir, takeFile(takeId));
    const cachePath = join(reuseDir, `yaml-cache-${cacheKey}${deliveryKey ? `-${deliveryKey}` : ""}.wav`);
    const old = previous?.get(takeId);
    const positional = !recordings && !deliveryKey && !chunk.silence && existsSync(outPath);
    const stale = positional && previous !== undefined &&
      (!old?.audioPath || old.silence || old.actor !== chunk.actor || old.cacheKey !== cacheKey);
    if (stale && !existsSync(cachePath) && !opts.synthesizeUnmatched &&
        !findMeasurement(measurements, takeId, cacheKey)) {
      throw new Error(`yaml audio: stale ${basename(outPath)} for ${chunk.actor} "${cleanedText}". ` +
        "Run check --recording-sheet and supply current takes in voice/ or restore the matching script and voice settings.");
    }
    return {chunk, takeId, cleanedText, voice, cacheKey, deliveryKey, outPath, cachePath, positional, stale};
  });

  const {artifact, result} = await prepareTakes(paths.audioDir, async staged => {
    for (const {chunk, takeId, cleanedText, voice, cacheKey, deliveryKey, outPath: finalPath, cachePath, positional, stale} of plan) {
      if (chunk.silence) {
        const durationSec = [...chunk.text].filter((char) => char === "…").length * DEFAULT_ELLIPSIS_BEAT_SEC;
        measurements.set(takeId, { durationSec });
        continue;
      }
      // A valid WAV header and duration do not imply a decodable, audible line.
      // Measure the staged copy but identify the editable source on failure.
      const speechDuration = async (file: string, origin: string) => {
        const measured = await recordingLevels(file);
        if (!measured || !Number.isFinite(measured.peak)) {
          const reason = measured ? "silent" : "undecodable";
          throw new Error(`yaml audio: ${reason} ${origin} (${chunk.actor} ${JSON.stringify(cleanedText)}). ` +
            "Run check --recording-sheet and supply a valid take in voice/.");
        }
        return ffprobeDuration(file);
      };
      // A delivery-specific voice cannot use positional files. For unkeyed
      // providers preserve an exact local recording ahead of the shared cache.
      const keep = positional && !stale;
      if (keep || (!recordings && existsSync(cachePath))) {
        const path = keep ? finalPath : staged(finalPath);
        if (!keep) copyFileSync(cachePath, path);
        const original = keep && history.get("voice/" + takeFile(takeId));
        if (original && (!original.preparedSha256 || original.preparedSha256 === wavDigest(path))) {
          retained.push(original);
          if (original.actor !== chunk.actor || original.text !== cleanedText) {
            ctx.log.stage("yaml-audio").warn(
              `Archived ${basename(path)} came from ${original.actor} "${original.text}", now ${chunk.actor} "${cleanedText}". Restore voice/ and check the take.`);
          }
        }
        const durationSec = await speechDuration(path, keep ? finalPath : cachePath);
        measurements.set(takeId, {
          ...measuredTts({path: relative(paths.dir, finalPath), durationSec}),
          boundaries: alignmentForTake(alignment, takeId) ?? uniformCharacterBoundaries(cleanedText, durationSec),
        });
        reuseCount++;
        continue;
      }
      const sourceLine = recordings || deliveryKey || stale ? undefined : takeSourceLine(sourceLines, cleanedText);
      let boundaries = alignmentForTake(alignment, takeId)
        ?? (sourceLine ? alignmentForTake(alignment, sourceLine.id) : undefined)
        ?? (sourceLine ? readSourceAlignment(reuseDir, sourceLine.id) : undefined);
      if (sourceLine) {
        const sourcePath = join(reuseDir, `line-${basename(sourceLine.id)}.wav`);
        if (existsSync(sourcePath)) {
          const outPath = staged(finalPath);
          copyFileSync(sourcePath, outPath);
          const durationSec = await speechDuration(outPath, sourcePath);
          measurements.set(takeId, {
            ...measuredTts({ path: relative(paths.dir, finalPath), durationSec }),
            ...(boundaries ? { boundaries: normalizeBoundaries(boundaries, durationSec) } : {}),
          });
          reuseCount++;
          continue;
        }
      }

      const supplied = recordings ? undefined : findMeasurement(measurements, takeId, cacheKey);
      if (!recordings && !opts.synthesizeUnmatched && !supplied) {
        unmatched.push({ id: takeId, sceneId: chunk.sceneId, statementIndex: chunk.statementIndex, actor: chunk.actor, text: cleanedText, chunkIndex: chunk.chunkIndex, reason: "no-exact-reuse" });
        continue;
      }
      // The voice the engine reports for THIS take. Reuse paths carry no engine
      // report (nothing was synthesized), so they leave it unset rather than
      // guessing from the library asset id.
      const outPath = staged(finalPath);
      let reportedVoice: string | undefined;
      if (!supplied || !supplied.audioPath || !existsSync(supplied.audioPath)) {
        const rawPath = recordings ? staged(join(paths.audioDir, "raw-" + takeFile(takeId))) : `${outPath}.raw.wav`;
        const result = await synthesizeWithOptionalBoundaries(tts, {
          text: cleanedText,
          voice,
          lang: languageOf(episode.episode.language),
          outPath: rawPath,
        });
        const synthesizedPath = existsSync(rawPath) ? rawPath : result.path;
        if (!existsSync(synthesizedPath)) {
          throw new Error(`yaml audio: TTS adapter returned missing audio path ${synthesizedPath} for take "${takeId}"`);
        }
        await applyStorytellerRegister(synthesizedPath, outPath, HUMAN_TAKE_PROVIDERS.has(provider), {tempo: chunk.speed, recordingGainDb: checked?.gains.get(chunk.actor)});
        if (chunk.speed !== 1 && HUMAN_TAKE_PROVIDERS.has(provider)) await applyAudioSpeed(outPath, chunk.speed);
        boundaries = boundaries ?? result.boundaries;
        reportedVoice = result.voice;
      } else {
        copyFileSync(supplied.audioPath, outPath);
      }
      const origin = recordings ? join(paths.voiceDir, takeFile(takeId)) : supplied?.audioPath ?? takeId;
      const durationSec = await speechDuration(outPath, origin);
      measurements.set(takeId, {
        ...measuredTts({ path: relative(paths.dir, finalPath), durationSec, ...(reportedVoice ? {voice: reportedVoice} : {}) }),
        ...(boundaries ? { boundaries: normalizeBoundaries(boundaries, durationSec) } : {}),
      });
      if (!recordings && !existsSync(cachePath)) copyFileSync(outPath, cachePath);
    }

    if (unmatched.length) {
      const lines = unmatched.map(take => `${take.id} (${take.actor}): ${take.text}`);
      throw new Error(`make: ${unmatched.length} YAML speech take(s) have no exact source audio. ` +
        "Provide matching recordings or use --synthesize-unmatched with a synthesis provider.\n" + lines.join("\n"));
    }

    const preparation = buildYamlAudioPreparation(source, {
      profile,
      compilerVersion,
      measurements,
      allowUnmeasured: true,
    });
    const prepared: YamlAudioPreparationArtifact = {
      ...preparation,
      ...(recordingSources ? {recordingSources: recordingSources.map(row => ({
        ...row, preparedSha256: wavDigest(staged(join(paths.audioDir, basename(row.path)))),
      }))} : retained.length ? {recordingSources: retained} : {}),
      reuseCount,
      unmatchedCount: unmatched.length,
    };

    writeGenerated(staged(artifactPath), YamlAudioPreparationSchema, prepared, {
      stage: "yaml-audio",
      tool: `tts:${provider}`,
      at: stageNow(),
      inputs: { episode, provider, profile, compilerVersion },
    });
    return {artifact: prepared, result: await beforePublish(prepared)};
  });

  const count = artifact.takes.length;
  const spoken = artifact.takes.filter(take => !take.silence);
  ctx.log.stage("yaml-audio").info(`prepared ${spoken.length} spoken take(s), ${count - spoken.length} pause(s): ${artifact.takes.map((take) => take.id).join(", ")}; reused ${reuseCount}; unmatched ${unmatched.length}`, { provider, profile, artifactPath });
  process.stdout.write(`yaml-audio: wrote ${count} take(s); reused ${reuseCount}; unmatched ${unmatched.length} → ${artifactPath}\n`);
  return result;
}

/** Assemble exactly the compiled speech starts; no scene-duration guessing. */
export async function assembleYamlAudio(
  episodeDir: string,
  preparation: YamlAudioPreparationArtifact,
  totalDuration: number,
): Promise<string> {
  const audioDir = join(episodeDir, "audio");
  const outPath = join(audioDir, "yaml-mix.wav");
  const takes = preparation.takes.filter((take) => take.audioPath);
  if (!takes.length) throw new Error("yaml audio: cannot assemble without prepared takes");
  const inputs = takes.map((take) => ({
    path: resolveAudioPath(episodeDir, take.audioPath!),
    startSec: take.timing.startSec,
  }));
  if (inputs.some((input) => !existsSync(input.path))) {
    const missing = inputs.find((input) => !existsSync(input.path))!;
    throw new Error(`yaml audio: missing take audio ${missing.path}`);
  }
  const filter = inputs.map((input, index) =>
    `[${index}:a]silencedetect@lead${index}=n=-56dB:d=0.2,adelay=${Math.max(0, Math.round(input.startSec * 1000))}:all=1[a${index}]`,
  );
  filter.push(`${inputs.map((_input, index) => `[a${index}]`).join("")}amix=inputs=${inputs.length}:duration=longest:normalize=0,apad=whole_dur=${totalDuration},atrim=duration=${totalDuration}[out]`);
  const {stderr} = await execa("ffmpeg", [
    "-y", "-nostdin", "-hide_banner", "-nostats", "-v", "info",
    ...inputs.flatMap((input) => ["-i", input.path]),
    "-filter_complex", filter.join(";"), "-map", "[out]",
    "-ar", "44100", "-ac", "1", "-c:a", "pcm_s16le", outPath,
  ]);
  // Measure before adelay so the scene offset cannot count as recorded silence.
  const leading = new Set<number>();
  const spans = /\[silencedetect@lead(\d+) @ [^\]]+\]\s+silence_(start|end): ([\d.e+-]+)/g;
  for (const [, id, kind, value] of stderr.matchAll(spans)) {
    const index = Number(id);
    const offset = Number(value);
    if (kind === "start" && offset === 0) leading.add(index);
    if (kind !== "end" || !leading.delete(index) || offset < 0.2) continue;
    const take = takes[index];
    const caption = take?.captions[0];
    if (!take || !caption || caption.startSec !== take.timing.startSec) continue;
    const onset = take.timing.startSec + offset;
    if (caption.endSec - onset >= 0.5) caption.startSec = onset;
  }
  return relative(episodeDir, outPath);
}

export interface YamlAudioQaResult {
  takes: number;
  reuseCount: number;
  unmatchedCount: number;
  audioFiles: number;
  subtitleCount: number;
  overlaps: string[];
}

/** Pure QA for tests and callers that already have ffprobe durations. */
export function qaYamlAudio(
  preparation: YamlAudioPreparationArtifact,
  durations: Readonly<Record<string, number>>,
  toleranceSec = 0.01,
): YamlAudioQaResult {
  const overlaps: string[] = [];
  const takes = [...preparation.takes].sort((a, b) => a.timing.startSec - b.timing.startSec);
  for (let i = 1; i < takes.length; i++) {
    if (takes[i]!.timing.startSec < takes[i - 1]!.timing.endSec - toleranceSec) overlaps.push(`${takes[i - 1]!.id} overlaps ${takes[i]!.id}`);
  }
  return {
    takes: preparation.takes.length,
    reuseCount: preparation.reuseCount ?? 0,
    unmatchedCount: preparation.unmatchedCount ?? 0,
    audioFiles: preparation.takes.filter((take) => take.audioPath && durations[take.id] !== undefined && Math.abs(durations[take.id]! - take.durationSec) <= toleranceSec).length,
    subtitleCount: preparation.takes.reduce((count, take) => count + take.captions.length, 0),
    overlaps,
  };
}

function resolveAudioPath(episodeDir: string, path: string): string {
  return isAbsolute(path) ? path : join(episodeDir, path);
}

function cleanTextForSynthesis(source: string): string {
  return cleanSpokenText(source).text;
}

/** Deterministic fallback for providers/runs that did not emit word timing. */
function uniformCharacterBoundaries(text: string, durationSec: number): BoundaryAlignment[] {
  const chars = [...text];
  if (!chars.length || durationSec <= 0) return [];
  let offset = 0;
  return chars.map((char, index) => {
    const startChar = offset;
    offset += char.length;
    return {
      kind: "character" as const,
      text: char,
      startChar,
      endChar: offset,
      startSec: durationSec * index / chars.length,
      endSec: durationSec * (index + 1) / chars.length,
    };
  });
}

/** Providers can round subtitle timestamps past the final decoded WAV sample. */
function normalizeBoundaries(boundaries: readonly BoundaryAlignment[] | undefined, durationSec: number): BoundaryAlignment[] | undefined {
  if (!boundaries) return undefined;
  return boundaries.flatMap((boundary) => {
    const startSec = Math.min(Math.max(0, boundary.startSec), durationSec);
    const endSec = Math.min(Math.max(startSec, boundary.endSec), durationSec);
    return endSec > startSec || boundary.startChar !== undefined || boundary.endChar !== undefined
      ? [{...boundary, startSec, endSec}]
      : [];
  });
}

function readAlignment(path: string): AlignmentFile {
  return readJson(path, YamlAudioAlignmentsSchema) as AlignmentFile;
}

function normalizeMeasurements(input: YamlAudioMeasurements | undefined): Map<string, TtsMeasurement | number | undefined> {
  if (!input) return new Map();
  return input instanceof Map ? new Map(input) : new Map(Object.entries(input));
}

type BoundaryTtsAdapter = {
  synthesizeWithBoundaries?: (req: Parameters<TtsAdapter["synthesize"]>[0]) => Promise<{
    path: string;
    durationSec: number;
    boundaries?: readonly BoundaryAlignment[];
    voice?: string;
  }>;
  cacheIdentityForVoice?: (voiceAsset: string) => string;
};

async function synthesizeWithOptionalBoundaries(
  tts: TtsAdapter & BoundaryTtsAdapter,
  request: Parameters<TtsAdapter["synthesize"]>[0],
): Promise<{ path: string; durationSec: number; boundaries?: readonly BoundaryAlignment[]; voice?: string }> {
  if (tts.synthesizeWithBoundaries) return tts.synthesizeWithBoundaries(request);
  return tts.synthesize(request);

}
interface LegacySourceLine { id: string; text: string; }

function readLegacySourceLines(episodeDir: string): LegacySourceLine[] {
  const path = join(episodeDir, "script.json");
  if (!existsSync(path)) return [];
  try {
    const raw = JSON.parse(requireText(path)) as { scenes?: Array<{ dialogue?: Array<{ id?: string; tts?: string }> }> };
    return (raw.scenes ?? []).flatMap((scene) => (scene.dialogue ?? []).flatMap((line) =>
      typeof line.id === "string" && typeof line.tts === "string" ? [{ id: line.id, text: line.tts }] : [],
    ));
  } catch {
    return [];
  }
}

function requireText(path: string): string { return readFileSync(path, "utf8"); }

function takeSourceLine(lines: readonly LegacySourceLine[], text: string): LegacySourceLine | undefined {
  const matches = lines.filter((line) => line.text === text);
  return matches.length === 1 ? matches[0] : undefined;
}

function readSourceAlignment(dir: string, id: string): readonly BoundaryAlignment[] | undefined {
  const candidates = [
    join(dir, `line-${id}.json`),
    join(dir, `line-${id}.alignment.json`),
    join(dir, `${id}.alignment.json`),
    join(dir, `line-${id}.words.json`),
    join(dir, `${id}.words.json`),
  ];
  for (const path of candidates) {
    if (!existsSync(path)) continue;
    try {
      const raw = JSON.parse(readFileSync(path, "utf8")) as unknown;
      const boundaries = Array.isArray(raw)
        ? raw
        : raw && typeof raw === "object" && "boundaries" in raw
          ? (raw as {boundaries: unknown}).boundaries
          : raw && typeof raw === "object" && "words" in raw
            ? (raw as {words: unknown}).words
            : undefined;
      if (!Array.isArray(boundaries)) continue;
      const normalized = boundaries.flatMap((boundary): BoundaryAlignment[] => {
        if (!boundary || typeof boundary !== "object") return [];
        const value = boundary as Record<string, unknown>;
        const startSec = typeof value.startSec === "number" ? value.startSec : typeof value.start === "number" ? value.start : undefined;
        const endSec = typeof value.endSec === "number" ? value.endSec : typeof value.end === "number" ? value.end : undefined;
        if (startSec === undefined || endSec === undefined) return [];
        const text = typeof value.text === "string" ? value.text : typeof value.word === "string" ? value.word : undefined;
        const kind = value.kind === "character" ? "character" : "word";
        return [{kind, startSec, endSec, ...(text ? {text} : {}), ...(typeof value.startChar === "number" ? {startChar: value.startChar} : {}), ...(typeof value.endChar === "number" ? {endChar: value.endChar} : {})}];
      });
      if (normalized.length) return alignmentForTake(YamlAudioAlignmentsSchema.parse({x: normalized}), "x");
    } catch {
      // Existing mouth-cue JSON and unrelated sidecars are not word alignment.
    }
  }
  return undefined;
}

function findMeasurement(measurements: Map<string, TtsMeasurement | number | undefined>, id: string, cacheKey?: string): TtsMeasurement | undefined {
  const raw = measurements.get(id) ?? (cacheKey ? measurements.get(cacheKey) : undefined);
  if (typeof raw === "number") return { durationSec: raw };
  return raw;
}

async function applyAudioSpeed(path: string, speed: number): Promise<void> {
  const temporary = `${path}.speed.wav`;
  const filters: string[] = [];
  let remaining = speed;
  while (remaining > 2) { filters.push("atempo=2"); remaining /= 2; }
  while (remaining < 0.5) { filters.push("atempo=0.5"); remaining /= 0.5; }
  filters.push(`atempo=${remaining}`);
  await execa("ffmpeg", ["-y", "-v", "error", "-i", path, "-af", filters.join(","), "-ac", "1", "-c:a", "pcm_s16le", temporary]);
  copyFileSync(temporary, path);
  const { rmSync } = await import("node:fs");
  rmSync(temporary, {force: true});
}

function languageOf(language: string): "en" | "hi" | "zh" {
  const languageCode = language.toLowerCase().split(/[-_]/)[0];
  if (languageCode === "en" || languageCode === "hi" || languageCode === "zh") return languageCode;
  throw new Error(`yaml audio: unsupported episode language "${language}"`);
}
