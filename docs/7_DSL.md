# CONFIRMED

- Ordinary pickup and handover need only **two semantic calls**, with no explicit
  positioning and no bilateral synchronization: pickup approaches, reaches or
  bends, lifts and recovers to a natural holding pose; handover prepares both
  actors, transfers on contact, withdraws the giver's hand and settles the
  receiver. Holding persists until an explicit release or a successful transfer —
  no implicit timeout and no drop. The dialogue transfer cue is the contact and
  ownership-transfer beat, not the start of reaching; a physically infeasible
  timing is surfaced as a diagnostic, never repaired by snapping.
- A release is one call: detach continuously, withdraw naturally, and let the
  physics own gravity, support and rebound without author animation. Without
  receiver contact a release cannot bind remotely. `prop.putdown` places with
  support awareness, including lifting clear of a higher surface.

# INFERRED

## Episode YAML language

`episode.yml` is the only agent-authored executable stage script. It states dramatic intent using friendly English instance names.
Category plugins own normalized geometry, rig mechanics, timing defaults, and visual implementation.
Chinese is valid inside dialogue and human-facing metadata. Optional actor `captionName` (1–6 characters on one line, e.g. `captionName: 红衣人`) labels that speaker’s subtitles only. Omit for plain captions. It never enters speech, recording text or timing.

```yaml
episode: {id: coffee, title: 咖啡事件, language: zh-CN}
actors:
  xiaoming: {use: figure/xiaoming, voice: voice/zh/xiaoming}
  xiaohong: {use: figure/xiaohong, voice: voice/zh/xiaohong}
locations:
  office: {use: set/agent_stage}
objects:
  coffee: {use: prop/coffee}
  desk: {use: prop/desk}
scenes:
  - id: reveal
    location: office
    actors:
      xiaoming: {facing: xiaohong}
      xiaohong: {facing: xiaoming}
    objects: {desk: center, coffee: on(desk)}
    script:
      - xiaoming: |
          这杯咖啡，{xiaoming.prop.pickup(coffee)}不是老板的。
          {xiaohong.emotion.shocked(), camera.punch_in(xiaohong)}是你的。
```

