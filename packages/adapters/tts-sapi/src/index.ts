import { existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { execa } from "execa";
import {
  notReadyCheck,
  type AdapterRegistration,
  type Check,
  type TtsAdapter,
  type VoiceInfo,
} from "@anim/core";

const ID = "sapi";

/**
 * Windows `System.Speech` (SAPI) → WAV. Offline, no network, no install step.
 *
 * Two behaviours matter for timing correctness and are done here, not in the
 * caller:
 *
 * 1. **Leading/trailing silence is trimmed.** SAPI pads every utterance with a
 *    long head/tail of silence (measured ~+0.3–0.6 s per line, and the tail is
 *    much larger than that on some lines). The YAML compiler derives each line's
 *    end from the MEASURED take duration (`compiler/index.ts` — `end = round(start
 *    + timing.durationSec)`), so untrimmed padding silently lengthens the film
 *    and leaves dead air between lines. Internal pauses are preserved: only the
 *    two ends are cut.
 * 2. **The PS1 written to disk carries a UTF-8 BOM.** PowerShell 5.1 otherwise
 *    decodes an extension-less script as GBK and fails with a ParserError on any
 *    Chinese literal.
 *
 * Intended for local preview/verification. SAPI voices are OS-licensed, so this
 * is not a release path for monetized video (DECISIONS.md rule 4, same posture
 * as tts:say).
 */

/** Threshold for "this sample is speech". Matches a 16-bit amplitude ~1000. */
const SILENCE_THRESHOLD = "-30dB";

/**
 * Provides a voice delivery identity so the audio stage keys its cache on this
 * adapter's output rather than reusing whatever WAV already sits at the stable
 * take path (that path held the silent placeholders before this adapter existed).
 * Bump the suffix when the synthesis or trim recipe changes.
 */
const adapter: TtsAdapter & {cacheIdentityForVoice(voiceAsset: string): string} = {
  id: ID,

  cacheIdentityForVoice(voiceAsset: string): string {
    return `${ID}:${voiceAsset}:trim-v1`;
  },

  async synthesize(req): Promise<{ path: string; durationSec: number; voice?: string }> {
    if (!req.text.trim()) throw new Error("tts:sapi — empty text");
    if (process.platform !== "win32") {
      throw new Error(`tts:sapi — System.Speech is Windows-only (platform: ${process.platform})`);
    }
    mkdirSync(dirname(req.outPath), { recursive: true });
    const raw = `${req.outPath}.sapi-raw.wav`;
    let reportedVoice: string | undefined;
    const script = join(tmpdir(), `anim-sapi-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.ps1`);
    writeFileSync(script, `\uFEFF${sapiScript(req.text, req.voice, raw)}`, "utf8");
    try {
      const run = await execa("powershell.exe", [
        "-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-File", script,
      ], { reject: false, timeout: 120_000 });
      if (run.exitCode !== 0 || !existsSync(raw)) {
        const detail = run.stderr || run.stdout || `exit ${run.exitCode}`;
        throw new Error(`tts:sapi — synthesis failed: ${detail.split(/\r?\n/)[0]}`);
      }
      // Enforce attribution before the take is trimmed into its final path: an
      // unnamed voice must fail here, never become a blank provenance field.
      reportedVoice = parseSapiVoice(run.stdout);
    } finally {
      rmSync(script, { force: true });
    }
    // Trim head/tail silence, keep internal pauses, normalise to mono PCM.
    await execa("ffmpeg", [
      "-y", "-v", "error", "-i", raw,
      "-af", [
        `silenceremove=start_periods=1:start_duration=0:start_threshold=${SILENCE_THRESHOLD}:detection=peak`,
        "areverse",
        `silenceremove=start_periods=1:start_duration=0:start_threshold=${SILENCE_THRESHOLD}:detection=peak`,
        "areverse",
      ].join(","),
      "-ac", "1", "-c:a", "pcm_s16le", req.outPath,
    ]);
    rmSync(raw, { force: true });
    return { path: req.outPath, durationSec: await probeDuration(req.outPath), voice: reportedVoice };
  },

  async listVoices(lang: string): Promise<VoiceInfo[]> {
    if (process.platform !== "win32") return [];
    const run = await execa("powershell.exe", [
      "-NoProfile", "-NonInteractive", "-Command",
      "Add-Type -AssemblyName System.Speech; " +
      "(New-Object System.Speech.Synthesis.SpeechSynthesizer).GetInstalledVoices() | " +
      "ForEach-Object { $_.VoiceInfo.Name + '|' + $_.VoiceInfo.Culture.Name }",
    ], { reject: false });
    const voices: VoiceInfo[] = [];
    for (const line of run.stdout.split(/\r?\n/)) {
      const [name, culture] = line.trim().split("|");
      if (!name) continue;
      const voiceLang = (culture ?? "").split("-")[0] ?? "";
      if (lang && lang !== "*" && voiceLang && !voiceLang.toLowerCase().startsWith(lang.toLowerCase().slice(0, 2))) continue;
      voices.push({ id: name, name, lang: culture ?? name });
    }
    return voices;
  },

  async doctor(): Promise<Check[]> {
    if (process.platform !== "win32") {
      return [
        notReadyCheck(
          `tts:${ID}`,
          `System.Speech is Windows-only (platform: ${process.platform}).`,
          "Use tts:edge / tts:kokoro on this host; tts:sapi is a local Windows preview path.",
        ),
      ];
    }
    const checks: Check[] = [];
    const voices = await this.listVoices("zh").catch(() => [] as VoiceInfo[]);
    checks.push({
      name: `tts:${ID} System.Speech`,
      ok: true,
      detail: voices.length
        ? `offline SAPI voices: ${voices.map((v) => `${v.name} (${v.lang})`).join(", ")}`
        : "System.Speech loaded; no zh voice installed (synthesis falls back to the system default voice)",
    });
    const ffmpeg = await binOk("ffmpeg", ["-version"]);
    checks.push({
      name: `tts:${ID} ffmpeg`,
      ok: ffmpeg,
      detail: ffmpeg ? "ffmpeg present (silence trim + PCM normalise)" : "ffmpeg not found",
      ...(ffmpeg ? {} : { fix: "Install ffmpeg 6.x+ and put it on PATH." }),
    });
    return checks;
  },
};

/**
 * The PS1 body. The text/voice/out literals are single-quoted; `'` becomes `''`
 * in PowerShell. Voice selection is best-effort: a config voice id like
 * `zh-CN-YunxiaNeural` is not a SAPI voice, so we fall back to the first
 * installed voice whose name/culture matches the requested language, then to the
 * engine default.
 *
 * `Write-Output` reports the voice actually used. Read it from `$s.Voice`: that
 * property already *is* a `System.Speech.Synthesis.VoiceInfo`, so `.Name` is the
 * voice name. There is no nested `VoiceInfo` — `$s.Voice.VoiceInfo.Name` is
 * always the empty string, which is exactly what this script used to print
 * (a bare `VOICE=`) while the docstring claimed otherwise. The name is now read
 * twice, before and after `Speak`, so the caller can require a non-empty,
 * self-consistent report instead of trusting one silent read.
 */
export function sapiScript(text: string, voice: string, outPath: string): string {
  const quote = (value: string): string => `'${value.replace(/'/g, "''")}'`;
  return [
    "$ErrorActionPreference='Stop'",
    "Add-Type -AssemblyName System.Speech",
    "$s = New-Object System.Speech.Synthesis.SpeechSynthesizer",
    `$wanted = ${quote(voice)}`,
    "$installed = @($s.GetInstalledVoices() | ForEach-Object { $_.VoiceInfo.Name })",
    "$pick = $null",
    "if ($wanted -and ($installed -contains $wanted)) { $pick = $wanted }",
    "if (-not $pick) { $pick = $installed | Where-Object { $_ -match 'Huihui|Chinese|Zh' } | Select-Object -First 1 }",
    "if (-not $pick) { $pick = $installed | Select-Object -First 1 }",
    "if ($pick) { $s.SelectVoice($pick) }",
    "Write-Output ('VOICE=' + $s.Voice.Name)",
    `$s.SetOutputToWaveFile(${quote(outPath)})`,
    `$s.Speak(${quote(text)})`,
    "Write-Output ('VOICE_AFTER=' + $s.Voice.Name)",
    "$s.Dispose()",
  ].join("\r\n");
}

/**
 * Pull the voice name out of the PS1's stdout. `VOICE=` is the pre-speech read and
 * `VOICE_AFTER=` the post-speech read; both must be present, non-empty and equal.
 * Anything else throws: a take with no attributable voice is an error, not a
 * silently blank provenance field.
 */
export function parseSapiVoice(stdout: string): string {
  const read = (key: string): string | undefined => {
    const match = new RegExp(`^${key}=(.*)$`, "m").exec(stdout);
    return match ? (match[1] ?? "").trim() : undefined;
  };
  const before = read("VOICE");
  const after = read("VOICE_AFTER");
  if (!before) throw new Error("tts:sapi — voice was not reported (the engine returned an empty voice name)");
  if (!after) throw new Error("tts:sapi — voice was not reported after synthesis (no VOICE_AFTER line)");
  if (before !== after) throw new Error(`tts:sapi — voice changed during synthesis: before "${before}", after "${after}"`);
  return before;
}

async function probeDuration(path: string): Promise<number> {
  const { stdout } = await execa("ffprobe", [
    "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", path,
  ]);
  return Number.parseFloat(stdout.trim());
}

async function binOk(bin: string, args: string[]): Promise<boolean> {
  try {
    const r = await execa(bin, args, { reject: false });
    return r.exitCode === 0;
  } catch {
    return false;
  }
}

export default { kind: "tts", adapter } satisfies AdapterRegistration;
