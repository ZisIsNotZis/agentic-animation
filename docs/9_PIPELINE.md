# INFERRED

## Assets-first production pipeline

### 1. Inventory the story

Map cast, locations, props, acting, camera, voices, effects, cues and layers
to assets or explicit production tasks. Turn narration into playable dialogue.

### 2. Prepare assets

Before rigging, judge silhouette, scene, focus, palette and light in a composed
keyframe. Assess appeal and function separately. Follow the [roadmap](0_ROADMAP.md)
and [comparison budget](2_GOAL.md).

Build or select approved category assets before script lock. Figures need
native 30-45 degree views, complete rigs, sockets, hand shapes, eye/mouth/face
sets, and compatible actions. Locations need detailed layers and semantic
staging metadata. Procedures need typed calls, timing, claims, and recipes.

Generate contact sheets and motion previews; inspect them multimodally. Audit
voice profiles with representative emotional lines. Completion: every selected
asset passes visual/audio QA and has no placeholder or no-op behavior.

### 3. Author and validate YAML

Write only the language in [7_DSL](7_DSL.md). Use location relationships
and facing; let staging own coordinates. Put calls at exact dramatic/audio
boundaries. Run `anim check` continuously. Both check and make verify the names, kinds and files of sound and music cues emitted by their own compiled timeline. A conditional cue absent in a dry run is checked when measured timing triggers it. Make compiles with measured timing and verifies these cues before publishing replacement dialogue. Completion: zero unresolved calls,
invalid spans, resource conflicts, or legacy fields.

### 4. Build audio-authoritative timing

Split dialogue at braces and voice changes. Measure takes, schedule calls, verify captions, lips and events against the mix. Duck music under speech and normalize loudness.
For a new episode, `check --recording-sheet` prints relative mono WAV paths, speakers and words. Pipe a successful listing to `node tools/comedy-study/listen.mjs` to print an offline listening page. Save beside episode.yml for relative playback of raw voice/ takes. Compare by ear before make. Playback does not certify wording or final timing. With `--provider dir` and an episode `voice/` directory, make, preview and render-yaml require every listed recording and read it again before each build. Report missing, unreadable and silent takes separately with speaker and words. Warn when byte-identical recordings serve different speakers or lines, including on first use. Use `--voice-speed 1` for recorded pace. Without that directory, a positional WAV can bootstrap an archive with no preparation. Once prepared, positional reuse requires the same take ID, speaker and cache key (words, voice, speed, profile and compiler version). On mismatch, use an exact keyed source or a fresh recording. Reject stale files before replacing their preparation. When voice/ is absent, retain earlier raw recording associations only for reused positional takes. Store the prepared WAV digest alongside the raw digest. Drop the association on a prepared digest mismatch. Earlier artifacts without that digest can only be checked by path. Warn again if their original actor or words disagree with the script. Decode reused and newly prepared speech before publication. Reject silent or unreadable dialogue with its source, actor and words, leaving ellipsis pauses alone. For dir recordings use one gain per actor after a 60 Hz high-pass. Aim the loudest measurable take at −17 LUFS and limit gain by the highest true peak (−2 dBTP). A short take with no integrated reading still contributes its peak. With no measurable loudness, avoid boosting.
The resale study also accepts `--resale --coupon` before the recording mode. In a disposable draft it replaces the sale with a thank-you coupon and reveals its spending requirement on the reaction beat. Keep both earlier screenings intact.
The disposable `--cast --ink` study holds the reprimand through the pause and hides the arithmetic. Compare against the same eight prepared takes and unchanged camera timing.
The optional offline recording study `tools/comedy-study/plea.py D OUT` reads only the two verified request clips from a fresh ink draft D. It writes replacement WAVs to a new directory OUT. Copy them into the disposable episode audio directory before check. No Python dependency for ordinary builds.

