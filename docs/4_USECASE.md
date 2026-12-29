# EXPLICIT

- Slice A's serve is accepted; the person judges whether a shot *reads* as
  badminton, and they accepted it with “not very natural” as an observation.
- Vertical improvement: a slice is accepted at the level where it can be judged,
  and the next cut goes deeper.

# INFERRED

## P0 · turning a story into an episode

An agent receives prose, a markdown document or a theatrical script and returns a
rendered episode. The flow is the pipeline's, not this document's
([pipeline](9_PIPELINE.md)): map the story onto actors, locations, objects and
beats; bind library assets; author `episode.yml` with semantic calls; run
`check`, then `make`; inspect stills at the beats; `render-yaml`; verify the
media. Technical delivery requires compilation, authored cues in `audio.cues`
and independent visual review. Audience acceptance additionally requires the
intended narrative and performance to work in the actual voiced clip.
To reproduce the second screening, add `--trial` after `--cast` or `--resale` before any recording options, or after the club draft path. For the separate chin comparison use `--cast --chin` instead. Each prepares an editable draft for the same four commands. Omitting the cut keeps the original.
For the resale draft, show the clerk holding and dropping the cup before pickup. Retime only the identified archived opening take. Let the impact finish before the first word. Keep the words, total length and handoff cue intact. Fresh recordings retain their own pauses.

The current production probe is a complete comic beat: establish an expectation,
reveal a contradiction and show a character's reaction. Judge writing, drawing,
performance, editing and sound together. The primary style reference is
[the user's favourite](https://www.bilibili.com/video/BV1Zf421m76o/);
[reference two](https://www.bilibili.com/video/BV177oKBsEUe/) and
[reference three](https://www.bilibili.com/video/BV1QnVUzgEZU/) are secondary,
with the third described by the person as more serious. These are taste
references, not permission to copy artwork, dialogue, music or whole scenes.
Agent reviews remain separate from the person's aesthetic acceptance.
A second distinct beat must reuse the production workflow.
The combined short follows one blue-shirted player through a free sports offer, a rally, a bar demonstration and tea. Two sniffs incur a breathing charge. The gasp at the receipt incurs another. The player clamps his mouth shut and the meter pauses. One episode and one draft library must carry the same player across these changes of role.

## P1 · the three new situations (the asset programme)

Each situation exists because it needs a capability the engine does not have, and
each is delivered as its own slice with new native artwork.

### A · the badminton serve, then the rally

A server strikes a shuttle from his palm, the shuttle arcs at 40°, bounces and
settles, the camera follows it, and the racket stays in his other hand. The rally
extends it: the receiver's hand is placed where the descending shuttle will be, so
a second hit lands from a cue a person could author.

- **Accepted rendition:** the D1p rendition pinned in the episode's
  [review record](../episodes/a-badminton/REVIEWS.md)
  (1280×720, 132 frames, 5.5 s, 24 fps), and the R7 rendition beside it with the
  racket in the off hand and the serve's events unmoved.
- **What a later cut owes:** a second `projectile.struck` from at least six of
  eleven authored cues ([roadmap](0_ROADMAP.md) R8).
- **What it may not do:** change the accepted serve's arc, force, elevation,
  staging or timing.

### B · a giant swing on a high bar

A compact, heavy gymnast rotates a full circle about a fixed bar while a second
figure reacts; the support is the bar, not the ground, and both hands share one
grip. See the [roadmap](0_ROADMAP.md) for the filmed study and acceptance limits.

### C · pouring tea

An older host tilts a pot into a cup; the tilt is authored intent and the stream,
cup level and steam are derived from it. See the [roadmap](0_ROADMAP.md) for evidence.

## P2 · capability demonstrations

`episodes/showcase-*` are minimal single-capability episodes — states, actions,
camera, effects, props, voice, particle snow, orientations — used as regression
probes and as living documentation of what the DSL can express. They are not
story deliveries; the list and what each proves are in
[4_SHOWCASES](4_SHOWCASES.md).

## P3 · an asset is produced, judged and installed

The producer builds five views, a skeleton per view, hands, expressions and
wardrobe in a disposable draft library, runs the declared==painted guard, gets
stills, and only an approved asset moves into `library/`. A figure becomes the
category's recommendation through the category manifest's `use`, never by editing
episodes; the person approves the production path per figure.

## Acceptance of a slice

A slice is accepted on its own evidence, never on the programme's:

1. The episode passes `check` and `make`, and the compiled `audio.cues` names the
   cues it authored.
2. The render is cut into stills that carry their bake identity, and the frames
   inspected are those of the current revision — a reused stills directory is not
   evidence.
3. An independent viewer review passes at normal viewing size. **The reviewer may
   not be the package that built the shot**; a builder grading its own frames is
   the failure this rule exists for.
4. Terms that only taste can settle are marked as the person's and stay apart from
   what passed by measurement.
