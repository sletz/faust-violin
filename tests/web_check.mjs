// make web-check: the engine of the web page (web/cremona-engine.js running
// web/dsp/violin.wasm, the WebAssembly build of dsp/violin_web.dsp) against
// the model of the original page (reference/index.html), driven the same way:
// - live cases, as the page's worklet drives the model: events sent between
//   blocks of 128 frames, telemetry read every round(sr / 60) frames;
// - every piece, as the page plays it on the live node (load with 0.06 s of
//   delay, telemetry included) and as Export WAV renders it (load at once).
// Audio must stay within -60 dB of the reference's peak (as make parity), each
// value of the telemetry within 1e-6 of that value's peak, and no event may
// wait for a free slot of the port. The original does not post the last four
// values of the telemetry (TEL.player: what the player makes of the knobs, for
// the Gestures of the page): they are read here from the variables of its
// control(), and compared like the others.
// --instrument cello (or viola, bass) runs them on the cello: dsp/cello_web.dsp against the model
// as scripts/family.mjs changes it, the live cases a twelfth lower, the pieces of
// the cello. Without it, all of them, the cases shared between four processes (--jobs N;
// --part K/N is the share of one of them).
// --engine PROGRAM runs the same cases with the C++ engine of the JUCE plugin
// (make juce-check: generated/engine-render, juce/Source/CremonaEngine.h).
import { readFileSync, writeFileSync, mkdirSync, rmSync } from "node:fs";
import { spawn } from "node:child_process";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { INSTRUMENTS, CONTROLS } from "./cremona.mjs";
import { CremonaEngine, TEL, EV } from "../web/cremona-engine.js";
import { NativeEngine } from "./native_engine.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const option = (name, otherwise) => process.argv.includes(name) ? process.argv[process.argv.indexOf(name) + 1] : otherwise;
if (!process.argv.includes("--part")) {
  // this file once per instrument and part, a few at a time
  const jobs = +option("--jobs", 4), wanted = option("--instrument", null), queue = [];
  for (const name of wanted ? [wanted] : Object.keys(INSTRUMENTS)) for (let k = 1; k <= 4; k++) queue.push([name, `${k}/4`]);
  const all = []; let failed = 0;
  const worker = async () => {
    for (let job; (job = queue.shift());) {
      const file = join(tmpdir(), `web-check-${process.pid}-${job[0]}-${job[1][0]}.json`), args = [process.argv[1], "--instrument", job[0], "--part", job[1], "--json", file];
      if (option("--engine", null)) args.push("--engine", option("--engine", null));
      const code = await new Promise(done => spawn(process.execPath, args, { stdio: "inherit" }).on("close", done));
      if (code) failed++;
      try { all.push(...JSON.parse(readFileSync(file, "utf8"))); rmSync(file); } catch { failed++; }   // it stopped before its end
    }
  };
  await Promise.all(Array.from({ length: jobs }, worker));
  for (const name of Object.keys(INSTRUMENTS)) { const mine = all.filter(r => r.instrument === name); if (mine.length) console.log(`${name}: ${mine.filter(r => r.ok).length} / ${mine.length} cases agree; worst audio ${Math.max(...mine.map(r => r.diffDb ?? -Infinity)).toFixed(1)} dB, telemetry ${Math.max(...mine.map(r => r.telemetry ?? 0)).toExponential(1)}`); }
  if (option("--json", null)) { mkdirSync(dirname(option("--json")), { recursive: true }); writeFileSync(option("--json"), JSON.stringify(all, null, 1)); }
  process.exit(failed ? 1 : 0);
}
const native = option("--engine", null), instrument = option("--instrument", "violin"), { source, performance: P, shift: SHIFT } = INSTRUMENTS[instrument];
const compiled = native ? null : {
  module: new WebAssembly.Module(readFileSync(join(ROOT, `web/dsp/${instrument}.wasm`))),
  json: JSON.parse(readFileSync(join(ROOT, `web/dsp/${instrument}.json`), "utf8")),
};
// The original model, whose telemetry also gives TEL.player
const watched = [
  ["if (lead) { N0 = N; bl = beta; }", `if (lead) { N0 = N; bl = beta;
    const still = isOpen && (tr ? this.tp <= 12 : p[4] * this.vs < 1) || !s.held; let extent = 0;
    if (tr) { const q = clamp(now * 100, 1, tr.length / TRACK - 4), k = (q | 0) * TRACK + 2, own = Math.min(1, Math.abs(p[3] - 5.6)); extent = (tr[k] + (tr[k + TRACK] - tr[k]) * (q - (q | 0))) * (1 - own + own * Math.min(1, p[3])); }
    this.player = [pr, this.amp, still ? 0 : (1 - human) * this.ve * this.vs * (1 + .1 * this.d4) * p[4] + human * extent * p[4] / 20, vib]; }`],
  ["    return t;\n  }\n}", "    t.set(this.player || [0, 0, 0, 0], 34);\n    return t;\n  }\n}"],
].reduce((s, [a, b]) => { if (s.split(a).length !== 2) throw new Error(`reference/index.html: ${a} expected once`); return s.replace(a, () => b); }, source);
const model = new Function(`${watched}\nreturn { Violin };`)();
const DEFAULT = [...CONTROLS.map(c => c[4]), 100], B = 128;
// The time between two telemetries, near the page's 1/60. With 1/60 itself the stroboscope moves by .55 / 60 = 440 / 48000 of a
// period, exactly the step of an open A at 48 kHz: the two meet on the same sample, and the last bit of the phase then says on
// which of two samples the string is drawn, in the original as in the port (a phase moved by 1e-12 changes it).
const DT = Math.SQRT2 / 85;
const at = (s, ...events) => ({ s, fire: events });

