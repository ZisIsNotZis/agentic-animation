---
name: make-episode
description: Produce a deterministic narrated 2D episode from a story or existing episode.yml using this repository's canonical YAML, audio, performance, Remotion, and visual-QA workflow.
---

# make-episode

For arbitrary source prose, first use [text-to-episode](../text-to-episode/SKILL.md).
For production, use [production-pipeline](../production-pipeline/SKILL.md).
Read [docs/INDEX.md](../../../docs/INDEX.md) before edits.

1. Read the audience goal in [2_GOAL](../../../docs/2_GOAL.md). State the
   segment's expectation, reveal and character reaction before choosing calls.
   Inspect supplied reference footage for editing and performance; metadata or
   transcripts alone do not establish its visual craft. Mark unviewed references.
   Inspect category manifests and reuse approved assets; route missing puppets
   to [make-character](../make-character/SKILL.md).
2. Write or refine the single `episode.yml` with semantic IDs, relationships,
   direct dialogue, and typed plugin calls (`<actor>.<category>.<terminal>(...)`,
   subject-less `camera.*`/`effect.*`/`sound.*`/`music.*`, `<object>.prop.*`).
   Keep coordinates, plugin manifests, and renderer fields out of source.
   For recurring actors whose left-right order matters, use scene lanes as in
   [the club short](../../../tools/club-study/README.md). Recheck every contact after recasting.
3. Run `npm run anim -- check episodes/<slug>/episode.yml` and repair every
   error. Unsupported actions and missing assets become explicit work.
4. Run make/preview. Inspect stills and short clips for containment, camera,
   acting, gaze, speech mouth state, object continuity, effects, subtitles,
   audio, and layer order. Iterate at the owning layer.
   Then review the complete beat: what the viewer knows before each cut, the
   change each shot supplies, anticipation, voice delivery, silence and payoff.
   Record weak or merely readable performance as weak; technical gates do not
   establish appeal. Self-review before independent review or a taste request;
   continue independent authorized work while aesthetic questions are pending.
5. Render only after current visual/audio review; verify final MP4 streams,
   duration, dimensions, captions, loudness, and continuity.

The Markdown sources in the demo directory are worked inputs for
[text-to-episode](../text-to-episode/SKILL.md), not executable DSLs.

Completion: canonical YAML validates, requirements are mapped or reported, QA
is inspected, and final media checks pass.
