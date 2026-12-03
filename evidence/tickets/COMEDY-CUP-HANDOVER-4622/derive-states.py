"""#4622 — re-derive the ownership states from the SAME pixel numbers, after
catching a rule defect in the delivered instrument.

THE DEFECT, found by reading the new window's own output rather than the summary:
  cup-owner.py's sole-hand branch is
        elif dr is not None: winner = "receiver", why = "sole-hand"
  i.e. it names the only hand present WITHOUT any distance gate. In the old
  window (f100-f150) this never mattered, because during the only sole-hand
  stretch the hand really was on the cup (10 px). In the new window it does
  matter: f16-f24 the giver's hand is 107 -> 45 px away and the cup is still
  sitting on the counter (baked `holds` is None until f27). The delivered
  reading calls those frames `giver sole-hand`, which is a claim about a hand
  that has not arrived yet.

  So the same absolute gate that the two-hand branch already uses
  (near <= MAX_NEAR_PX) must also apply to the sole-hand branch. This file
  applies it and reports BOTH readings side by side; the shipped receipt
  (receipt-cup-owner-135.json) is left untouched.

WHAT THIS IS NOT: no pixels are re-read, no thresholds tuned to taste. Every
distance below comes from receipt-cup-owner-135.json, which was produced by the
instrument before this file existed. MAX_NEAR_PX and SEPARABLE_RATIO are the
values fixed in #4616, not new ones.

Usage: derive-states.py <receipt-cup-owner-135.json> <motorReceipt> <out.json>
"""
import json
import sys

px_path, motor_path, out_path = sys.argv[1], sys.argv[2], sys.argv[3]
rec = json.loads(open(px_path, encoding="utf-8").read())
motor = {r["frame"]: r for r in json.loads(open(motor_path, encoding="utf-8").read())["rows"]}
# The instrument stores the near gate in prose ("a drawn hand at this framing
# is ~40 px"), not as a number, so it is restated here. The RATIO gate is read
# from the receipt itself so this file cannot silently invent a different one.
MAX_NEAR_PX = 55          # = cup-owner.py's MAX_NEAR_PX, unchanged
SEPARABLE_RATIO = rec["summary"]["separableRatio"]


def classify(dg, dr):
    if dg is not None and dr is not None:
        nd, fd = min(dg, dr), max(dg, dr)
        if nd > 0 and nd <= MAX_NEAR_PX and fd / nd >= SEPARABLE_RATIO:
            return ("giver" if dg < dr else "receiver", "separable")
        return ("neither", "tie")
    if dr is not None:
        # CORRECTION: a sole hand only owns the prop when it is actually AT it.
        return (("receiver", "sole-hand") if dr <= MAX_NEAR_PX else ("none", "sole-hand-far"))
    if dg is not None:
        return (("giver", "sole-hand") if dg <= MAX_NEAR_PX else ("none", "sole-hand-far"))
    return ("none", "no-hand")


rows = []
for r in rec["rows"]:
    w, why = classify(r["distGiver"], r["distReceiver"])
    tr = motor.get(r["frame"], {})
    rows.append({
        "frame": r["frame"],
        "distGiver": r["distGiver"], "distReceiver": r["distReceiver"], "ratio": r["ratio"],
        "cupPx": (r["cup"] or {}).get("px"),
        "winner_derived": w, "basis": why,
        "winner_shipped": r["winner"], "basis_shipped": r["winnerBasis"],
        "truth_giverHolds": tr.get("giverHolds"), "truth_receiverHolds": tr.get("receiverHolds"),
        "truth_holds": "giver" if tr.get("giverHolds") == "cup" else ("receiver" if tr.get("receiverHolds") == "cup" else "none"),
    })


def spans(key, pred):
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


def switches(key):
    out, prev = [], None
    for r in rows:
        if prev is not None and r[key] != prev:
            out.append({"from": prev, "to": r[key], "frame": r["frame"]})
        prev = r[key]
    return out


derived_spans = {
    "none": spans("winner_derived", lambda r: r["winner_derived"] == "none"),
    "giver": spans("winner_derived", lambda r: r["winner_derived"] == "giver"),
    "neither": spans("winner_derived", lambda r: r["winner_derived"] == "neither"),
    "receiver": spans("winner_derived", lambda r: r["winner_derived"] == "receiver"),
}
truth_spans = {
    "none": spans("truth", lambda r: r["truth_holds"] == "none"),
    "giver": spans("truth", lambda r: r["truth_holds"] == "giver"),
    "receiver": spans("truth", lambda r: r["truth_holds"] == "receiver"),
}
# The claim the assignment protects: ownership changes hands exactly once.
truth_switches = [s for s in switches("truth_holds") if "none" not in (s["from"], s["to"])]
derived_switches = switches("winner_derived")
shipped_switches = switches("winner_shipped")

agree = [r["frame"] for r in rows if r["winner_derived"] == r["truth_holds"] or
         (r["winner_derived"] == "neither" and r["truth_holds"] in ("giver", "receiver"))]
misnamed_frames = [r["frame"] for r in rows if r["winner_shipped"] != r["winner_derived"]]

out = {
    "inputs": {"pixelReceipt": px_path, "motorReceipt": motor_path},
    "gates": {"maxNearPx": MAX_NEAR_PX, "separableRatio": SEPARABLE_RATIO},
    "chainOfCustody": "no pixels re-read; all distances are from the pixel receipt produced before this file existed",
    "corrects": {
        "rule": "sole-hand branch had no distance gate",
        "framesWhereShippedReadingDiffers": misnamed_frames,
        "example": "f16: one hand, 107.4 px from the cup, baked holds=None — shipped reading said 'giver sole-hand'",
    },
    "spans_derived": derived_spans,
    "spans_shipped": {k: spans("winner_shipped", (lambda kk: lambda r: r["winner_shipped"] == kk)(k))
                      for k in ("giver", "neither", "receiver")},
    "spans_truth_baked": truth_spans,
    "switches": {"derived": derived_switches, "shipped": shipped_switches,
                 "truthHolderChanges": truth_switches},
    "summary": {
        "frames": len(rows),
        "derivedSwitchCount": len(derived_switches),
        "shippedSwitchCount": len(shipped_switches),
        "truthHolderChangeCount": len(truth_switches),
        "framesWhereDerivedDisagreesWithTruth": [r["frame"] for r in rows
                                                 if r["winner_derived"] not in (r["truth_holds"], "neither")],
        "agreesOrTie": len(agree),
        "control_anyNamedOwner": rec["control_noCupRegion"]["anyNamedOwner"],
    },
    "rows": rows,
}
open(out_path, "w", encoding="utf-8").write(json.dumps(out, indent=2))

s = out["summary"]
print("gates", out["gates"], " control anyNamedOwner", s["control_anyNamedOwner"])
print("derived spans   ", derived_spans)
print("truth spans     ", truth_spans)
print("shipped spans   ", out["spans_shipped"])
print("derived switches", derived_switches, "count", s["derivedSwitchCount"])
print("shipped switches", shipped_switches, "count", s["shippedSwitchCount"])
print("truth holder changes", truth_switches, "count", s["truthHolderChangeCount"])
print("frames where the shipped rule named a hand that was not on the cup:", misnamed_frames)
print("frames where derived disagrees with baked truth (tie excluded):",
      s["framesWhereDerivedDisagreesWithTruth"])