// A live case: [seconds, message] with the messages the page posts to its worklet
const LIVE = {
  "legato": [at(.1, [EV.DYN, .9, .02], [EV.TREM, 0], [EV.NOTE, 69, 0, .04]), at(.7, [EV.DYN, .7, .02], [EV.TREM, 0], [EV.NOTE, 72, 1, .08]),
    at(1.2, [EV.NOTE, 76, 1, .08]), at(1.6, [EV.NOTE, 72, 1, .035]), at(2.1, [EV.LIFT, .07])],
  "chords-and-bow-changes": [at(.05, [EV.DYN, 1.2, .02], [EV.TREM, 0], [EV.NOTE, 55, 0, .04]), at(.3, [EV.NOTE, 62, 1, .04]),
    at(.31, [EV.NOTE, 64, 1, .04]), at(.9, [EV.NOTE, 79, 1, .2]), at(1.3, [EV.NOTE, 55, 0, .04]), at(1.9, [EV.LIFT, .07])],
  "tremolo": [at(.1, [EV.DYN, 1, .02], [EV.TREM, 11], [EV.NOTE, 74, 0, .04]), at(1.0, [EV.NOTE, 77, 1, .05]), at(1.8, [EV.LIFT, .07])],
  "pizzicato": [at(.1, [EV.FINGER, 67, 0, .03], [EV.PLUCK, 67, .9]), at(.5, [EV.FINGER, 71, 0, .03], [EV.PLUCK, 71, .6]),
    at(.9, [EV.PLUCK, 55, 1]), at(1.0, [EV.FINGER, 0, 0, .03]), at(1.4, [EV.FINGER, 81, 0, .03], [EV.PLUCK, 81, .5])],
  "hand-bowing": [...Array.from({ length: 150 }, (_, k) => at(.1 + k / 60, [EV.HAND, .4 * Math.sin(k / 9), .03 + .2 * (k % 40) / 40, .3 + .5 * Math.cos(k / 13) ** 2, 1])),
    at(.6, [EV.FINGER, 66, 0, .03]), at(1.4, [EV.FINGER, 0, 0, .03]), at(2.7, [EV.HAND, 0, .11, .5, 0])],
};
// the keys follow the open strings
for (const live of Object.values(LIVE)) for (const { fire } of live) for (const e of fire) if ([EV.NOTE, EV.PLUCK, EV.FINGER].includes(e[0]) && e[1]) e[1] += SHIFT;
const KNOBS = { s: 1.0, params: [70, 82, 8, 6.5, 30, 82, 42, 18, 12, 75, 100] };

