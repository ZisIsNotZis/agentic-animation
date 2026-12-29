# Visual production lessons

Internal staging is normalized logical canvas space; output pixels belong to
the renderer. Focus means emphasis, not maximum zoom: preserve moving parts,
then other actors and important objects, then composition emphasis. Actor
footprints, not anchor points, decide containment.

Equal or converging same-lane positions need deterministic repulsion keyed by
stable actor ID. If footprints cannot fit, fail loudly. Diagnose with stills at
initial state, transitions, endpoints, and dense groups at delivery dimensions.

Draw order decides what can be read. A hand raised to the head is drawn behind
the head in every current figure (each front view declares both arms
`rearArms`): measured on the delivered scratch beat 42% of the hand was
covered, and every finger shape could change at most 57x59 px. Lifting the arm
in front of the head does put the hand on the hair, but the forearm then
crosses the face and hides an eye — draw order and hand shape are one change,
not two, and neither alone makes the beat read.

Gate a draw-order change geometrically (wrist inside the head box), not by
action name: `ActorPose` carries no action, and the accepted pointing beat
passes within 1.39 design px of the head box, so any "safety" margin flips
already-signed frames. Prove a blast radius two ways: a forced-off control arm
that reproduces the signed bytes exactly, then a census at the shipped margin
that must return zero on every accepted manifest — and show the guard going red
at the wrong margin, with its exit code.
