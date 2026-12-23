// make stage-check: the places of the quartet (dsp/stage.dsp, compiled to WebAssembly), measured on noise:
// - without a place, a player goes through bit for bit, and so does the sum of several;
// - at places 1 to 4, the levels and the delay of the two channels are those of the places, worked out here from their angles;
//   1 and 4, 2 and 3 are mirror images; the power is that of the gain 0.7 on both channels, at 44.1, 48, 96 and 192 kHz;
// - space: with it, a player without a place still goes through bit for bit; the first reflection of each place comes when the geometry of
//   the room, worked out here, says; the reverberation lasts 1.5 s, and its two channels are not alike;
// - volume: 100 % is what goes through bit for bit, 50 % is half of the player and of its room, 0 nothing, and a change makes no click;
// - taking or leaving a place is a fade: no step larger than the signal's own, and the output is the input again after it.
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { FaustWasmDsp } from "../web/faust-wasm-dsp.js";

const web = join(dirname(fileURLToPath(import.meta.url)), "..", "web/dsp"), B = 128, PLAYERS = 5;
const compiled = { module: new WebAssembly.Module(readFileSync(join(web, "stage.wasm"))), json: JSON.parse(readFileSync(join(web, "stage.json"), "utf8")) };
let failed = 0; const check = (ok, what) => { if (!ok) failed++; console.log(`${ok ? "ok  " : "FAIL"} ${what}`); };
let seed = 1; const noise = () => (seed = seed * 16807 % 2147483647) / 2147483647 - .5;

// inputs: { player: [L, R] }; seats: [[sample, player, seat], ...], or [sample, player, %, "volume"]
function render(fs, n, inputs, seats, space = 0) {
  const dsp = new FaustWasmDsp(compiled, fs, B), L = new Float64Array(n), R = new Float64Array(n), todo = seats.slice(); dsp.set("space", space);
  for (let i = 0; i < n; i += B) {
    while (todo.length && todo[0][0] <= i) { const [, p, s, what = "seat"] = todo.shift(); if (dsp.get(what + p) === undefined) throw new Error("no " + what); dsp.set(what + p, s); }
    for (let p = 0; p < PLAYERS; p++) for (let c = 0; c < 2; c++) for (let k = 0; k < B; k++) dsp.input(2 * p + c)[k] = inputs[p]?.[c][i + k] ?? 0;
    dsp.compute(B); L.set(dsp.output(0).subarray(0, B), i); R.set(dsp.output(1).subarray(0, B), i);
  }
  return [L, R];
}
const N = 128 * 400, stereo = () => [Float64Array.from({ length: N }, noise), Float64Array.from({ length: N }, noise)];
const same = (a, b, from = 0) => a.every((x, i) => i < from || x === b[i]);

