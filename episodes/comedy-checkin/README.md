# 师父的原则 — provisional comedy production probe

Original script, made through the canonical `episode.yml` pipeline. The student
boasts of impossible progress, reveals a game-system loophole, then the moral
authority changes sides. The last shot makes that reversal the payoff.

This is a reversible craft experiment, not an accepted style, commercial-quality
claim, or a recreation of the user's reference. Actual reference footage has not
yet been retrieved; its titles alone do not establish its craft.

## Direction

- Open on the contradiction, without introductions or a title card.
- Cut to the listener at the objection; avoid serial push/wait/speak staging.
- Hold a short silent judgment before the master appears to condemn cheating.
- Change the master's expression and shot size on the request to join in.
- End on the apprentice's close reaction; no laugh track to announce the joke.

The existing athlete is a modern-dress apprentice and the approved native figure
is the master; this is a temporary cast choice. The script requires no contact
with the athlete's known side-view hand defect. Source assets remain unchanged.

## Reproduce

Run `check`, then `make`, inspect keyframes, then `render-yaml` on this source.
For the original courtyard study, first run
`node tools/comedy-study/prepare.mjs <new-disposable-project-directory>` from
the repository and pass `--cwd <that-directory>` to the normal `anim` CLI.
It copies the same source and immutable library, replacing only the disposable
courtyard copy with `tools/comedy-study/courtyard.mjs`. No new runtime is used.
The same draft overlays the master's `excited` eye layer with wider eyes and
star pupils; all figure skeletons, body parts and other expressions are retained.
This tests a visible change of attitude at the payoff without replacing the
installed figure or adding a second face system.
Under the resource pause use `ANIM_RENDER_DEVICE=cpu` and an installed browser
selected with `ANIM_BROWSER`. Generated audio, manifests and media stay uncommitted.

## Review limits

Source design does not prove a joke lands. Actual frames, delivery timing and
sound must be reviewed; technical checks and agent judgments remain separate
from the person's taste verdict. Current package state belongs to
[the roadmap](../../docs/0_ROADMAP.md), not this document.

## Bow comparison

Pass `--bow` after the disposable directory to stage the alternative
[episode.yml](../../tools/comedy-study/bow/episode.yml). The draft keeps the
five spoken takes and silent ending. The master turns and bows in a medium
shot. The preceding close-up has no hand gesture because its withdrawal would
cross the neck during the bow. The apprentice uses the wider-faced gymnast.
Use separate fresh directories for the control and candidate. Cached speech
must already be present locally. Run with `ANIM_RENDER_DEVICE=cpu` and set
`RHUBARB_PATH` to the installed executable when working outside the repo.

## Voice comparison

Use `--voices` instead of `--bow` to create `episodes/comedy-voices/` in the
draft. This experiment uses the control framing, omits the final pointing gesture, adds a silent beat before
the request and lowers only the master's frozen takes with FFmpeg rubberband
(pitch ratio 0.78, fixed sample count). The disposable project's directory
adapter reads those prepared files. Installed audio, provider pins and
the production voice library stay intact.

## Costume and reaction study

Use `--cast` with the same local recordings and FFmpeg as the voice study.
The draft uses `episodes/comedy-voices/episode.yml` and reuses the same measured
lines. The master has grey hair and a beard, the disciple a red robe and
headband. A closer request, silent stare and two-note reply complete the turn.
Draft preparation fills missing cues locally.
