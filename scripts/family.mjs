// The instruments: the violin of the original, and those made from it.
//
// There is no original of the others. familyModel() replaces, in the text of the
// original's model (reference/index.html, <script id="dsp">), the constants that
// depend on the instrument. The result is
// - the source of the body modes and evenness tables, dsp/<name>_tables.lib
//   (scripts/gen_tables.mjs), and
// - the reference that dsp/<name>.dsp is checked against, sample for sample
//   (make parity, make web-check and make juce-check).
// The constants of the strings and of the filters are written once, in
// dsp/<name>.lib, where the Faust program and this file read them. The body is
// here: its modes reach the Faust program through the generated tables.
//
// Where the values come from. The pitch falls faster than the size: a viola is tuned
// a fifth under the violin (a ratio of 0.67) for a body 1.15 times as long, a
// cello a twelfth (0.33) for twice the length, a double bass by 0.22 for three
// times. Their low modes lie at about 0.82, 0.37 and 0.22 times those of the violin, the orders of magnitude given by published modal
// analyses. The levels of the modes, the radiation and the losses of the strings
// are estimates, set by measuring the notes they give, not measurements of an
// instrument.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
// The numbers and the tuples of numbers of dsp/<name>.lib
function constants(name) {
  const c = {};
  for (const [, key, value] of readFileSync(join(ROOT, 'dsp', `${name}.lib`), 'utf8').replace(/\/\/.*/g, '').matchAll(/(\w+) = ([-\d.]+|\([-\d., ]+\));/g))
    c[key] = value[0] === '(' ? value.slice(1, -1).split(',').map(Number) : +value;
  return c;
}

// In the order of the tabs. The key is the name of its files in dsp/ and web/dsp/. page: the first and last octave of the
// computer keys and the one they start in; the spectrum (lowest frequency, highest over lowest, lines), the samples of
// the waveform; stage: the 3D view, whose violin is drawn at a tenth of its size in centimetres. size: real size over drawn
// size; back: the back plate; top: the strings at the bridge; board: slope of the fingerboard; heel: depth of the neck's
// foot; bow: section and length; shoulder: how the outline leaves the neck, sloping on a bass; upright: seen standing; side: 1 when the bow comes from the high string, -1 from the low one.
// body: the modes [frequency, Q, level, left, right] of the air and of the plates; radiation: dB at third-octave points
// from `from`; the dense field: first and last frequency, spacing, the frequency from which it widens; near: under
// it the body radiates the same way on both sides. partials: how many count in the evenness, and up to which frequency.
export const FAMILY = {
  violin: { name: 'Violin', ...constants('violin'),
    page: { bases: [48, 84], base: 60, spectrum: [200, 60, [500, 1000, 2000, 5000]], range: '200 Hz to 12 kHz', wave: 1100,
      stage: { size: 1, back: -.345, top: .478, board: .151, heel: .2, bow: [1, 1], side: 1 } } },
  viola: { name: 'Viola', ...constants('viola'),
    body: { modes: [[225, 15, .5, 1, .95], [330, 29, .38, -1, .8], [381, 39, 1.2, 1, .9], [457, 37, 1.35, -1, .9]],
      radiation: [-18.9, -17.7, 2.4, 2.7, -4, -1, -1.3, -1.3, -3.9, -7, -6, -9.5, -14.5, -16.5, -17.1, -18, -20], from: 260,
      field: [502, 11000, 13, 40, 3500], near: 820, partials: [30, 8000] },
    page: { bases: [48, 84], base: 48, spectrum: [130, 70, [200, 500, 1000, 2000, 5000]], range: '130 Hz to 9 kHz', wave: 1500,
      stage: { size: 1.15, back: -.37, top: .482, board: .152, heel: .23, bow: [.93, .87], side: 1 } } },
  cello: { name: 'Cello', ...constants('cello'),
    body: { modes: [[102, 14, .6, 1, .95], [144, 26, .4, -1, .8], [176, 34, 1.1, 1, .9], [208, 32, 1.35, -1, .9]],
      radiation: [-18, -14, -3, -1, -3, -2, -2, -3, -4, -4, -6, -6, -5, -7, -12, -17, -22, -26], from: 125,
      field: [232, 7500, 7, 20, 1500], near: 450, partials: [48, 6000] },
    page: { bases: [36, 72], base: 48, spectrum: [60, 100, [100, 200, 500, 1000, 2000]], range: '60 Hz to 6 kHz', wave: 2000,
      stage: { size: 2.12, back: -.6, top: .544, board: .171, heel: .5, bow: [.6, .455], side: -1, endpin: true, upright: true } } },
  bass: { name: 'Bass', ...constants('bass'),
    body: { modes: [[61, 13, .6, 1, .95], [86, 24, .4, -1, .8], [106, 30, 1.1, 1, .9], [125, 30, 1.35, -1, .9]],
      radiation: [-18, -14, -3, -1, -3, -2, -2, -3, -4, -4, -6, -6, -5, -7, -12, -17, -22, -26], from: 75,
      field: [139, 5000, 4.2, 12, 900], near: 270, partials: [64, 4000] },
    page: { bases: [24, 60], base: 36, spectrum: [35, 100, [50, 100, 200, 500, 1000, 2000]], range: '35 Hz to 3.5 kHz', wave: 3400,
      stage: { size: 3.2, back: -.62, top: .56, board: .176, heel: .5, bow: [.5, .3], side: -1, endpin: true, shoulder: [20, 44], upright: true } } },
};

