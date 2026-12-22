// The engine of the web page: the Faust port (dsp/cremona_web.dsp, or
// dsp/cello_web.dsp for the cello, compiled to WebAssembly in double precision by
// faust-rs) behind the interface of the
// original's Violin class (reference/index.html, <script id="dsp">), so that the
// page and its worklet call it as they call the original: setParams, load,
// stop, fire, render, telemetry, time.
//
// The physics, the player and the gestures of the recorded violinist run in
// the Faust program. This file is its host, as the original's render loop is
// the host of its events:
// - it keeps the score (the events of load) and fires each event at the sample
//   where Violin.render fires it, through the event slots of the port, after
//   the events that the page sent before this block;
// - it hands the DSP the frames of the track around the one being read;
// - it rebuilds the displacement of the strings for the display
//   (BowedString.shape) from the values the DSP writes in its delay lines, and
//   runs the stroboscope of Violin.render.
import { FaustWasmDsp } from "./faust-wasm-dsp.js";

// Constants of the original model. SIZE, here only the lines rebuilt for the display, is the cello's: the violin needs half of it
export const TAU = 2 * Math.PI, CTL = 16, SIZE = 4096, MASK = SIZE - 1, SHAPE = 48, TRACK = 6, STRIDE = 7;
export const TEL = { f0: 0, time: 1, lead: 2, v: 3, force: 4, beta: 5, bow: 6, gate: 7, level: 8, count: 9, weight: 10, pitch: 14, energy: 18, modes: 22, player: 34, shape: 40, size: 40 + 4 * SHAPE };
export const EV = { NOTE: 0, LIFT: 1, DYN: 2, VIB: 3, END: 4, PLUCK: 5, TREM: 6, HAND: 7, FINGER: 8, LOAD: 9 };
const K = 8, HIST = 8;   // event slots and string steps per sample of dsp/cremona.dsp
const KNOBS = ["Bow/Bow_pressure", "Bow/Bow_velocity", "Bow/Bow_position", "Left_hand/Vibrato_rate", "Left_hand/Vibrato_depth",
  "Instrument/Resonance", "Bow/Bow_noise", "Instrument/Damping", "Instrument/Reverb", "Instrument/Volume", "Port/human"];
// Outputs of dsp/cremona_web.dsp
const O = { lead: 2, v2: 3, lastN: 4, lastBeta: 5, bowPos: 6, gate: 7, hand: 8, level: 9, strokes: 10, fe: 11,
  wt: 12, pitch: 16, energy: 20, idle: 24, bands: 25, run: 37, f0: 38, db: 42, dn: 46, slipped: 50, bri: 54, nut: 86, player: 118 };
const clamp = (x, a, b) => x < a ? a : x > b ? b : x;

