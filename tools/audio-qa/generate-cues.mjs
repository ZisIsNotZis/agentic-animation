#!/usr/bin/env node
/** Generate the small, deterministic cue library used by the renderer QA path.
 * It writes exactly the files `enumerateCueAssets` reads: `library/sound/cues`
 * for sfx and `library/music/cues` for music, as wired by the sound and music
 * category plugins. Cue audio is generated, not authored, so those files stay
 * gitignored; run `npm run cues` (part of `pretest`) to restore them. */
import { existsSync, mkdirSync, realpathSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

import { pathToFileURL } from "node:url";
const sampleRate = 48_000;

const cues = {
  "stamp": ["sfx", .105, 0],
  "shuttle-land": ["sfx", .18, 0],
  "shuttle-hit": ["sfx", .16, 0],
  "bar-turn": ["sfx", 2.9, 0],
  "gasp": ["sfx", .46, 0],
  "sniff": ["sfx", .55, 0],
  "water": ["sfx", 2.4, 0],
  "till": ["sfx", 0.88, 1318],
  "double-take": ["sfx", 0.85, 494],
  "sip": ["sfx", 0.30, 520],
  "paper-unroll": ["sfx", 0.70, 180],
  "reveal-chime": ["sfx", 0.30, 880],
  "paper-rattle": ["sfx", 0.35, 240],
  "push-thump": ["sfx", 0.18, 90],
  "desk-slam": ["sfx", 0.20, 70],
  "laugh": ["sfx", 0.50, 420],
  "flashlight-click": ["sfx", 0.12, 1_200],
  "keyboard-taps": ["sfx", 0.75, 740],
  "shiver-rattle": ["sfx", 0.30, 330],
  "object-whoosh": ["sfx", 0.22, 260],
  "pen-scratch": ["sfx", 0.65, 190],
  "close-click": ["sfx", 0.12, 1_000],
  "error-chime": ["sfx", 0.35, 310],
  "digital-glitch": ["sfx", 0.55, 680],
  "power-down": ["sfx", 0.25, 150],
  "power-up": ["sfx", 0.22, 260],
  "error-burst": ["sfx", 0.45, 180],
  "paper-snap": ["sfx", 0.30, 420],
  "static-buzz": ["sfx", 0.60, 110],
  "light-switch": ["sfx", 0.18, 720],
  "ending-cadence": ["music", 2.80, 220],
};

// Two damped plucks. The reply bends flat as the character catches on.
function doubleTake(t,noise){
  const reply=t>=.21;
  const u=reply?t-.21:t;
  const phase=2*Math.PI*(reply ? 330*u-85*u*u : 494*u);
  const attack=1-Math.exp(-u*700);
  return attack*(.46*Math.exp(-u*(reply?7:23))*(Math.sin(phase)+.34*Math.sin(2.013*phase))+
    .12*noise*Math.exp(-u*160));
}

// A latch releases before the metal bell rings. Its partials decay independently.
function till(t, noise, frequency) {
  const latch = (.32 * noise + .28 * Math.sin(2 * Math.PI * 235 * t)) * Math.exp(-75 * t);
  const u = t - .078;
  if (u < 0) return latch;
  const phase = 2 * Math.PI * frequency * u;
  return latch + (1 - Math.exp(-900 * u)) * (
    .29 * Math.sin(phase) * Math.exp(-5 * u) +
    .16 * Math.sin(2.71 * phase) * Math.exp(-10 * u) +
    .09 * Math.sin(4.12 * phase) * Math.exp(-23 * u) +
    .15 * noise * Math.exp(-140 * u));
}

// Entrained bubbles ring briefly and rise in pitch. Smaller air space
// above the filling cup raises the resonance of the continuous splash.
function waterStream() {
  let bubbles = [], low = 0, prior = 0, current = 0;
  return (t, noise) => {
    const u = t - .575;
    if (u <= 0 || u >= 1.29) return 0;
    const flow = Math.min(1, u / .15, (1.29 - u) / .16);
    if (noise > .996 - .022 * flow) {
      const size = (noise * 137) % 1;
      bubbles.push({start:u, hz:860 + 3200 * size, amp:.102 - .051 * size});
    }
    low += .28 * (noise - low);
    const next = 1.96 * Math.cos(2*Math.PI*(610+210*u)/sampleRate)*current - .9604*prior + .0011*noise;
    prior = current;
    current = next;
    while (bubbles.length && u - bubbles[0].start > .06) bubbles.shift();
    let sample = .105 * low + current;
    for (const b of bubbles) {
      const age = u - b.start;
      sample += b.amp * Math.exp(-160*age) * Math.sin(2*Math.PI*b.hz*age*(1+1.4*age));
    }
    return sample * Math.sqrt(flow);
  };
}

// The study reaches the bar 0.53 s after the swing cue. A muted palm
// impact excites the rail, followed by two passes across the horizontal.
function barTurn() {
  let low = 0, mid = 0;
  return (t, noise) => {
    const u = t - .53;
    if (u < 0) return 0;
    const sweep = Math.exp(-(((t-1.12)/.18)**2)) + 1.2*Math.exp(-(((t-1.96)/.22)**2));
    low += .034*(noise-low);
    mid += (.07+.17*sweep)*(noise-mid);
    const phase = 2*Math.PI*u;
    const grip = .45*noise*Math.exp(-85*u) + .39*Math.sin(phase*136)*Math.exp(-32*u)
      + .13*Math.sin(phase*874)*Math.exp(-9*u) + .06*Math.sin(phase*1957)*Math.exp(-15*u);
    return grip + sweep*(.32*low + .19*(mid-low));
  };
}

// Short glove slap with a falling body resonance and a trailing feather rustle.
// Cork on wood, then the skirt brushes the floor. Keep the tail unpitched.
function shuttleLand(t, noise) {
  const tap = .31*Math.sin(2*Math.PI*190*t)*Math.exp(-53*t)
    + .23*Math.sin(2*Math.PI*1250*t)*Math.exp(-115*t)
    + .28*noise*Math.exp(-140*t);
  const brush = Math.max(0,t-.036);
  return Math.min(1,t*2500)*tap + .075*noise*Math.min(1,brush*100)*Math.exp(-32*brush);
}

function shuttleHit(t, noise) {
  const body = Math.sin(2 * Math.PI * (360*t + 3*(1-Math.exp(-95*t))));
  return Math.min(1,t*1800) * (.46*body*Math.exp(-65*t)
    + noise*(.51*Math.exp(-185*t)+.12*Math.exp(-35*t)));
}

// Moving formants driven by the same turbulent air.
function resonance(bandwidth) {
  const r=Math.exp(-Math.PI*bandwidth/sampleRate);
  let last=0, older=0;
  return (input,hz)=>{
    const w=2*Math.PI*hz/sampleRate;
    const out=2*r*Math.cos(w)*last-r*r*older+2*Math.sin(w)*Math.sqrt(1-r)*input;
    older=last;
    last=out;
    return out;
  };
}

function sniffPair() {
  const nose=resonance(320), hiss=resonance(1100), throat=resonance(190);
  return (t,noise)=>{
    const first=t<.23;
    const u=first?(t-.03)/.16:(t-.25)/.26;
    if(u<0 || u>1)return 0;
    const air=Math.min(1,u*9,(1-u)*4)*(.46+.54*Math.sin(Math.PI*u**.65));
    const nasal=nose(noise,1520+460*u+(first?160:0));
    const edge=hiss(noise,4050+750*u);
    return air*(first ? .169 : .228)*(.55*nasal+.89*edge+.36*throat(noise,430+160*air));
  };
}

function gasp() {
  const mouth=resonance(245), throat=resonance(320), air=resonance(480);
  let phase=0;
  return (t,noise)=>{
    const u=t/.46;
    const open=1-Math.exp(-t*24);
    const env=Math.min(1,t/.018,(1-u)*5)*(.16+.84*Math.sin(Math.PI*u**.8));
    phase+=(143+195*Math.sin(Math.PI*.85*u)+noise*75)/sampleRate;
    // A brief voiced catch in the middle gives way to air before the bell.
    const pulse=Math.exp(-(((phase%1-.2)/.077)**2))-.136;
    const flow=noise+.65*pulse*Math.exp(-(((t-.16)/.087)**2));
    return env*.131*(mouth(flow,580+260*open)+.78*throat(flow,1300-180*open)+.71*air(noise,2850-470*u));
  };
}

// A short paper attack and a damped wooden body, with a soft rebound.
function stamp(t,noise) {
  const hit = u => u < 0 ? 0 : Math.min(1,u/.0007) * (
    .48*Math.sin(2*Math.PI*285*u)*Math.exp(-68*u) +
    .23*Math.sin(2*Math.PI*814*u)*Math.exp(-100*u) +
    .31*noise*Math.exp(-180*u));
  return (hit(t)+.23*hit(t-.031))*Math.min(1,(.105-t)/.012);
}

function wav(kind, duration, frequency, cue) {
  const count = Math.max(1, Math.round(duration * sampleRate));
  const data = Buffer.alloc(count * 2);
  const water = waterStream(), turn = barTurn(), sniff = sniffPair(), inhale = gasp();
  let state = 0x9e3779b9;
  for (let i = 0; i < count; i++) {
    state = (1664525 * state + 1013904223) >>> 0;
    const noise = ((state >>> 8) / 0x00ffffff) * 2 - 1;
    const t = i / sampleRate;
    const attack = Math.min(1, t / 0.012);
    const release = Math.min(1, Math.max(0, (duration - t) / 0.08));
    const envelope = attack * release;
    const tone = Math.sin(2 * Math.PI * frequency * t) * (kind === "music" ? 0.38 : 0.24);
    const harmonic = Math.sin(2 * Math.PI * frequency * 1.5 * t) * (kind === "music" ? 0.18 : 0.08);
    const sample = cue === "stamp" ? stamp(t,noise) : cue === "gasp" ? inhale(t,noise) : cue === "sniff" ? sniff(t,noise) : cue === "shuttle-land" ? shuttleLand(t,noise) : cue === "shuttle-hit" ? shuttleHit(t,noise) : cue === "bar-turn" ? turn(t, noise) : cue === "water" ? water(t, noise) : cue === "till" ? till(t, noise, frequency) * release : cue==="double-take" ? doubleTake(t,noise)*release : (tone + harmonic + noise * (kind === "music" ? 0.015 : 0.16)) * envelope * 0.72;
    data.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(sample * 32767))), i * 2);
  }
  const header = Buffer.alloc(44);
  header.write("RIFF", 0); header.writeUInt32LE(36 + data.length, 4); header.write("WAVE", 8);
  header.write("fmt ", 12); header.writeUInt32LE(16, 16); header.writeUInt16LE(1, 20);
  header.writeUInt16LE(1, 22); header.writeUInt32LE(sampleRate, 24); header.writeUInt32LE(sampleRate * 2, 28);
  header.writeUInt16LE(2, 32); header.writeUInt16LE(16, 34); header.write("data", 36); header.writeUInt32LE(data.length, 40);
  return Buffer.concat([header, data]);
}

export function generateCues(root, {missingOnly = false} = {}) {
  for (const category of ["sound","music"]) {
    const folder = join(root, "library", category, "cues");
    if (missingOnly && realpathSync(join(root,"library",category)) !== join(root,"library",category))
      throw new Error("Cannot generate draft cues through a linked library category");
    mkdirSync(folder, {recursive:true});
    if (missingOnly && realpathSync(folder) !== folder)
      throw new Error("Cannot generate draft cues through a linked directory");
    for (const [cue, [kind, duration, frequency]] of Object.entries(cues)) {
      if ((kind === "music") !== (category === "music")) continue;
      const file = join(folder, cue + ".wav");
      if (missingOnly && existsSync(file)) continue;
      writeFileSync(file, wav(kind, duration, frequency, cue), {flag: missingOnly ? "wx" : "w"});
    }
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  generateCues(resolve(import.meta.dirname, "../.."));