// The original's text for each constant of the violin, the text for another instrument, how many times
const PATCHES = i => { const { OPENS: o, LOW, HIGH, RING, body: b } = i, [first, last, step, more, wide] = b.field; return [
  // the strings
  ['SIZE = 2048', `SIZE = ${i.SIZE}`, 1],
  ['const OPEN = [55, 62, 69, 76]; ', `const OPEN = [${o}]; `, 1],
  ['Math.exp(-TAU * 13000 / fs)', `Math.exp(-TAU * ${i.BRIDGEF} / fs)`, 1],
  ['(isOpen ? 1.9 : s.held ? .8 : .3)', `(isOpen ? ${RING[0]} : s.held ? ${RING[1]} : ${RING[2]})`, 1],
  ['Math.pow(440 / s.f0, .4)', `Math.pow(${i.RINGF} / s.f0, .4)`, 1],
  ['(6200 + 2300 * i)', `(${i.LOSSF} + ${i.LOSSD} * i)`, 1],
  // the player: a stroke is heavier and nearer the bridge until the string catches, for as many periods as on the violin
  ['h / .035)', `h / (.035 * ${i.CATCH}))`, 1],
  ['s.age > .06', `s.age > .06 * ${i.CATCH}`, 1],
  ['1 - h / .05;', `1 - h / (.05 * ${i.CATCH});`, 1],
  // the player: the keyboard
  ['clamp(a, 55, 100)', `clamp(a, ${LOW}, ${HIGH})`, 3],
  ['m < 62 ? 0 : m < 69 ? 1 : m < 76 ? 2 : 3', `m < ${o[1]} ? 0 : m < ${o[2]} ? 1 : m < ${o[3]} ? 2 : 3`, 1],
  ['clamp(pitch - 55, 0, 45.99)', `clamp(pitch - ${LOW}, 0, 45.99)`, 1],
  ['hz(55 + m)', `hz(${LOW} + m)`, 1],
  ['k < 24 && k * f0 < 9000', `k < ${b.partials[0]} && k * f0 < ${b.partials[1]}`, 1],
  ['Math.exp(-TAU * 2000 / this.fs)', `Math.exp(-TAU * ${i.CORNERF} / this.fs)`, 1],
  // the body
  ['[[274, 16, .5, 1, .95], [402, 30, .35, -1, .8], [452, 42, 1.25, 1, .9], [538, 40, 1.6, -1, .9]]', JSON.stringify(b.modes), 1],
  ['const RADIATION = [-18.9, -17.7, 2.4, 2.7, -5, -1, -1.3, -1.3, -3.9, -7.5, -6, -10.1, -15.3, -16.5, -17.1, -17.2, -19.4];', `const RADIATION = [${b.radiation}];`, 1],
  ['for (let f = 612; f < Math.min(12500, fs * .45); f += (16 + 48 * r()) * Math.max(1, f / 4200))',
    `for (let f = ${first}; f < Math.min(${last}, fs * .45); f += (${step} + ${more} * r()) * Math.max(1, f / ${wide}))`, 1],
  ['Math.log2(f / 317.5)', `Math.log2(f / ${b.from})`, 1],
  ['c = f < 1000 ? .9 : .78', `c = f < ${b.near} ? .9 : .78`, 1],
  ['TAU * 330 / fs', `TAU * ${i.HPF} / fs`, 1],
  ['Math.exp(-TAU * 2600 / fs)', `Math.exp(-TAU * ${i.DRYF} / fs)`, 1],
  ['Math.log2(f / 600)', `Math.log2(f / ${i.BANDF})`, 1],
]; };