Coordinates, scale, bones, sockets, layouts, and frames are never authored in
episode YAML — with one exception: an object instance may declare `anchor:
[x, y]`, the art-space point a hand is sent to on that prop (#910). It is not
staging and moves nothing; it records which anchor a rendition was baked against,
replacing the asset's own `placement.aim` for that episode only (`episodes/
a-rally`). Everything else stays a relationship resolved by the plugins.
Scene declarations describe relationships; the ordered whole-world plugin chain resolves composition on `world.canvas`.
Staging uses a normalized logical canvas (`x`/`y` from 0 to 1); output pixels
are a renderer concern. An unfocused scene establishes the complete composition.
An explicit focus is context-aware: it emphasizes the target while retaining
other relevant actors, moving subjects, and bound objects when they fit.

### Calls

A call is a plugin-exported factory in `library/<category>/<name>/index.js`, re-exported by the category `plugin.js`. Actor procedures take the actor as the first argument; world categories are subject-less:

```text
action.<name>(actor, ...)         timed body or prop interaction
emotion.<name>(actor)             persistent facial state
gaze.<name>(actor, target)        held until retarget or scene change. Repeating the same aim keeps the head steady
movement.<name>(actor, target)    semantic locomotion
voice.<name>(actor, ...)          voice behavior (e.g. interrupt)
prop.<name>(actor, object, ...)   pickup, handover, putdown, release
camera.<name>(target)             camera performance
effect.<name>(target)             visual effect
sound.<name>()                    sound effect
music.<name>()                    music cue
<actor>.say("...")                speech interruption intrinsic
```

`sound.drop(prop)` follows the first visible fall starting at or after the call. Play one impact on its first resting frame. No visible fall, an interrupted fall or a catch stays silent. Place the call with the release. `sound.shuttle(prop, {landing: true})` adds a softer cork impact on that same first resting frame to the racket contacts. Call it once before the rally. Omit landing for strikes alone.
`action.raise_hand(actor, {sweep: true})` arcs out and back with a bent elbow. `action.think(actor, {chin: true})` brings a front-facing native figure’s hand to the chin with the elbow down. Omitting either option preserves that gesture's existing motion. `action.push(server, shuttle, 1, 0.16, {recover: true})` withdraws the serving hand on a return after the force window. Add `returnInFront: true` to the server’s options to show the returning shuttle passing in front of the server. With a racket, `serveAccent: true` marks the first baked contact like the return. Other examples include `action.slam(lin, desk)`, `emotion.shocked(lin)`, `gaze.at(lin, awei)`, `movement.to(lin, door)`, `prop.pickup(lin, desk)`, `camera.punch_in(lin)`, `effect.ai_glitch(screen)`, `sound.static_buzz()`, `music.ending()`.

`movement.to(actor, target)` only walks toward the target, even when it is a prop. For dialogue, `movement.to(a, b, {halfway: true})` walks to the midpoint of two distinct actors at the start of the step, without pursuing. `movement.to(a, a, {backward: true})` returns to the staged mark without turning away when it lies behind. Use `prop.pickup` to take an object or `prop.handover` to transfer it on contact.
`action.pour(host, pot, cup)` tilts a right-hand `prop/teapot` into a stationary `prop/teacup` for 2.4 seconds. Stage the pot with `held-by(host)` and the cup on a support. Only the accepted tilt feeds the stream, cup level and steam. Steam drifts with frame time behind the falling stream. Each cup takes one fill per scene. A moving cup, missed rim, overlapping tilt or interrupted grip fails the bake.

Brace contents are real JavaScript expressions evaluated against live instance handles and the plugin namespaces. Each factory returns an invocation descriptor (`durationSec`, `mode`, generator `run`); the scheduler reads the descriptor, and the generator body drives the world per frame. Timing is overridable per call:

```yaml
{action.slam(awei, desk)}
{...action.slam(awei, desk), durationSec: 1.2}
{...action.slam(awei, desk), mode: "nonblock"}
```

Blocking calls must declare `durationSec` (their own or via override); unknown instances, missing exports, and argument errors fail at `check`/`make` dry-run, never mid-render.

### Acting shape

`action.swing(actor, {tuck: true})` bends the knees near the bottom of the
turn and extends them overhead. Use a side rig with both knees bending forward.
Omit the option for the straight-leg turn.

Calls in one brace group start together. In a prefix, a blocking action advances
the next group. Emotion and gaze set state without advancing the clock. The
[disciple reaction](../tools/comedy-study/cast/episode.yml) uses a timed blink
to separate two expressions. Its 0.21 s override advances the next group by
0.21 s. The blink itself retains its 0.5 s eye track across the change.

A gesture can also set a facial expression. For a skeptical look during a
thinking gesture, put the expression last when both start on the same frame.

```yaml
- master: '{...action.think(master), mode: "nonblock"}, {...emotion.skeptical(master), mode: "nonblock"}…'
```

Reversing these calls leaves the same reaching hand but selects the gesture's
`thinking` face. A later expression replaces it. See the [render comparison](../evidence/tickets/COMEDY-SPEECH.md).

`camera.cut(target, zoom)` changes shot at its cue without blocking speech or
adding a camera move. For a four-frame reaction at 24 fps before speech, use `{{...camera.cut(master, 2.1), durationSec: 4/24, mode: "block"}}你昨天才入门！`. The cut is immediate. Calls in that group start with the shot. Put sound or movement that should wait in the next group. Omit the target for the staged wide. A named actor is
framed individually with its head-and-torso band visible; other actors may
leave the shot. Use `camera.cut(actor, {shot: "pair", zoom: 1.06})` to retain the visible cast horizontally as in an actor push while framing the named actor vertically. A prop insert keeps its drawn band in view even when clearing another head would hide the prop. The prior shot holds until
the cut; future cuts never cause anticipatory drift. Zoom is positive and
finite. Editing never moves physical actors or props.
Cutting interrupts the earlier camera invocation, including its pending terminal
hold, while a separately authored later camera call still takes effect.
An untargeted cut restores the current scene's established composition.
A scene change is a hard cut. The next establishing shot cannot pull the
current camera away early, and the previous scene cannot supply its focus.
`camera.cut(actor, {shot: "close", zoom: 2.7})` frames the drawn head instead
of the head-and-torso band, so a reaction can visibly change shot size while
keeping the whole head. The default shot is `medium`; numeric zoom remains valid.


A timed beat may carry three additive acting-shape modifiers on the call, which the compiler stamps onto the motor intents that call emits:

```yaml
{...action.point(awei, door), anticipation: 0.2, accent: 0.6, settle: 0.5}
```

- `anticipation` — seconds of preparation before the beat moves (clamped 0..0.4, default 0).
- `accent` — 0..1 timing contrast into the key pose (default 0).
- `settle` — 0..1 decaying overshoot past the key pose (default 0); on a grab it shapes the following hold, and on a placing release the outward hand travel that keeps the rest clear of the holder.

0 is the shape every pre-M5 episode was authored with, so leaving them out keeps a beat's trajectory exactly as it was. Which beats carry which shape, and every clamp and fallback, is the motor's contract ([8_MOTOR](8_MOTOR.md)); a shape a beat cannot use is ignored rather than reinterpreted.

### Body state vs. a beat: `pose.orient`

`pose.orient(actor, view)` sets a body orientation (`front`, `back`, `left`,
`right`, and the four diagonals) and is `nonblock`: it does not advance the
scene clock. A body has one orientation per frame, so two turns that land on
the same frame cannot both play — the later declaration wins and the earlier
one is dropped. Adjacent lines with no speech between them start at the same
instant and therefore collide; put a blocking beat (a line of dialogue, or an
action) between two turns. A writer who intends "look at A, then at B" should
give each turn its own line of dialogue.

A collision is reported at compile time rather than dropped silently:

```
compileEpisode: warning: scene pair actor lin declares 2 different pose.orient
values on frame 12 (right then back); a body has one orientation per frame, so
only "back" takes effect. ...
```

### Speech and silence

Braces split speech into measured takes. Calls stay out of voice and captions. Between takes a call uses the preceding end if that take has no inline events. Events inside recordings still need alignment.
Voice state applies to every following chunk:

```yaml
- aqiang: |
    我叫爱新觉罗……{voice.speed(1.5)}努尔哈赤……
    {voice.speed(2)}后面还有二十八个字……
    {voice.speed(1)}啊，终于！
```

`<actor>.say("...")` is valid only inside braces and creates overlapping speech
for interruptions. Commas inside quoted speech stay in the same take. Successive calls in a statement use distinct takes in written order (`.interrupt`, `.interrupt.1`, …). An ellipsis-only statement is silence; every `…` contributes
the configured standard beat. Ellipses mixed with dialogue remain TTS text.

The committed global TTS speed default is `1.2`. `tts.speed` in config and
`--voice-speed` on `make`/`render-yaml` override it; a later inline
`voice.speed(n)` call wins for following chunks in the scene. Values must be positive
and finite. Speed is included in audio cache identity and propagated into
measured timing, speech events, and renderer lip cadence.

Optional scene actor `lane: left` or `lane: right` orders initial slots and paint planes before or after unmarked actors. Ties retain actor-ID order. Use opposite lanes to keep two actors in place across renames.
Depth entrances remain independent. A horizontal entrance fixes its own position, so omit horizontal entrances in scenes with lanes. Staging still enforces support and safe-area constraints.
An actor may declare `entrance` (`left`/`right`/`center`/`foreground`/
`background`) beside `facing`; `background` stages that actor a court-depth
further back (y 0.57 instead of 0.64), which is how one player stands on the
far side of the net (D1). This is a relationship, not a coordinate: the value
is still resolved by staging.
Authors never write coordinates; plugins and the engine keep geometry normalized to `0..1`.
For repeated marks, `action.mark(actor, ledger, {count: 7, intervalSec: 0.16})` sets seconds per stroke (default 0.22, minimum 0.001). A single mark retains its 0.3 second beat. Add `stamp: true` to hear one short tap per visible mark. Default is silent. On a scroll, mark kind `daily` or `perSecond` shows a Chinese check-in heading and up to eight seals. The latest started mark selects the heading. Other kinds retain the original tally.

### Hard cutover

Deprecated `cast`, `sets`, `layout`, `place`, `say`, `run`, `#cue`, and
`at/together` forms fail with migration errors. No converter or dual runtime is
provided. Unknown terminals, bad arguments, incompatible assets, invalid claims,
and impossible ownership also fail before compilation.