A measured bake with a missed racket strike, rejected bar grip or no transfer at or after an authored handover fails make, preview and render-yaml before replacing prepared takes. Inspect the scene, prop and cue time. Allow the pickup to finish and check earlier releases. Late transfers remain warnings.
For archived --cast and --resale studies, --takes DIR reads the five or three named WAVs from a flat local directory instead of episode audio. Check each against DIR/SHA256SUMS and decode it before creating a draft. Keep the archive outside Git. Read the original cast script for line matching without copying the original episode. The comedy study preparer accepts `--record` after `--cast` or `--resale` for an empty voice directory, the staged cast and script, and recorded pace. No archived takes are read. The eight-take cast script splits the opening number, ledger change and final request at recording boundaries. The opening close-up starts with the second take. Earlier seven-take drafts keep their original scripts. Spoken WAVs with no finite peak after mono filtering fail preflight before output changes. The generated audio preparation remembers the first speaker and cleaned text for each local WAV by SHA-256 across consecutive preparations. Moving a recording with its line is safe. Reusing the same bytes for different words or a different speaker warns on every build even after renaming. This does not verify speech. Re-encoding the file, omitting it from a build or removing the preparation resets the comparison. Recheck the words after script edits. Keep original recordings outside version control.
Silent beats advance time without consuming a speech event. Match each voiced
take to its scene, speaker, interruption status and words in occurrence order.
Audio, captions and mouth cues share that match even if an earlier take has
no mouth analysis. Prepare replacements in isolation. Reject missing or unreadable takes before replacing any stable take or its preparation manifest. Keep valid reusable caches for retries. Only non-silent takes count as spoken in check and make. Audio preparation reports pauses separately.
Rhubarb removes its temporary transcript directory after each analysis, including on errors. Compiled visemes use absolute timeline seconds. At each video frame, sample
the cue containing frame / fps, including after silent beats and scene cuts.
For screening D, `node tools/prepare-screening-d.mjs NEW_ROOT [TAKES]` verifies the fixed ten-file archive and original register film before creating four independent projects. Keep the revised request out of the other cuts. Prefix NEW_ROOT with `--edition-e` for the gift and cheering cuts. Offline screening E exports separate feedback keyed by the four original movie hashes. Use `--edition-f` for gift, duck-and-landing club and silver payroll with current captions. F exports its own hash-bound feedback. Use `--edition-g` for the moving coupon and separated racket recoveries with F’s master and payroll. G asks about actual sound and the rally only after all free recalls. G offers an optional user-initiated Web Audio output route. Returning to native playback restarts only the current film and flags that change in the record. H uses the lifted coupon and stung ending. I adds the landing cue and register insert. J changes only the counter reply levels and the timing of the guest’s boast relative to I. Use `--edition-h`, `--edition-i` or `--edition-j`. K (`--edition-k`) changes only the payroll opening to show the elder asleep. Keep J’s questions and order, export K separately. Assemble under a temporary sibling and rename only after all four projects succeed. On a setup error retry the same destination. Never replace existing work. Standard CLI steps and single episode inputs apply in each root.
The payroll transfer study uses four isolated dialogue intervals from the verified original M7 film or a fresh dir recording sheet at original speed. Stage a held register, pass it to the clerk before the deduction and show the ruling before the reaction. The optional --strike cut states the register deadline without naming the penalty, then shows the intact allowance before the till sounds and crosses it out. The --silver variant keeps that timing and gives the supervisor silver hair and a beard in the draft only. The --brush comparison names the elder responsible for the one-quarter-hour deadline, spells out the three-quarter-hour overrun at the ruling and fills the pause before the clerk’s reply with a moving red brush and matching sound. Keep the debtor and amount hidden until the ruling sequence. The original film stays intact.
The optional club study `--court` stages a racket exchange, a view along the bar axis and a final charge for trying to avoid the meter. Keep existing screenings available. The projected bar, supports and grasp share a pivot. Flared braces leave the hanging silhouette clear. The yard sign ties free admission to the next event. Reactions must have a visible cause. The --encore variant includes the same court and adds a front-view apparatus pictogram, a request for another turn and a private boast before the bill. Keep the breath cues and charges at the same times.
Study preparation fills missing generated sound and music cues in the draft only, preserving existing recordings. In the source library, `npm run cues` generates two nasal inhales separated by 60 ms (`sound.sniff()`), an open-mouth gasp that swells after onset and fades before the bell (`sound.gasp()`), a two-note reply (`sound.double_take()`) and a till bell (`sound.till()`). Passing an actor to `sound.sniff(actor)` or `sound.gasp(actor)` adds two nasal intakes or one mouth intake on a front-facing figure with matching breath artwork. Start `sound.water()` alongside the 2.4 s `action.pour` to hear the fine splash and rising cup resonance during the tilt. The bar study pairs `sound.bar_turn()` with its swing for contact and air movement. Once per scene, call `sound.shuttle(shuttle)` to hear subsequent strikes on that prop. The compiler times each tap from `projectile.struck`. Misses and settling stay silent.

Edge TTS retries at most eight times with capped backoff and a 30-second
deadline per request; exhausted errors surface the last cause and preserve
completed chunks. Execute builds with a finite deadline/cancellation path and
collect their result; preserve cache on cancellation. Retry behavior is not
permission for unattended infinite work. Art comparisons reuse frozen audio
rather than silently requesting new takes.

### 5. Compile performance

