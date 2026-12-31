# agentic-animation

[独立接手与本机作品 / Handoff and local screenings](HANDOFF.md)

**English** | [简体中文](README.zh-CN.md) | [Project dashboard](dashboard.html) | [Rebuild K (中文)](evidence/tickets/SCREENING-D.md#在本机从空目录重建) | [Restore local files (maintainer)](docs/9_REPOSITORY_MAINTENANCE.md#recovering-the-k-working-set)

**Local screening**　Open `agentic-animation-evidence/screening-k.html` before reading on (four shorts, 54 seconds). The adjacent `screening-k-offline.zip` also contains standalone MP4s. This evidence folder is separate from the public checkout.

![agentic-animation](assets/logo.svg)

The goal is a reusable capability: a weaker model writes and stages commercial-grade Chinese 沙雕动画 on its own. What this repository ships is the code-driven toolkit that capability is exercised through — a written story becomes a narrated, deterministic 2D animated MP4; independent model production has **not** yet passed.

The target is AI-made **Bilibili commercial-quality 沙雕动画**: engaging stories,
expressive performance, exaggeration and editing that make viewers want to keep
watching. Existing demos establish parts of the technical foundation; that
audience-quality target has not yet been demonstrated. See [project status](AGENTS.md) and [production evidence](docs/0_ROADMAP.md).

**Every moving image is code — a layered puppet rig, typed performance calls and keyframes rendered by Remotion — with seeded, replayable motion and no generative video.** Exact rendered-frame identity across sessions remains an open issue. Generated stills are allowed for creating assets; motion never is. Story source, image generation, TTS, lip-sync, music and renderer are swappable adapters chosen in `anim.config.json`, and an optional Hindu-mythology corpus can be enabled with `ANIM_CORPUS_ROOT`.

## Showcase

Real episode renders, checked into the repository and playable on GitHub:

<video controls preload="metadata" width="640" src="https://media.githubusercontent.com/media/ZisIsNotZis/agentic-animation/main/episodes/ai-work-adventure/dist/ai-work-adventure.mp4"></video>
[Watch AI Work Adventure](https://media.githubusercontent.com/media/ZisIsNotZis/agentic-animation/main/episodes/ai-work-adventure/dist/ai-work-adventure.mp4)

<video controls preload="metadata" width="640" src="https://media.githubusercontent.com/media/ZisIsNotZis/agentic-animation/main/episodes/bailan-system/dist/bailan-system.mp4"></video>
[Watch Bailan System](https://media.githubusercontent.com/media/ZisIsNotZis/agentic-animation/main/episodes/bailan-system/dist/bailan-system.mp4)

<video controls preload="metadata" width="640" src="https://media.githubusercontent.com/media/ZisIsNotZis/agentic-animation/main/episodes/liu-secret/dist/liu-secret.mp4"></video>
[Watch Liu Secret](https://media.githubusercontent.com/media/ZisIsNotZis/agentic-animation/main/episodes/liu-secret/dist/liu-secret.mp4)

The figures and set the engine draws, from the provisional cast review
([`evidence/media/`](evidence/media/README.md)):

![athlete_a and gymnast_b figures and the badminton hall set, at render scale](evidence/media/cast-review-2026-10-23/cast-sheet.png)

## Quick start

Needs Node 20+, npm, `ffmpeg` and a POSIX shell. ComfyUI, Kokoro and Rhubarb are
optional and are reported by `anim doctor`, not required for the smoke path —
that path uses the checked-in `_placeholder` puppet.

```sh
git submodule update --init  # pinned third-party skills; docs:lint resolves their links
npm install                 # one install for the whole workspace
bash tools/setup.sh         # verify toolchain + install uv, fetch rhubarb, list optional services
npm run typecheck           # tsc --noEmit across packages
npm test                    # hermetic unit tests (core + studio + stage lock)
npm run anim -- doctor      # executable preflight: system + every adapter
npm run smoke               # canonical YAML check + make, in an isolated /tmp project
```

`npm run smoke` builds a minimal canonical `episode.yml` under `/tmp`, runs
`check` and `make`, and asserts the generated performance and audio manifests; it
never touches the checked-in episodes. For a first local film, stage a tea scene with water sounds and no dialogue outside the repository. The preview stops at five seconds. Watch tea.mp4 for the ending. Preparation generates missing sound cues in the draft. This uses the CPU and needs no speech account. With recorded speech available, try the [voiced comedy](episodes/comedy-checkin/README.md).

```sh
export ANIM_RENDER_DEVICE=cpu
draft="$(mktemp -d)/film"
(
set -e
node tools/tea-study/prepare.mjs "$draft"
for step in check make preview render-yaml
do
  npm run anim -- --cwd "$draft" "$step" episodes/tea/episode.yml
done
printf '%s\n' "$draft/episodes/tea/dist/tea.mp4"
)
```

For a longer example with one recurring character, [Free Admission](tools/club-study/README.md) combines a rally, a bar turn and tea in one episode.

### Record your own dialogue

Start with [the teacher and disciple](tools/comedy-study/cast/README.md) for eight takes or [the shopkeeper](tools/comedy-study/resale/README.md) for four in K (three in the earlier cut). Both support fresh recordings without archived audio.

Start with an episode.yml in a new episode directory. Print the recording sheet and put mono WAVs at the listed paths relative to that directory.

```sh
episode=episodes/my-story/episode.yml
npm run anim -- check "$episode" --recording-sheet
```

For archived WAVs without voice/, build and listen before editing. Keep audio/yaml-audio.json for [stale take checks](evidence/tickets/PREPARED-REUSE.md). With a voice/ directory, dir requires every listed take. Rebuild after replacing a recording. Silent dialogue fails before audio is overwritten. Reusing an unchanged WAV for different words or a different actor warns on rebuild while the previous preparation is available. The warning follows unchanged prepared WAVs even when voice/ is offline. Restore voice/ and rebuild with the new reading. Listen to verify the performance. Copy scripts from voice-pinned demos into a new directory before recasting.

```sh
(
set -e
export ANIM_RENDER_DEVICE=cpu RHUBARB_PATH="$PWD/vendor/rhubarb/rhubarb"
for step in make preview render-yaml
do
  npm run anim -- "$step" "$episode" --provider dir --voice-speed 1
done
)
```

`npm run anim -- --help` prints the full command tree. In `anim doctor`,
**FAIL** blocks preflight. Review **WARN** for the adapters your episode uses.
No story corpus is needed for a local script. [Preflight details](tools/README.md).

## What it can do now

- **`episode.yml` end to end.** One agent-authored script per episode; `check`,
  `make`, `preview`, `render-yaml` are the whole public surface.
- **Typed inline calls.** A procedure call sits at its synchronization point in
  the spoken text — it is cut out of the speech audio and the subtitles, so
  performance and dialogue cannot drift apart.
- **A physical motor.** Skeleton, reach, prop geometry, support surfaces and
  whole-body proposals under explicit invariants; a prop is carried, struck or
  dropped only where the geometry allows it.
- **Two-hand prop ownership.** A main hand that places, offers and strikes, and
  an off hand that binds, carries, sockets and retracts.
- **Camera as a cue.** `camera.follow(target, {sec, zoom})` emits per-frame keys,
  clamped to the stage.
- **Determinism as a contract.** Seeded PRNG, content hashes on every accepted
  artifact, and a 180-second benchmark as the regression check.
- **Swappable adapters.** `tts-edge`, `tts-kokoro`, `tts-espeak`, `tts-say`,
  `tts-dir`, `lipsync-rhubarb`, `imagegen-comfyui`, `music-raga`,
  `corpus-hindu-timeline`, `renderer-remotion`.
- **A category-plugin asset library.** `library/<category>/plugin.js` owns the
  category's semantics, `library/<category>/<name>/` holds each immutable asset;
  identity is the path (`action.slam`, `figure/athlete_a`).
- **Skills for the agents that operate it.** `.agents/skills/` carries the
  local procedures (make an episode, make a character, QA stills, audio QA,
  camera staging, the production pipeline); `tools/skill-audit.mjs` audits them.

## Architecture

One authored input, one compiled artifact, one renderer. Nothing downstream
re-reads the story.

```text
episode.yml -> validated source -> plugin discovery + measured audio timing
  -> performance IR -> Remotion frames -> QA -> MP4
```

```text
packages/
  core/        schemas (zod + exported JSON Schema), adapter interfaces, config
               loader, artifact store, seeded PRNG, motor, invocation, plugins
  cli/         the `anim` CLI: check, make, preview, render-yaml, doctor, char
  adapters/    one capability each: tts, lipsync, imagegen, music, corpus, renderer
  studio/      the Remotion project: puppet runtime, staging, placeholder cast
library/       category plugins and immutable assets (figure, set, prop, voice, ...)
episodes/      per-episode workspaces: episode.yml, sources, delivery MP4
py/            uv-managed Python sidecars (Kokoro TTS, part cutting)
tools/         setup, doctor, the heavy-stage lock, QA and measurement scripts
docs/          the source of truth: problem, goal, requirements, contracts, pipeline
```

`packages/core` is the contract; `packages/cli` is the only entry point;
`packages/studio` consumes only the compiled performance IR. Coordinates, rig
mechanics, procedure recipes and timing defaults belong to assets and compiler
contracts, never to the episode script. Deprecated authoring forms are rejected
rather than translated.

[`docs/INDEX.md`](docs/INDEX.md) owns document precedence: lower index is closer
to purpose and wins on conflict; [`docs/6_ARCHITECTURE.md`](docs/6_ARCHITECTURE.md)
is the master design and [`docs/9_PIPELINE.md`](docs/9_PIPELINE.md) the operating
order.

## Develop

```sh
npm run typecheck           # tsc --noEmit
npm test                    # docs lint + core, studio and stage-lock unit tests
npm run test:all            # adds tests under packages/adapters/*
npm run docs:lint           # documentation structure and source zones
npm run schemas             # regenerate docs/schemas/*.json from the zod schemas
npm run validate:episode-yaml -- episodes/<slug>/episode.yml
node tools/prop-track.mjs episodes/a-badminton/performance.json shuttle 2.8 3.7
```

There is no CI: the gate is `npm run typecheck && npm test && npm run smoke`, run
locally on the machine that changed the tree. Editing an asset or a contract means
updating its owning document in the same change.

## Contribute

Issues for reproducible bugs and design questions; pull requests that change
public behaviour update the owning document in `docs/` and carry a focused test
or measured evidence. See [CONTRIBUTING.md](CONTRIBUTING.md) and
[`docs/9_REPOSITORY_MAINTENANCE.md`](docs/9_REPOSITORY_MAINTENANCE.md).

## Roadmap

[AGENTS.md](AGENTS.md) sets priorities. [The roadmap](docs/0_ROADMAP.md) holds verdicts and open tickets. Earlier engine/art milestone passes establish bounded technical
capabilities; they do not establish compelling comedy or commercial quality.
The [original comedy probe](episodes/comedy-checkin/README.md) exercises writing,
performance and direct edits through the existing engine, with isolated art
studies and separately recorded review limits.

Honest limits: the checked-in episodes are demonstrations, not a product or a
finished film; the DSL, schemas and IR are expected to break; render
non-determinism across sessions is an open ticket. The full record is
[`docs/0_ROADMAP.md`](docs/0_ROADMAP.md).

## License

GNU Affero General Public License v3.0 only — see [LICENSE](LICENSE).
