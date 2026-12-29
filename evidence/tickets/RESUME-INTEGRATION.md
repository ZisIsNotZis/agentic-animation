# Canonical production recovery and CPU integration receipt

## Goal and boundaries

Resume story-to-code-driven animation, preserving the accepted serve rather
than declaring the demonstrations finished productions. The inherited quality
bar is visible correctness at normal size, with actual independent frame review.
The current GPU hard pause is authoritative in `docs/2_GOAL.md`.

## Environment and canonical path

Windows, Node24.22.2/npm12.2.2. Dependencies installed from the locked tree via
`npm.cmd ci --allow-remote=all`; no dependency update or broad audit fix.
Portable FFmpeg/ffprobe9.0.2 reside under
`D:/tmp/animation-tools/ffmpeg-9.0.2-essentials_build/bin`; PATH overrides are
process-local. The frozen serve probes as AV1,1280x720,24fps,5.5s, video only.
That silent sample is not evidence of narration/lip-sync quality.

Canonical `check` and `make` for `episodes/a-badminton/episode.yml` pass.
`tools/prop-track.mjs` confirms struck2.207s/[-533,-447] and
settled3.717s/[476.56,691], matching its accepted identity. The eight descent
sudden-move warnings remain exposed and documented; none was suppressed.

`preview` initially failed because renderer containment used POSIX string
prefixes on native Windows paths. Native `relative`/`sep`/`isAbsolute` fixes
preserve traversal rejection and missing-art failure. Windows absolute audio
paths likewise now use `isAbsolute` rather than a slash-prefix heuristic.
Preload tests went from3 red to7 green; all14 renderer adapter tests and3
actual CPU PCM/audio-path tests pass. The repaired canonical path produced the
new rally preview, not merely a mocked render.

The preview used the existing `ANIM_BROWSER` override to system Edge after a
Chrome download failed. On receipt of the user's GPU hard pause, manager killed
its preview PowerShell PID34168 (exit15) without waiting for completion.
No project Remotion/node/headless-browser/FFmpeg residue remained in the
subsequent process check. Unrelated standard-profile Edge processes were left
alone. A five-second preview remains saved for CPU-only inspection; it is not
claimed as a normally completed final5.7s render.

## Tests and false-green correction

Initial complete run:345 tests,344 pass,1 failure from a test scanning
`D:\D:\vibe\agentic-animation\packages`. Native file URLs now use
`fileURLToPath`, including related CPU asset-QA scripts. Optional render encode
is omitted when undefined, with a test preserving explicit encode forwarding.

The documentation lint previously claimed clean with **0 files** because CMD
preserved single quotes in its shell Git glob. It now uses argv-based Git
invocation, scans136 authored Markdown files, and has an isolated-repository
regression test that proves an invalid H1 is rejected. Its newly exposed broken
links/source-zone/date-identity issues were repaired or routed to the existing
revision evidence; fixed third-party submodules were initialized, not edited.

Final integrating command (process-local FFmpeg PATH, no GPU path):
`npm.cmd test`, then `npm.cmd run typecheck`, then `npm.cmd run smoke`, with
exit checks between them. **All exit0;346/346 tests pass; smoke check/make
passes.** `git diff --check` passes. Full output remains at
`.agents/identities/manager/process/powershell/2026-11-12T09-55-26.016656.txt`.
The CLI and adapter scoped tests above are additional to the main npm suite.

## Actual outcome, not a test proxy

R8's measured interception window and14 old-episode digest comparisons are in
[R8-INTERCEPTION](R8-INTERCEPTION.md). Independent real-picture review rejects
the new rally, despite two struck events and empty diagnostics:
[R8-VISUAL-REVIEW](R8-VISUAL-REVIEW.md).

The subsequent real-SVG CPU diagnosis found projected side artwork and
unprojected declared joints; the isolated correction and its still-failing
whole-body bake are recorded in
[R8-PAINTED-CONTACT](R8-PAINTED-CONTACT.md). No original figure or accepted
episode was overwritten. Next work is the corrected draft's pickup/strike
continuity, followed by new actual visual evidence through an allowed path.
This receipt does not approve the rally, any asset replacement, public release,
GPU restart, or untested audio quality.