Discover ordered category plugins, resolve staging, procedures, constraints, and generic tracks into immutable IR.
Compilation must fail on missing assets, incompatible rigs, overlapping claims,
impossible ownership, and unmatched spans. Completion: renderer input contains
all visible body/face/gaze/object/camera/effect tracks and provenance hashes.

### 6. Inspect short passes

Render representative stills and short clips around entrances, interactions,
interruptions, span actions, expressions, close-ups, and transitions. Inspect
framing, continuity, gesture readability, eye direction, subtitle timing, lip
motion, voice naturalness, and audio balance. Fix assets or YAML at their owning
layer and repeat several passes. Completion: sampled source calls are visibly
and audibly present at their authored synchronization points.

The adventure contact sheet checks only assets referenced by that episode. Run `node --import tsx tools/asset-qa/call-coverage.ts EPISODE_DIR` then `node --import tsx tools/asset-qa/visual-sampling.ts EPISODE_DIR`. Match current syntax and exact occurrences against the compiled build. Both checks save reports under build/asset-qa before returning failure for missing coverage or samples. For rapid contact also inspect contactWindows in the sampling report. These show baked hand ownership changes and projectile strikes with two neighboring frames on each side, clipped to the scene. Neither timing nor ownership certifies visible contact. Every inline call must
resolve to at least one renderer-consumed track or audible cue. Visual calls
must pass an obviousness review at their start, peak, and recovery frames: a
compiled event with no perceptible frame difference is a failed asset. Camera
calls change framing; body calls change silhouette; gaze/face calls change eye
or facial geometry; prop calls show the object and preserve continuity. The
receipt enumerates every occurrence, not only each procedure name, and records
the three sampled frames plus a human verdict. Missing samples or failed
verdicts block delivery; contact sheets are reviewed at delivery resolution.

Character QA also blocks on connected joints at every sampled pose, consistent
limb outlines without visible rig markers, readable eye contact, and distinct
face silhouettes across emotion families. Speech previews must show a
deterministic open/closed mouth cadence. Scene QA samples every location family,
checks actor/background layer order, and confirms target-bound effects are centered
on their actor or object rather than the canvas.

### 7. Benchmark before full render

For art-upgrade milestone comparisons, use the bounded short-pass budget in
[0_ROADMAP](0_ROADMAP.md), not the long-form benchmark.

For long-form production, render the first 180 seconds at 1280x720, 24fps,
four workers. Compare wall time, peak RSS, crashes, and visual output against
the current accepted baseline of 452 seconds and 744 MB peak RSS. A material regression requires diagnosis before
full render. Keep configurable concurrency (default one worker); do not run
model generation beside Chromium rendering.

This four-worker pass measures throughput only, and its pictures are not
reproducible: two consecutive four-worker renders of the same episode differed
in 45 of 258 frames, while two one-worker renders were byte-identical. So do not
treat a pixel difference between a four-worker benchmark and a one-worker
delivery as a regression — re-render the suspect span at one worker before
judging. Only the one-worker output is a delivery artifact.

### 8. Render and final QA

Render the full video from the inspected IR and canonical mix. Verify duration,
streams, subtitle content, representative frame contact sheet, audio loudness,
and absence of frame exits or continuity jumps. Deliver only after inspecting
the final artifact, not merely after a successful process exit.

The committed render defaults are 1280x720 and **one** worker — concurrent
workers can rasterize a frame differently. Even one worker gives no
byte identity guarantee. The manifest camera omits the CSS will-change transform hint to reduce [measured raster variation](../evidence/tickets/CAMERA-RASTER.md) during cuts. The yaml-make input hash covers the episode, prepared timing and mixed WAV bytes, excluding audio provenance and reuse counts. It does not fingerprint the renderer or asset library. Explicit CLI dimensions, frame rate, CRF, and thread overrides
remain supported (`--threads 4` for bulk previews). Generated
audio, video, manifests, screenshots, and render caches stay ignored; all
temporary QA output belongs under `/tmp`. Effort-bearing comparison evidence
must also have a verified durable external bundle before cleanup; recovery and
revision-binding requirements for current character work are in
[ART_CHARACTER_M2](../evidence/art/ART_CHARACTER_M2.md).

### 9. Delivery encoding policy

Goal: smallest file at fair-enough quality. `render-yaml` re-encodes the
Remotion intermediate in the final mux (never `-c:v copy`). Stills and motion capture use PNG to keep text and fine outlines free of JPEG artifacts before encoding.

- 1280x720, constant 24fps (CFR — VFR is rejected for player/editor
  compatibility), rendered by one Remotion worker (`render.concurrency`, default
  1). Compare decoded frames and audio as well as file hashes.