function run(name, sr, { live = [], params = DEFAULT, piece, delay, seconds, stopAt, knobsAt }) {
  const ref = new model.Violin(sr), web = native ? new NativeEngine(native, sr, instrument) : new CremonaEngine(compiled, sr, B);
  // Compared in double precision: the shape of a string is a sum kept in the telemetry's own array, and in single precision the last bit of the
  // sum, which 1e-15 can flip, is more than 1e-6 of the shape of a string that nobody plays (the E string in the second violin of the Notturno).
  ref.tel = new Float64Array(TEL.size); if (!native) web.tel = new Float64Array(TEL.size);
  ref.setParams(params, true); web.setParams(params);
  let msgs = live.slice(), loaded = !piece;
  const tel = !piece || delay !== 0, period = Math.round(sr / 60);
  let { events, track } = piece ? P.perform(piece) : {};
  if (piece && delay === 0) { ref.load(events, 0, track); web.load(events, 0, track); loaded = true; }
  const frames = Math.ceil((seconds ?? (piece ? P.perform(piece).seconds + .5 : 3)) * sr / B) * B;
  const L1 = new Float32Array(B), R1 = new Float32Array(B), L2 = new Float32Array(B), R2 = new Float32Array(B);
  let wait = 0, peak = 0, diff = 0, firstBad = -1, frame = 0;
  const tPeak = new Float64Array(TEL.size), tDiff = new Float64Array(TEL.size);
  for (; frame < frames; frame += B) {
    const s = frame / sr;
    if (!loaded && s >= .3) { ref.load(events, .06, track); web.load(events, .06, track); loaded = true; }
    if (stopAt && s >= stopAt && stopAt > 0) { ref.stop(); web.stop(); stopAt = -1; }
    if (knobsAt && s >= knobsAt.s) { ref.setParams(knobsAt.params); web.setParams(knobsAt.params); knobsAt = null; }
    while (msgs.length && msgs[0].s <= s) for (const e of msgs.shift().fire) {
      ref.fire(e[0], e[1] || 0, e[2] || 0, e[3] || 0, e[4] ?? -1, e[5] || 0); web.fire(e[0], e[1] || 0, e[2] || 0, e[3] || 0, e[4] ?? -1, e[5] || 0);
    }
    const post = tel && wait - B <= 0;
    ref.render(L1, R1, B); web.render(L2, R2, B, post);
    for (let k = 0; k < B; k++) {
      peak = Math.max(peak, Math.abs(L1[k]), Math.abs(R1[k]));
      const d = Math.max(Math.abs(L1[k] - L2[k]), Math.abs(R1[k] - R2[k]));
      if (d > diff) diff = d;
    }
    if (tel && (wait -= B) <= 0) {
      wait += period;
      const a = ref.telemetry(DT), b = web.telemetry(DT);
      for (let j = 0; j < TEL.size; j++) {
        tPeak[j] = Math.max(tPeak[j], Math.abs(a[j]));
        const d = Math.abs(a[j] - b[j]);
        if (!(d <= tDiff[j])) { tDiff[j] = d; if (firstBad < 0 && !(d <= 1e-6 * Math.max(1e-30, Math.abs(a[j])) + 1e-12)) firstBad = frame; }
      }
    }
  }
  web.close?.();
  // telemetry: worst value, relative to its own peak over the run
  let tWorst = 0, tAt = -1;
  for (let j = 0; j < TEL.size; j++) {
    const r = tPeak[j] > 0 ? tDiff[j] / tPeak[j] : tDiff[j] > 0 ? Infinity : 0;
    if (!(r <= tWorst)) { tWorst = r; tAt = j; }
  }
  const db = peak > 0 ? 20 * Math.log10(diff / peak) : (diff > 0 ? Infinity : -Infinity);
  const field = Object.entries(TEL).filter(([, v]) => v <= tAt).sort((x, y) => y[1] - x[1])[0]?.[0];
  const ok = (db < -60 || diff === 0) && tWorst <= 1e-6 && web.overflow === 0;
  return { instrument, name, sr, seconds: frames / sr, peak, diffDb: db, telemetry: tel ? tWorst : null, telemetryField: tWorst ? `${field}[${tAt - TEL[field]}]` : null, overflow: web.overflow, ok };
}

const cases = [];
for (const [name, live] of Object.entries(LIVE)) cases.push(() => run(`live ${name}`, 48000, { live }));
cases.push(() => run("live legato, knobs moved", 48000, { live: LIVE.legato, knobsAt: { ...KNOBS } }));
cases.push(() => run("live legato 44.1 kHz", 44100, { live: LIVE.legato }));
cases.push(() => run("live hand-bowing 96 kHz", 96000, { live: LIVE["hand-bowing"] }));
for (const piece of P.PIECES) {
  cases.push(() => run(`play ${piece.id}`, 48000, { piece, delay: .06, live: LIVE.legato.slice(0, 2) }));
  cases.push(() => run(`wav ${piece.id}`, 48000, { piece, delay: 0 }));
}
const p0 = P.PIECES.find(p => p.id === "jupiter") ?? P.PIECES[0];
cases.push(() => run(`play ${p0.id}, stopped`, 48000, { piece: p0, delay: .06, seconds: 6, stopAt: 3.2 }));
cases.push(() => run(`wav ${p0.id} 44.1 kHz`, 44100, { piece: p0, delay: 0 }));

const results = [], [part, parts] = option("--part", "1/1").split("/").map(Number);
const mine = cases.filter((_, i) => i % parts === part - 1);
let bad = 0;
for (const c of mine) {
  const r = c(); results.push(r); if (!r.ok) bad++;
  const tel = r.telemetry === null ? "" : `  telemetry ${r.telemetry.toExponential(1)}${r.telemetryField ? " (" + r.telemetryField + ")" : ""}`;
  console.log(`${r.ok ? "ok  " : "FAIL"} ${instrument.padEnd(6)} ${r.name.padEnd(34)} ${String(r.sr).padStart(6)} Hz ${r.seconds.toFixed(1).padStart(5)} s  peak ${r.peak.toFixed(3)}  max diff ${r.diffDb.toFixed(1)} dB${tel}${r.overflow ? "  deferred " + r.overflow : ""}`);
}
console.log(`${mine.length - bad} / ${mine.length} cases agree with ${instrument === "violin" ? "the original page's model" : `the model of the ${instrument}`}${parts > 1 ? `, part ${part} of ${parts}` : ""}`);
const out = option("--json", null);
if (out) { mkdirSync(dirname(out), { recursive: true }); writeFileSync(out, JSON.stringify(results, null, 1)); }
process.exit(bad ? 1 : 0);