// The original's model for that instrument: unchanged for the violin
export function familyModel(source, id) {
  if (!FAMILY[id].body) return source;
  for (const [from, to, times] of PATCHES(FAMILY[id])) {
    const n = source.split(from).length - 1;
    if (n !== times) throw new Error(`reference/index.html: "${from}" found ${n} times, expected ${times}`);
    source = source.replaceAll(from, () => to);
  }
  return source;
}

// The page's performance script (the sequencer and the pieces) for the family, with the pieces of scripts/page/pieces.js
// in FAMILY_PIECES. A piece may have a shift in semitones, added to its notes; the recorded violinist's notes, from which
// the others borrow their gestures, move with the open strings. Nothing changes for the pieces of the violin.
const PERFORMANCE = [
  ['const midiOf = s => {', 'let shift = 0; // of the piece being performed, in semitones\nconst midiOf = s => {'],
  ["(m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0); };", "(m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + shift; };"],
  ['function perform(piece) {\n', 'function perform(piece) {\n  shift = piece.shift ?? 0; if (piece.replay) return replay(piece);\n'],
  ['notes[i].midi + player.centre[j]', 'notes[i].midi + shift + player.centre[j]'],
  ['EV.NOTE, q.midi, q.slur,', 'EV.NOTE, q.midi + shift, q.slur,'],
  ['Math.abs(d.midi - q.midi)', 'Math.abs(d.midi + OPEN[0] - 55 - q.midi)'],
  ['T = plain * (1 + human * (', 'T = plain * (1 + (piece.ensemble ? 0 : human) * ('], // the voices of a quartet stay together
  // and in tune together: alone, a note is up to 3 cents off and keeps a third of the intonation of the recorded note, which can be 20 cents off.
  // In a quartet it is centred on its pitch, with the vibrato and half of the drift of the recording; 2 cents make up for the friction's flattening.
  // The vibrato comes in between .1 and .3 s: the recorded ones start downwards, and the start of a note sounded up to 19 cents low.
  ['n + human * rnd() * (T < .16 ? .10 : .06)', 'n + human * rnd() * (piece.ensemble ? 0 : T < .16 ? .10 : .06)'],
  ['line.push({ at: on,', 'line.push({ ensemble: piece.ensemble, at: on,'],
  ['quick = clamp((len - 12) / 25, 0, 1); let mean = 0;\n', `quick = clamp((len - 12) / 25, 0, 1); let mean = 0, middle = 0, sway = 0, sum = 0;
    const enter = u => clamp((u - 10) / 20, 0, 1), read = u => d.at + (u > last ? (u = (u - last) % (2 * span)) < span ? last - u : turn + u - span : u);
    if (q.ensemble) { for (let u = 0; u < len; u++) { middle += player.centre[read(u)] / len; sway += enter(u) * player.vibrato[read(u)]; sum += enter(u); } sway /= sum || 1; }
`],
  ['track[o + 1] = player.vibrato[j] *', 'track[o + 1] = (q.ensemble ? enter(k - s) : 1) * (player.vibrato[j] - sway) *'],
  ['clamp(player.centre[j] - .7 * d.tune, -.22, .16)', '(q.ensemble ? clamp(.5 * (player.centre[j] - middle), -.1, .1) + .02 : clamp(player.centre[j] - .7 * d.tune, -.22, .16))'],
];
export function familyPerformance(script) {
  const page = f => readFileSync(join(ROOT, 'scripts', 'page', f), 'utf8'), pieces = `const TAKES = ${page('takes.json').trim()};\n${page('takes.js')}${page('pieces.js')}`;
  for (const [from, to] of [...PERFORMANCE, ['const pieceById = ', `${pieces}const pieceById = `]]) {
    if (script.split(from).length !== 2) throw new Error(`reference/index.html: "${from}" expected once`);
    script = script.replace(from, () => to);
  }
  return script;
}
