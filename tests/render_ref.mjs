// Renders a case with the original model (reference/index.html), as the page plays it live.
//   node tests/render_ref.mjs CASE.json OUT.f64
// CASE: { "instrument": "violin" (or "cello": scripts/cello_model.mjs), "sr": 48000, "frames": N, "set": {"Bow pressure": 50, ...}, "at": [[frame, {"gate": 1, "key": 69, ...}], ...] }
// "set" gives the knobs (names of the page's CONTROLS) and the initial note controls; "at" the changes,
// at exact frames. The note controls are turned into the events the page's keyboard handlers fire
// (noteOn, noteOff, the space bar, the articulation buttons, a MIDI expression controller).
// OUT: the two channels, interleaved, float64 little endian.
import { readFileSync, writeFileSync } from 'node:fs';
import { INSTRUMENTS, CONTROLS } from './cremona.mjs';

const spec = JSON.parse(readFileSync(process.argv[2], 'utf8'));
const instrument = INSTRUMENTS[spec.instrument ?? 'violin'], { Violin, EV } = instrument.model;
const sr = spec.sr ?? 48000, frames = spec.frames;
const params = CONTROLS.map(c => spec.set?.[c[0]] ?? c[4]);
params.push(100); // the human player: no effect without a score
const v = new Violin(sr);
v.setParams(params, true);   // the AudioWorklet constructor: setParams(o.params, true)

const ui = { gate: 0, key: instrument.key, velocity: 1, articulation: 0, 'bow change': 0 };
for (const k of Object.keys(ui)) if (spec.set && k in spec.set) ui[k] = spec.set[k];
const at = [[0, {}], ...(spec.at ?? [])].sort((a, b) => a[0] - b[0]);
const fire = (...e) => { for (const [t, a = 0, b = 0, c = 0, d = -1, x = 0] of e) v.fire(t, a, b, c, d, x); };
const prev = { gate: 0, key: ui.key, velocity: ui.velocity, articulation: 0, 'bow change': 0 };
function events(now) {
  // the page: noteOn(m, velocity), noteOff(m), the space bar, the articulation buttons
  const pizz = now.articulation === 2, on = now.gate > 0 && !(prev.gate > 0), off = !(now.gate > 0) && prev.gate > 0;
  const change = now.gate > 0 && prev.gate > 0 && now.key !== prev.key, play = on || change;
  if (now.articulation !== prev.articulation) fire([EV.TREM, now.articulation === 1 ? 11 : 0]);
  if (play) {
    if (pizz) fire([EV.PLUCK, now.key, now.velocity]);
    else {
      const glide = change ? .025 + .004 * Math.abs(now.key - prev.key) : .04;
      fire([EV.DYN, now.velocity, .02], [EV.TREM, now.articulation === 1 ? 11 : 0], [EV.NOTE, now.key, change ? 1 : 0, glide]);
    }
  } else if (now.gate > 0 && prev.gate > 0 && now.velocity !== prev.velocity) fire([EV.DYN, now.velocity, .03]);
  if (now['bow change'] > 0 && !(prev['bow change'] > 0) && now.gate > 0 && !play) fire([EV.NOTE, now.key, 0, .04]);
  if (off && !pizz) fire([EV.LIFT, .07]);
  Object.assign(prev, now);
}

const L = new Float32Array(frames), R = new Float32Array(frames);
const out = new Float64Array(2 * frames);
let pos = 0;
for (let j = 0; j < at.length; j++) {
  const [frame, change] = at[j];
  if (frame > pos) { render(frame - pos); }
  // a knob: the page's setParam, then send({ params }), then the worklet's v.setParams(d.params)
  let knobs = false;
  for (const [k, x] of Object.entries(change)) {
    const i = CONTROLS.findIndex(c => c[0] === k);
    if (i >= 0) { params[i] = x; knobs = true; } else ui[k] = x;
  }
  if (knobs) v.setParams(params);
  events({ ...ui });
}
render(frames - pos);
function render(n) {
  // the worklet renders into Float32Array blocks; render() itself is in double
  const l = new Float64Array(n), r = new Float64Array(n);
  v.render(l, r, n);
  for (let i = 0; i < n; i++) { out[2 * (pos + i)] = l[i]; out[2 * (pos + i) + 1] = r[i]; }
  pos += n;
}
writeFileSync(process.argv[3], Buffer.from(out.buffer));