{
  const x = stereo(), y = stereo(), one = render(48000, N, { 0: x }, []), two = render(48000, N, { 0: x, 3: y }, [], 100);
  check(same(one[0], x[0]) && same(one[1], x[1]), "no place: the player goes through bit for bit");
  check(two[0].every((v, i) => v === x[0][i] + y[0][i]) && two[1].every((v, i) => v === x[1][i] + y[1][i]), "no place: two players are added, nothing else");
  const fade = render(48000, N, { 2: x }, [[N / 4, 2, 1], [N / 2, 2, 0]], 100);
  check(!same(fade[0], x[0], N / 4) && same(fade[0], x[0], N / 2 + 2560) && same(fade[1], x[1], N / 2 + 2560), "a place left, in a room: the player goes through bit for bit after 50 ms");
  const slow = Float64Array.from({ length: N }, (_, i) => Math.sin(2 * Math.PI * 110 * i / 48000)), f = render(48000, N, { 2: [slow, slow] }, [[N / 4, 2, 1], [N / 2, 2, 4], [3 * N / 4, 2, 0]]);
  let step = 0; for (const c of f) for (let i = 1; i < N; i++) step = Math.max(step, Math.abs(c[i] - c[i - 1]));
  const full = render(48000, N, { 1: x }, [[0, 1, 2]], 100), half = render(48000, N, { 1: x }, [[0, 1, 2], [0, 1, 50, "volume"]], 100), none = render(48000, N, { 1: x, 3: y }, [[0, 1, 2], [0, 3, 4], [0, 1, 0, "volume"]]), other = render(48000, N, { 3: y }, [[0, 3, 4], [0, 1, 2]]);
  const back = render(48000, N, { 0: x }, [[0, 0, 30, "volume"], [N / 4, 0, 100, "volume"]]), tail = 48000 * .9, apart = (a, b, k) => { let m = 0; for (let c = 0; c < 2; c++) for (let i = tail; i < N; i++) m = Math.max(m, Math.abs(a[c][i] - k * b[c][i])); return m; };
  check(N > tail && same(none[0], other[0], 2560) && same(none[1], other[1], 2560), "volume 0: nothing of the player is left");
  check(apart(half, full, .5) < 2e-3 && apart(half, full, 1) > .1, `volume 50 %: half of the player and of its room, within ${apart(half, full, .5).toExponential(1)}`);
  check(!same(back[0], x[0]) && same(back[0], x[0], N / 4 + 2560) && same(back[1], x[1], N / 4 + 2560), "volume back to 100 %: the player goes through bit for bit after 50 ms");
  const moved = render(48000, N, { 2: [slow, slow] }, [[0, 2, 3], [N / 4, 2, 0, "volume"], [N / 2, 2, 150, "volume"]]); let jump = 0; for (const c of moved) for (let i = 2560; i < N; i++) jump = Math.max(jump, Math.abs(c[i] - c[i - 1]));
  check(jump < 1.6 * 2 * Math.PI * 110 / 48000, `changing the volume: no click, largest step ${(jump / (2 * Math.PI * 110 / 48000)).toFixed(2)} of the sine's own`);
  check(step < 1.2 * 2 * Math.PI * 110 / 48000, `taking, changing and leaving a place: no click, largest step ${(step / (2 * Math.PI * 110 / 48000)).toFixed(2)} of the sine's own`);
}
// band-limited noise, the same in both channels: a sum of sines, whose delay is read on their phases
const FREQ = [150, 370, 730, 1130, 1970, 2930, 4310, 6070];
for (const fs of [44100, 48000, 96000, 192000]) {
  const n = 128 * Math.ceil(fs / 128), x = Float64Array.from({ length: n }, (_, i) => FREQ.reduce((s, f) => s + Math.sin(2 * Math.PI * f * i / fs), 0) / 8), got = [];
  for (let seat = 1; seat <= 4; seat++) for (const p of [seat - 1, 4]) {
    const y = render(fs, n, { [p]: [x, x] }, [[0, p, seat]]), from = Math.round(fs * .3), len = Math.round(fs * .5);
    const bin = (c, f) => { let a = 0, b = 0, w = 0; for (let i = 0; i < len; i++) { const h = .5 - .5 * Math.cos(2 * Math.PI * i / len), t = 2 * Math.PI * f * (i + from) / fs; a += h * c[i + from] * Math.cos(t); b += h * c[i + from] * Math.sin(t); w += h; } return [2 * a / w * 8, 2 * b / w * 8]; };
    const angle = [-39, -13.5, 13.5, 39][seat - 1], pan = (.5 + angle / 156) * Math.PI / 2, want = [.7 * Math.SQRT2 * Math.cos(pan), .7 * Math.SQRT2 * Math.sin(pan)], lag = -.17 * Math.sin(angle * Math.PI / 180) / 343;
    let gain = 0, time = 0;
    for (const f of FREQ) {
      const [l, r] = y.map(c => bin(c, f)), g = [l, r].map(v => Math.hypot(...v));
      gain = Math.max(gain, ...g.map((v, k) => Math.abs(20 * Math.log10(v / want[k]))));
      let d = (Math.atan2(l[0], l[1]) - Math.atan2(r[0], r[1])) / (2 * Math.PI * f) - lag; d -= Math.round(d * f) / f; time = Math.max(time, Math.abs(d)); // how much later the right channel is
    }
    got.push({ y, gain, time, level: 20 * Math.log10(want[0] / want[1]), lag, p, seat });
  }
  check(got.every(g => g.gain < .1 && g.time < 2e-6), `${fs} Hz: places 1 to 4, level within ${Math.max(...got.map(g => g.gain)).toFixed(3)} dB and delay within ${(1e6 * Math.max(...got.map(g => g.time))).toFixed(2)} us of ${got.filter((_, i) => i % 2 === 0).map(g => `${g.level.toFixed(1)} dB ${(1000 * g.lag).toFixed(2)} ms`).join(", ")}`);
  const worst = Math.max(mirrorOf(got, 1, 4), mirrorOf(got, 2, 3)); check(worst < 1e-3, `${fs} Hz: 1 and 4, 2 and 3 are mirror images, ${worst.toExponential(1)}`);
  function mirrorOf(all, a, b) { const A = all.find(g => g.seat === a), Z = all.find(g => g.seat === b), from = Math.round(fs * .4); let m = 0; for (let i = from; i < n; i++) m = Math.max(m, Math.abs(A.y[0][i] - Z.y[1][i]), Math.abs(A.y[1][i] - Z.y[0][i])); return m; }
}
// the room at 100 %, on an impulse: what is left without the direct sound, which the space lowers by 0.7
for (const fs of [44100, 48000, 96000, 192000]) {
  const at = 128 * Math.ceil(fs / 128), n = at + 128 * Math.ceil(1.6 * fs / 128), x = new Float64Array(n); x[at] = 1; const got = [];
  for (let seat = 1; seat <= 4; seat++) {
    const dry = render(fs, n, { 0: [x, x] }, [[0, 0, seat]]), wet = render(fs, n, { 0: [x, x] }, [[0, 0, seat]], 100), room = wet.map((c, k) => c.map((v, i) => v - .7 * dry[k][i]));
    const sum = (f, a, b) => { let v = 0; for (let i = at + Math.round(a * fs); i < Math.min(n, at + Math.round(b * fs)); i++) v += f(i); return v; }, energy = (c, a, b) => sum(i => c[i] ** 2, a, b), dB = v => 10 * Math.log10(v);
    const angle = [-39, -13.5, 13.5, 39][seat - 1] * Math.PI / 180, far = [3.2, 4.1, 4.1, 3.2][seat - 1], X = far * Math.sin(angle), Y = far * Math.cos(angle);
    const want = Math.min(Math.hypot(13 - Math.abs(X), Y), Math.hypot(X, 14 - Y)) - far; // the nearest side wall, or the wall behind
    const first = Math.min(...room.map(c => c.findIndex((v, i) => i >= at && Math.abs(v) > 3e-3))) - at;
    const tail = room.map(c => dB(energy(c, .3, .5) / energy(c, .9, 1.1)) / .6), alike = sum(i => room[0][i] * room[1][i], .1, 1) / Math.sqrt(energy(room[0], .1, 1) * energy(room[1], .1, 1));
    got.push({ late: first / fs - want / 343, level: dB((energy(room[0], 0, 1.5) + energy(room[1], 0, 1.5)) / (energy(dry[0], 0, .05) + energy(dry[1], 0, .05)) / .49), t60: 60 / ((tail[0] + tail[1]) / 2), alike, room, ms: 1000 * want / 343 });
  }
  // before 28 ms, when the reverberation common to all begins, which is not symmetrical
  const mirror = (a, b) => { let m = 0; for (let i = at; i < at + Math.round(.027 * fs); i++) m = Math.max(m, Math.abs(got[a].room[0][i] - got[b].room[1][i]), Math.abs(got[a].room[1][i] - got[b].room[0][i])); return m; };
  const t = got.map(g => g.t60), l = got.map(g => g.level), f = (v, d = 1) => v.toFixed(d);
  check(got.every(g => Math.abs(g.late) < 3 / fs + 1e-4), `${fs} Hz: the first reflections at ${got.map(g => f(g.ms)).join(", ")} ms, as the room says`);
  check(Math.max(mirror(0, 3), mirror(1, 2)) < 1e-9, `${fs} Hz: those of 1 and 4, 2 and 3 are mirror images`);
  check(t.every(v => v > 1.2 && v < 1.7) && l.every(v => v > 0 && v < 4) && got.every(g => Math.abs(g.alike) < .3), `${fs} Hz: reverberation ${f(Math.min(...t), 2)} to ${f(Math.max(...t), 2)} s, room ${f(Math.min(...l))} to ${f(Math.max(...l))} dB over the direct sound, correlation of its channels ${f(Math.max(...got.map(g => Math.abs(g.alike))), 2)} at most`);
}
console.log(failed ? `${failed} failed` : "the stage: all passed"); process.exit(failed ? 1 : 0);