- Codec by availability: AV1 (`libsvtav1` crf 33 preset 8, g 240) > H.265
  (`libx265` crf 28) > H.264 (`libx264` crf 20). `render.encode.codec`
  requests one. `auto` probes. Apply defaults after encoder selection, including fallback. Numeric presets apply to AV1. H.26x uses named presets.
  `render.encode.crf` controls the final pass. CLI `--crf` controls the intermediate.
- Audio AAC 128k, MP4 with `+faststart`, opt-in `--soft-subs` for a `mov_text` track,
  visible captions and the soft track share the measured onset. During mixing only, skip leading silence below −56 dB lasting at least 200 ms if at least 500 ms of caption remains. The optional speech event captionStart is absolute seconds. Keep speech, mouth, action and end times unchanged. MP4 audio and optional subtitle language tags follow the episode language (zh, en or hi including regional variants, otherwise undetermined). Voice default
  `tts.speed` 1.2.
- Existing checked-in/frozen deliveries stay preserved; this encoding target
  does not itself authorize overwriting them.

`anim make episode.yml --voice-speed <n>` and `anim render-yaml episode.yml
--voice-speed <n>` override the configured `tts.speed` for this canonical run.
The value must be greater than zero. Inline `voice.speed(...)` calls take
precedence for their subsequent dialogue chunks.

### Pinned TTS provider for an accepted delivery

The configured `adapters.tts` default stays **`edge`** for every episode. Four
override it, pinned to **`tts:sapi`** in `PINNED_TTS_PROVIDER`
(`packages/cli/src/commands/yamlPipeline.ts`) because their delivered takes match
only the sapi voice identity: `comedy-checkin`, `comedy-checkin-2shot`,
`comedy-checkin-2shot-b` and `showcase-props`. Another voice means different WAV
bytes, durations and timeline. A cache hit for another provider can replace
the delivered voice even when every line matches. The pin prevents this on
`showcase-props` where alternate recordings exist. A failed preparation keeps
the prior takes and manifest. This guarantee ends when preparation commits,
before compilation and mixing.

- An explicit `--provider` contradicting a pin is **refused**, not honoured; an
  explicit `--provider sapi` is accepted, and `anim.config.json` remains `edge`.
- **Each take records the voice that made it.** The sapi adapter reads
  `$s.Voice.Name` before and after `Speak` (`$s.Voice.VoiceInfo.Name` does not
  exist) and fails on an empty or changed report. Takes carry it as `voice`
  beside `voiceAsset`; engines that cannot name one omit it, schema rejects `""`.
- SAPI needs a full ffmpeg first on `PATH`: `.tools/ffmpeg` is Remotion's
  `--disable-filters` build, lacks `silenceremove`, so trimming fails first.
- The pin buys the *right voice*, not idempotence: runs report `unmatched 0` and
  keep takes and `dist/` byte-identical, yet rewrite `audio/yaml-audio.json`,
  `performance.json` and `audio/yaml-mix.wav`. Re-running `make` is never a
  no-op: back up takes and `dist/` first. Re-recording elsewhere means dropping
  the `PINNED_TTS_PROVIDER` entry, which voids the delivery.

### Debug overlay

`ANIM_RENDER_DEVICE=cpu` selects Chromium's software SwiftShader-on-ANGLE
backend, software compositing and full raster tiles (disable-gpu-compositing and disable-partial-raster). It disables hardware video encoding. The
unset mode retains EGL, unknown values fail before launch. `ANIM_BROWSER` selects an
installed Chromium executable. On Linux the renderer then checks installed Playwright Chromium builds in descending revision order under PLAYWRIGHT_BROWSERS_PATH or the user cache, then the local Remotion shell. This is the canonical Remotion renderer: verify
the software backend before production under the GPU pause.
`renderPerformanceStill(path, outPath, frame)` renders one exact frame through
that same preparation, preload and device policy; `renderPerformanceStillWith`
adds a caller-chosen studio entry, part of the prepared-composition cache key,
so two studio trees over one manifest never share a prepared composition.
`ANIM_DEBUG_PHYSICS=1 render-yaml …` draws the engine's beliefs onto the
video: figure box + ground line, collider torso/head, hand anchors, the
motor reach point, prop boxes with their grab radius, and a frame counter.
Use it to check contact and grips by eye — what the boxes say is what the physics uses. The actor div border/ground line (debugDiv) shares the flag.

### Operating rule

Docs define intent, assets encode reusable craft, YAML directs performance, IR
proves compilation, and Remotion only renders. When a discovery changes public
semantics, update docs first. Implementation work is delegated in disjoint
paths; the integrating agent owns review and end-to-end evidence.