export class CremonaEngine {
  /**
   * @param {{module: WebAssembly.Module, json: Object}} compiled dsp/cremona_web.dsp or dsp/cello_web.dsp
   * @param {number} fs sample rate
   * @param {number} blockSize largest number of frames of a render call
   */
  constructor(compiled, fs, blockSize = 128) {
    this.dsp = new FaustWasmDsp(compiled, fs, blockSize);
    if (!this.dsp.double) throw new Error("the WebAssembly module must be compiled with -double");
    this.fs = fs; this.os = Math.max(1, Math.round(180000 / fs));
    this.clock = 0; this.events = new Float64Array(0); this.next = 0; this.start = 0; this.track = null;
    this.queue = []; this.pending = []; this.count = new Array(K).fill(0); this.telCount = 0; this.overflow = 0;
    this.ring = new Array(8).fill(-1);   // the frame of the track held by each slot of the port
    this.tel = new Float32Array(TEL.size);
    this.last = new Float64Array(this.dsp.outputs);
    // display: the lines of the strings, rebuilt from what the DSP writes, and the stroboscope
    this.bri = Array.from({ length: 4 }, () => new Float64Array(SIZE)); this.nut = Array.from({ length: 4 }, () => new Float64Array(SIZE)); this.w = 0;
    this.phase = [0, 0, 0, 0]; this.slipped = [false, false, false, false]; this.strobe = 0; this.wantShape = 0;
    this.shapes = this.os <= HIST;
  }
  set(key, value) { this.dsp.set(key, value); }
  // Violin.setParams: the DSP takes the knobs at its first sample as setParams(p, true) does, and human only then
  setParams(p) { for (let i = 0; i < 11; i++) this.set(KNOBS[i], p[i] ?? 100); }
  get time() { return this.next < this.events.length ? Math.max(0, (this.clock - this.start) / this.fs) : -1; }
  fire(type, a = 0, b = 0, c = 0, d = -1, e = 0) { this.queue.push([type, a, b, c, d, e, this.time < 0 ? 1 : 0]); }
  // Violin.load: fire(END), dyn = dynT, then the score starts after delay seconds
  load(events, delay = .06, track = null) {
    let sum = 0, n = 0; if (track) for (let k = 3; k < track.length; k += TRACK, n++) sum += track[k];
    this.queue.push([EV.LOAD, delay, n ? sum / n : 1, track ? track.length / TRACK : 0, 0, 0, this.time < 0 ? 1 : 0]);
    this.track = track; this.events = events; this.next = 0; this.start = this.clock + delay * this.fs; this.ring.fill(-1);
  }
  stop() { this.next = this.events.length; this.fire(EV.END, 0, 0, 0, 0, 0); }

  // The frames of the track that the DSP may read in the next samples: around q = now * 100 (Violin.control)
  feedTrack() {
    const tr = this.track; if (!tr || this.next >= this.events.length) return;
    const frames = tr.length / TRACK, now = Math.max(0, (this.clock - this.start) / this.fs), i0 = clamp(now * 100, 1, frames - 4) | 0;
    for (let f = i0 - 2; f <= i0 + 5; f++) {
      if (f < 0 || f >= frames || this.ring[f & 7] === f) continue;
      this.ring[f & 7] = f;
      for (let c = 0; c < TRACK; c++) this.set(`Port/tr${f & 7}_${c}`, tr[f * TRACK + c]);
    }
  }

  // Violin.render, plus a request for telemetry at the last sample when tel is true
  render(L, R, n, tel = false) {
    const ev = this.events;
    for (let i = 0; i < n;) {
      // the events of this sample: those sent since the last block, then the score's
      const batch = this.pending.splice(0);
      if (i === 0) batch.push(...this.queue.splice(0));
      while (this.next < ev.length && this.clock >= this.start + ev[this.next] * this.fs) {
        const q = this.next; this.next += STRIDE;
        batch.push([ev[q + 1], ev[q + 2], ev[q + 3], ev[q + 4], ev[q + 5], ev[q + 6], this.next < ev.length ? 0 : 1]);
      }
      if (batch.length > K) { this.pending = batch.splice(K); this.overflow++; }   // a sample carries K events
      batch.forEach((e, k) => {
        ["type", "a", "b", "c", "d", "e", "neg"].forEach((name, j) => this.set(`Port/ev${k}_${name}`, e[j]));
        this.set(`Port/ev${k}_n`, ++this.count[k]);
      });
      this.set("Port/playing", this.next < ev.length ? 1 : 0);
      this.feedTrack();
      // run to the next event, or to the end of the block
      let m = n - i;
      if (this.pending.length) m = 1;
      else if (this.next < ev.length) m = Math.min(m, Math.max(1, Math.ceil(this.start + ev[this.next] * this.fs) - this.clock));
      if (tel) { if (i + m === n && m > 1) m--; else if (i + m === n) this.set("Port/tel", ++this.telCount); }
      this.dsp.compute(m);
      const l = this.dsp.output(0), r = this.dsp.output(1);
      for (let k = 0; k < m; k++) { L[i + k] = l[k]; R[i + k] = r[k]; }
      this.display(m);
      for (let c = 0; c < this.last.length; c++) this.last[c] = this.dsp.output(c)[m - 1];
      i += m; this.clock += m;
    }
  }

