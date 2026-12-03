#!/usr/bin/env bash
# #4622 — re-verify the readings of the cup handover clip from a clone.
# Tiers A and B run here. Tier C does not, and is not claimed to — see the
# header of README.md in this directory.
#
#   A  the delivered artifact is the accepted one: sha256, size, full decode.
#      Needs sha256sum + ffmpeg. Anyone can run this.
#   B  the judgment re-derives from the two receipts shipped beside this file.
#      Needs python3 only (no Pillow, no node, no browser, no network).
#      It re-derives from stored pixel numbers; it does not re-read pixels.
set -euo pipefail

HERE=$(cd "$(dirname "$0")" && pwd)
CLIP=$HERE/readable-clip-4622.mp4
EXPECT_SHA=f9fb69174c511a7d2b49f4f208118a97b4d01ced8a63b75c87b79df43dd31704
EXPECT_BYTES=249197
EXPECT_FRAMES=135

fail() { printf 'FAIL  %s\n' "$*" >&2; exit 1; }

# ---- A: the artifact is byte-identical to the accepted cut -------------------
[ -f "$CLIP" ] || fail "clip missing: $CLIP"
bytes=$(wc -c < "$CLIP" | tr -d ' ')
[ "$bytes" = "$EXPECT_BYTES" ] || fail "size $bytes != $EXPECT_BYTES"
sha=$(sha256sum "$CLIP" | cut -d' ' -f1)
[ "$sha" = "$EXPECT_SHA" ] || fail "sha256 mismatch: $sha != $EXPECT_SHA"
printf 'A1  size %s bytes, sha256 matches\n' "$bytes"

if command -v ffmpeg >/dev/null 2>&1 && command -v ffprobe >/dev/null 2>&1; then
  ffmpeg -v error -i "$CLIP" -c:v rawvideo -f null - 2>/dev/null \
    || fail "decode error: the clip does not decode cleanly"
  n=$(ffprobe -v error -select_streams v:0 -count_frames \
        -show_entries stream=nb_read_frames -of csv=p=0 "$CLIP" 2>/dev/null | tr -d ' \r')
  [ "$n" = "$EXPECT_FRAMES" ] || fail "decoded $n frames != $EXPECT_FRAMES"
  printf 'A2  decoded %s/%s frames cleanly\n' "$n" "$EXPECT_FRAMES"
else
  printf 'A2  skipped: ffmpeg/ffprobe not on PATH (A1 still binds the artifact)\n'
fi

# ---- B: the judgment re-derives from the shipped receipts --------------------
command -v python3 >/dev/null 2>&1 || fail "python3 required for tier B"
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT

python3 "$HERE/derive-states.py" \
  "$HERE/receipt-cup-owner-135.json" \
  "$HERE/receipt-hand-gap.json" \
  "$tmp/states.json" >/dev/null

python3 - "$tmp/states.json" <<'PY'
import json, sys

s = json.load(open(sys.argv[1], encoding="utf-8"))
fail = lambda msg: (print(f"FAIL  {msg}", file=sys.stderr), sys.exit(1))

# 1) what this slice protects: the hands change exactly once, at f119.
sw = s["switches"]["truthHolderChanges"]
if len(sw) != 1 or (sw[0]["from"], sw[0]["to"], sw[0]["frame"]) != ("giver", "receiver", 119):
    fail(f"baked holder change is not exactly one giver->receiver at f119: {sw}")
print("B1  baked holder changes exactly once: giver -> receiver at f119")

# 2) the opening owner exists before the transfer and lasts long enough to read.
giver = s["spans_derived"]["giver"][0] if s["spans_derived"]["giver"] else None
if not giver or giver[0] > 23 or giver[1] < 60:
    fail(f"giver's separable stretch does not cover f23-f60: {giver}")
print(f"B2  giver's separable stretch exists: f{giver[0]}-f{giver[1]} "
      f"({(giver[1] - giver[0] + 1) / 24:.2f} s at 24 fps)")

# 3) that same window reproduces the transfer (the old conclusion survives).
recv = [d["frame"] for d in s["switches"]["derived"] if d["to"] == "receiver"]
if recv != [119]:
    fail(f"derived transfer does not land on f119: {s['switches']['derived']}")
print("B3  same window reproduces the transfer at f119")

# 4) the control still refuses to name an owner of nothing.
if s["summary"]["control_anyNamedOwner"] is not False:
    fail(f"control named an owner: {s['summary']['control_anyNamedOwner']}")
print("B4  control (cup shifted 260 px, no hand there): no owner named")

# 5) the known correction is disclosed, not silently absorbed.
diff = s["corrects"]["framesWhereShippedReadingDiffers"]
if len(diff) != 7 or diff[0] != 16 or diff[-1] != 22:
    fail(f"expected the 7-frame f16-f22 correction, got {diff}")
print(f"B5  correction disclosed on 7 frames (f{diff[0]}-f{diff[-1]})")

PY

printf 'OK   tiers A and B verified.\n'
printf '     Tier C (re-render, re-read pixels) needs the render tree, a Chromium\n'
printf '     binary, a render slot and the uncommitted evaluate.ts change.\n'
printf '     It is NOT claimed to be reproducible from a clone. See README.md.\n'
