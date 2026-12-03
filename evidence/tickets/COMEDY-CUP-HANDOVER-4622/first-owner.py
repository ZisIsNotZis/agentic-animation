"""#4622 — does a window exist, before the rendered clip's first frame, in which
the GIVER is the separable owner of the cup?

WHY FREE FIRST
  The supervisor watched `readable-clip.mp4` and read: "cup clearly visible,
  at ~1.4 s the right person holds it and the left has let go — clearer than
  the last version, but I can understand the right one ends up with the cup
  while having to GUESS who held it at first". The receipt agrees: this
  clip's `winnersBeforeTransfer` is `["neither"]` for every frame f100-f118.
  So the missing fact is not "one more frame" — it is that "at first it was in
  the left hand" never happens on screen.

  Before spending a render slot, ask the BAKED MOTOR whether the scene
  contains such a window at all. `reach` + the cup's baked position are
  enough: the quantity that decides separability is the ratio of the two
  hand-to-cup distances, and that needs no pixels.

WHAT THIS IS NOT
  `reach` is the motor's aim point, not the drawn hand centroid (same caveat
  as hand-gap.py). So this answers "does the scene intend a state a camera
  could see", NEVER "is it visible". Visibility is cup-owner.py's job on
  rendered frames, and it must be re-run on any new window.

TRANSFORM
  screen = camera.z * world, z = 2/3 — the same transform cup-owner.py uses.
  Verified constant here: staging.camera.zoom = 1 and the manifest contains
  no `punch`, so a single fixed z is legitimate for every frame 0..277.
  (If either of those changes, this file refuses rather than guesses.)

EMPTY IS AN ANSWER
  If no frame before the clip's start has ratio >= 1.5 with the giver nearer
  AND within MAX_NEAR_PX, the summary says `exists: false`. That is the
  finding "the scene does not contain it", not a zero from a broken filter.

Usage: first-owner.py <manifest.json> <out.json> [windowStart=100]
"""
import json
import math
import sys

manifest_path, out_path = sys.argv[1], sys.argv[2]
window_start = int(sys.argv[3]) if len(sys.argv) > 3 else 100

m = json.loads(open(manifest_path, encoding="utf-8").read())
st = (m.get("sceneTrack") or [None])[0]
if not st or "motor" not in st:
    raise SystemExit("first-owner: sceneTrack[0].motor missing — refusing to report zeros")
motor = st["motor"]

cam = (st.get("staging") or {}).get("camera") or {}
if cam.get("zoom") != 1 or "punch" in json.dumps(m):
    raise SystemExit(
        "first-owner: camera zoom != 1 or a punch exists — the fixed z=2/3 projection "
        "would be wrong per-frame; refusing rather than reporting a wrong number"
    )

actors = motor.get("actors") or {}
props = motor.get("props") or {}
for k, want in (("giver", "actors"), ("receiver", "actors"), ("cup", "props")):
    src = actors if want == "actors" else props
    if not src.get(k):
        raise SystemExit(f"first-owner: {want}.{k} missing/empty — refusing to report zeros")

n = min(len(actors["giver"]), len(actors["receiver"]), len(props["cup"]))
if n < window_start:
    raise SystemExit(f"first-owner: only {n} frames, window starts at {window_start} — shape looks wrong")

Z = 2.0 / 3.0
MAX_NEAR_PX = 55          # same absolute gate as cup-owner.py
SEPARABLE_RATIO = 1.5     # same ratio gate as cup-owner.py
INFLUENCE_MIN = 0.02      # same masked-reach semantics as hand-gap.py


def reach(row, key):
    v = row.get(key)
    if not v or len(v) != 2:
        return None
    if (row.get("reachInfluence", 1) or 0) <= INFLUENCE_MIN:
        return None
    return (Z * float(v[0]), Z * float(v[1]))