  // The lines of the strings and the stroboscope (Violin.render, after the audio)
  display(m) {
    const out = c => this.dsp.output(c), run = out(O.run), os = this.os;
    for (let k = 0; k < m; k++) {
      if (!run[k]) continue;
      for (let q = 0; q < 4; q++) {
        if (this.shapes) for (let s = os - 1; s >= 0; s--) {
          this.bri[q][(this.w + os - 1 - s) & MASK] = out(O.bri + HIST * q + s)[k];
          this.nut[q][(this.w + os - 1 - s) & MASK] = out(O.nut + HIST * q + s)[k];
        }
        if (out(O.slipped + q)[k]) this.slipped[q] = true;
      }
      this.w = (this.w + os) & MASK;
      for (let q = 0; q < 4; q++) {
        const a = this.phase[q]; this.phase[q] += out(O.f0 + q)[k] / this.fs;
        if (this.slipped[q]) { this.slipped[q] = false; if (this.phase[q] > .6) this.phase[q] = 1; }
        if (this.phase[q] >= 1) this.phase[q] -= 1;
        const p = this.phase[q], st = this.strobe;
        if (this.wantShape >> q & 1 && (a <= st && p > st || p < a && (st >= a || st < p))) {
          this.shape(q, out(O.db + q)[k], out(O.dn + q)[k]); this.wantShape &= ~(1 << q);
        }
      }
    }
  }

  // BowedString.shape: transverse displacement (m) from the bridge to the finger or the nut
  shape(q, db, dn) {
    const out = this.tel, o = TEL.shape + q * SHAPE;
    if (!this.shapes) { out.fill(0, o, o + SHAPE); return; }
    const bri = this.bri[q], nut = this.nut[q], w = this.w, fs = this.fs * this.os;
    const nb = Math.max(2, db | 0), nn = Math.max(2, dn | 0), hb = nb >> 1, hn = nn >> 1, n = hb + hn;
    let y = 0, k = 0;
    for (let i = 0; i < n; i++) {
      while (k < SHAPE && k * (n - 1) <= i * (SHAPE - 1)) out[o + k++] = y;
      if (i < hb) { const d = hb - i; y += bri[(w - d) & MASK] + bri[(w - nb + d) & MASK]; }
      else { const d = i - hb + 1; y -= nut[(w - d) & MASK] + nut[(w - nn + d) & MASK]; }
    }
    while (k < SHAPE) out[o + k++] = y;
    for (let j = 0; j < SHAPE; j++) out[o + j] = (out[o + j] - y * j / (SHAPE - 1)) / fs;
  }

  // Violin.telemetry: the state at the end of the last block; the DSP added the
  // energy of the modes at its last sample if render() was asked for it
  telemetry(dt) {
    const t = this.tel, v = this.last, lead = v[O.lead];
    this.strobe = (this.strobe + dt * .55) % 1; this.wantShape = 15;
    const gate = v[O.gate], hand = v[O.hand];
    t[0] = gate || hand || this.time >= 0 || v[O.level] > .004 ? v[O.f0 + lead] : 0; t[1] = this.time; t[2] = lead;
    t[3] = v[O.v2]; t[4] = v[O.lastN]; t[5] = v[O.lastBeta] || .11; t[6] = v[O.bowPos];
    t[7] = gate || hand ? 1 : 0; t[8] = v[O.level]; t[9] = v[O.strokes];
    for (let i = 0; i < 4; i++) { t[10 + i] = v[O.wt + i] * v[O.fe]; t[14 + i] = v[O.pitch + i]; t[18 + i] = Math.sqrt(v[O.energy + i]); }
    for (let i = 0; i < 12; i++) t[22 + i] = v[O.bands + i];
    // not in the original: pressure, speed, vibrato extent, vibrato, as the player plays them (the page's Gestures)
    for (let i = 0; i < 4; i++) t[TEL.player + i] = v[O.player + i];
    return t;
  }
}
