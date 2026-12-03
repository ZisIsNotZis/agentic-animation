// #4622 — render f16..f150 of offer_gaze_3259, so the clip contains a state
// in which the cup is visibly in the GIVER's hand before the transfer.
//
// Why the window moved, from the baked motor only (receipt-first-owner.json,
// zero render cost):
//   f13-f26  the giver's arm rises from rest toward the cup; the receiver's
//            arm is at REST (his `reach` track does not exist until f49), so
//            the only hand near the cup is the giver's.
//   f27      cup picked up (baked `holds` = giver/fist), held to f118.
//   f49      the receiver's arm begins to move (his reach track starts here),
//            which is exactly why f100-f118 has both hands at the cup: by f100
//            the receiver has already arrived. The old window began there,
//            so its first frame already showed `neither` - a tie, correctly,
//            because the scene had nothing left to separate.
//   f119     transfer (baked holds: giver -> receiver).
//   f120-150 the giver's arm returns to rest, receiver holds.
//
// So the opening state the supervisor needs ("at first it was in the left
// hand") exists in the scene at f13-f48 and was simply cut off by the
// previous window - this is a window decision, not a script change.
//
// REUSES: the same renderPerformanceStillWith({studioEntry}) call, the same
// preconditions (cpu device / explicit browser / native TMPDIR), the same
// candidate tree. No new pipeline.
//
// RENDERS ONLY. Measurement is cup-owner.py (unchanged instrument).
//
//   TMPDIR=/var/tmp ANIM_RENDER_DEVICE=cpu \
//   ANIM_BROWSER=/home/z/.cache/hypermaker-chrome/chrome-headless-shell-linux64/chrome-headless-shell \
//     node --import tsx .scratch/4622-first-owner/first-owner-clip.ts
import {createHash} from "node:crypto";
import {existsSync, mkdirSync, readFileSync, statSync, symlinkSync, writeFileSync} from "node:fs";
import {basename, resolve} from "node:path";
import {renderPerformanceStillWith} from "../../packages/adapters/renderer-remotion/src/index";
import {renderDeviceOptions} from "../../packages/adapters/renderer-remotion/src/renderDevice";
import {withStageLock} from "../../tools/stage-lock/index";

const root = process.cwd();
const HERE = resolve(root, ".scratch/4622-first-owner");
const OUT = resolve(HERE, "frames");
// 16 = first frame of the giver's arm rise; 150 = the old clip's end, kept so
// the switch-at-f119 reading is produced by the same window that shows the
// opening (the assignment requires the old conclusion to survive).
const FIRST = 16;
const LAST = 150;

if (process.env.ANIM_RENDER_DEVICE !== "cpu") {
  console.log(JSON.stringify({veto: "V-UNFAITHFUL-DEVICE", why: "ANIM_RENDER_DEVICE must be explicitly cpu", got: process.env.ANIM_RENDER_DEVICE ?? null}));
  process.exit(3);
}
const browserExecutable = process.env.ANIM_BROWSER;
if (!browserExecutable || !existsSync(browserExecutable)) {
  console.log(JSON.stringify({veto: "V-NO-BROWSER", why: "ANIM_BROWSER must name an existing binary; must never reach ensureBrowser()", got: browserExecutable ?? null}));
  process.exit(3);
}
const tmp = process.env.TMPDIR ?? "";
if (!tmp.startsWith("/var/tmp") && !tmp.startsWith("/tmp")) {
  console.log(JSON.stringify({veto: "V-UNLAUNCHABLE-BROWSER", why: "TMPDIR must be native; DrvFs /mnt/d makes Chrome SIGTRAP", got: tmp}));
  process.exit(3);
}
const device = renderDeviceOptions();

// staged manifest: preloadLocationScenes reads dirname(m)/../../library, so the
// library symlink must sit beside the `stage` dir, not at the repo root.
const STAGE = resolve(HERE, "stage");
mkdirSync(resolve(STAGE, "episodes"), {recursive: true});
const LIBRARY_LINK = resolve(HERE, "library");
if (!existsSync(LIBRARY_LINK)) symlinkSync(resolve(root, "library"), LIBRARY_LINK, "dir");
const source = resolve(root, ".scratch/3176/offer/performance-B-offer.json");
const manifestPath = resolve(STAGE, "episodes", "performance-B.json");
writeFileSync(manifestPath, readFileSync(source));

const entry = resolve(root, ".scratch/3176/offer/cand/packages/studio/src/remotion/index.tsx");
if (!existsSync(entry)) {
  console.log(JSON.stringify({veto: "V-NO-ENTRY", why: "candidate studio entry missing", got: entry}));
  process.exit(3);
}

mkdirSync(OUT, {recursive: true});
const frames: Array<Record<string, unknown>> = [];
const startedAll = Date.now();
await withStageLock(root, "render", async () => {
  for (let f = FIRST; f <= LAST; f++) {
    const out = resolve(OUT, `f${String(f).padStart(3, "0")}.png`);
    if (existsSync(out) && statSync(out).size > 1000) {
      frames.push({frame: f, file: out, reused: true, bytes: statSync(out).size});
      continue;
    }
    const t0 = Date.now();
    const info = await renderPerformanceStillWith({manifestPath, outPath: out, frame: f, studioEntry: entry});
    const bytes = readFileSync(out);
    frames.push({
      frame: f, file: out, bytes: bytes.length, ms: Date.now() - t0,
      sha256: createHash("sha256").update(bytes).digest("hex"),
      serveUrlBasename: basename(info.serveUrl), durationInFrames: info.durationInFrames,
    });
    if (f % 10 === 0) console.log(JSON.stringify({frame: f, ms: Date.now() - t0, bytes: bytes.length}));
  }
});

const receipt = {
  purpose: "per-frame stills f16-f150 of the offer_gaze_3259 beat, so the opening owner is on screen",
  window: {first: FIRST, last: LAST, frames: frames.length, fps: 24, seconds: (LAST - FIRST + 1) / 24},
  supersedesWindow: {first: 100, last: 150, why: "f100 begins after the receiver has already reached the cup, so it shows a tie from frame one"},
  device: process.env.ANIM_RENDER_DEVICE,
  browserExecutable,
  chromiumOptions: device.chromiumOptions,
  hardwareAcceleration: device.hardwareAcceleration,
  tmpdir: tmp,
  source, manifestPath, entry,
  wallMs: Date.now() - startedAll,
  frames,
  notes: [
    "The opening state is a window decision: the scene holds a giver-only state at f13-f48; the previous clip started at f100.",
    "Every frame goes through renderPerformanceStillWith with an explicit studioEntry; no bundle is shared with the tree.",
    "No verdict in this file.",
  ],
};
writeFileSync(resolve(HERE, "receipt-first-owner-clip.json"), JSON.stringify(receipt, null, 2));
console.log(JSON.stringify({wrote: resolve(HERE, "receipt-first-owner-clip.json"), frames: frames.length, wallMs: receipt.wallMs}));