rows = []
for f in range(n):
    g, r = actors["giver"][f], actors["receiver"][f]
    cup = props["cup"][f]
    cp = (Z * float(cup["x"]), Z * float(cup["y"]))
    gp, rp = reach(g, "reach"), reach(r, "reach")
    dg = None if gp is None else round(math.dist(cp, gp), 2)
    dr = None if rp is None else round(math.dist(cp, rp), 2)
    gap = None if (gp is None or rp is None) else round(math.dist(gp, rp), 2)

    winner, why = None, "no-hand"
    if dg is not None and dr is not None:
        nd, fd = min(dg, dr), max(dg, dr)
        if nd > 0 and nd <= MAX_NEAR_PX and fd / nd >= SEPARABLE_RATIO:
            winner = "giver" if dg < dr else "receiver"
            why = "separable"
        else:
            winner, why = "neither", "tie"
    elif dr is not None:
        winner, why = "receiver", "sole-hand"
    elif dg is not None:
        winner, why = "giver", "sole-hand"

    rows.append({
        "frame": f,
        "t": round(f / 24.0, 3),
        "cupScreen": [round(cp[0], 1), round(cp[1], 1)],
        "giverScreen": None if gp is None else [round(gp[0], 1), round(gp[1], 1)],
        "receiverScreen": None if rp is None else [round(rp[0], 1), round(rp[1], 1)],
        "distGiver": dg, "distReceiver": dr,
        "ratio": None if not (dg and dr) else round(max(dg, dr) / min(dg, dr), 2),
        "gapHands": gap,
        "winner": winner, "winnerBasis": why,
        "truth_giverHolds": g.get("holds"),
        "truth_receiverHolds": r.get("holds"),
    })


def spans(pred):
    """Contiguous frame ranges where pred(row) is true."""
    out, start = [], None
    for r in rows:
        if pred(r):
            if start is None:
                start = r["frame"]
        elif start is not None:
            out.append([start, r["frame"] - 1])
            start = None
    if start is not None:
        out.append([start, rows[-1]["frame"]])
    return out


giver_owned = spans(lambda r: r["winner"] == "giver")
before = [r for r in rows if r["frame"] < window_start]
before_giver = [r for r in before if r["winner"] == "giver" and r["winnerBasis"] == "separable"]

truth_spans = spans(lambda r: r["truth_giverHolds"] == "cup" and r["truth_receiverHolds"] != "cup")

out = {
    "manifest": manifest_path,
    "frames": n,
    "windowStart": window_start,
    "gates": {"maxNearPx": MAX_NEAR_PX, "separableRatio": SEPARABLE_RATIO, "transform": "screen = (2/3) * world, camera.zoom 1, no punch (verified)"},
    "truth_holds_giverOnly_spans": truth_spans,
    "separableGiverSpans_allFrames": giver_owned,
    "separableReceiverSpans_allFrames": spans(lambda r: r["winner"] == "receiver" and r["winnerBasis"] == "separable"),
    "summary": {
        "exists": bool(before_giver),
        "framesBeforeWindow": len(before),
        "separableGiverFramesBeforeWindow": len(before_giver),
        "firstFrame": before_giver[0]["frame"] if before_giver else None,
        "lastFrame": before_giver[-1]["frame"] if before_giver else None,
        "framesSpan": (before_giver[-1]["frame"] - before_giver[0]["frame"] + 1) if before_giver else 0,
        "secondsSpan": round((before_giver[-1]["frame"] - before_giver[0]["frame"] + 1) / 24.0, 2) if before_giver else 0.0,
        "minRatioInWindow": min(r["ratio"] for r in before_giver) if before_giver else None,
        "maxNearPxInWindow": max(min(r["distGiver"], r["distReceiver"]) for r in before_giver) if before_giver else None,
        "winnersBeforeWindow": sorted({str(r["winner"]) for r in before}),
    },
    "rows": rows,
}
open(out_path, "w", encoding="utf-8").write(json.dumps(out, indent=2))

s = out["summary"]
print(f"frames {n}  window starts {window_start}  frames before it {s['framesBeforeWindow']}")
print(f"truth: giver-only-hold spans (baked holds) {truth_spans}")
print(f"separable giver spans (all frames) {giver_owned}")
print(f"separable receiver spans (all frames) {out['separableReceiverSpans_allFrames']}")
print(f"BEFORE WINDOW: exists {s['exists']}  frames {s['separableGiverFramesBeforeWindow']}"
      f"  span {s['firstFrame']}..{s['lastFrame']} ({s['framesSpan']} fr / {s['secondsSpan']} s)")
print(f"   minRatio {s['minRatioInWindow']}  worstNearPx {s['maxNearPxInWindow']}  winners {s['winnersBeforeWindow']}")
