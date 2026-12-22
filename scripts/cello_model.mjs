// The cello as a change of the original model. There is no original cello: this
// file replaces, in the text of the original's model (reference/index.html,
// <script id="dsp">), the constants that depend on the instrument. The result is
// - the source of the body modes and evenness tables of dsp/cello_tables.lib
//   (scripts/gen_tables.mjs), and
// - the reference that dsp/cello.dsp is checked against, sample for sample
//   (make parity, make web-check and make juce-check).
// dsp/cello.lib has the same values for the Faust program: change them together.
//
// Where they come from. The cello is tuned a twelfth (19 semitones, a ratio of
// 0.33) under the violin. Its body is only about twice as long, and its low
// modes lie at about 0.37 times those of the violin: the air mode near 100 Hz,
// the main plate modes between 140 and 220 Hz, the orders of magnitude given
// by published modal analyses. The levels of the modes, RADIATION and the losses
// of the strings are estimates, set by measuring the notes they give, not
// measurements of an instrument.
export const CELLO = { open: [36, 43, 50, 57], low: 36, high: 81, key: 50 };   // C2 G2 D3 A3

const PATCHES = [ // [text of the original, its replacement, how many times]
  // the strings
  ['SIZE = 2048', 'SIZE = 4096', 1],                                  // a period of C2 is 2900 steps
  ['const OPEN = [55, 62, 69, 76]; ', 'const OPEN = [36, 43, 50, 57]; ', 1],
  ['Math.exp(-TAU * 13000 / fs)', 'Math.exp(-TAU * 10000 / fs)', 1],     // bridge reflection
  ['(isOpen ? 1.9 : s.held ? .8 : .3)', '(isOpen ? 2.4 : s.held ? 1.1 : .35)', 1],   // ringing times
  ['Math.pow(440 / s.f0, .4)', 'Math.pow(146.8 / s.f0, .4)', 1],
  ['(6200 + 2300 * i)', '(3400 + 1000 * i)', 1],                       // losses at the finger
  // the player: the keyboard is a twelfth lower
  ['clamp(a, 55, 100)', 'clamp(a, 36, 81)', 3],
  ['m < 62 ? 0 : m < 69 ? 1 : m < 76 ? 2 : 3', 'm < 43 ? 0 : m < 50 ? 1 : m < 57 ? 2 : 3', 1],
  ['clamp(pitch - 55, 0, 45.99)', 'clamp(pitch - 36, 0, 45.99)', 1],
  ['hz(55 + m)', 'hz(36 + m)', 1],
  ['k < 24 && k * f0 < 9000', 'k < 48 && k * f0 < 6000', 1],            // evenness: the partials that count
  ['Math.exp(-TAU * 2000 / this.fs)', 'Math.exp(-TAU * 1100 / this.fs)', 1],   // corner rounding
  // the body: air mode, three plate modes, then a dense field, closer in frequency than the violin's
  ['[[274, 16, .5, 1, .95], [402, 30, .35, -1, .8], [452, 42, 1.25, 1, .9], [538, 40, 1.6, -1, .9]]',
    '[[102, 14, .6, 1, .95], [144, 26, .4, -1, .8], [176, 34, 1.1, 1, .9], [208, 32, 1.35, -1, .9]]', 1],
  ['const RADIATION = [-18.9, -17.7, 2.4, 2.7, -5, -1, -1.3, -1.3, -3.9, -7.5, -6, -10.1, -15.3, -16.5, -17.1, -17.2, -19.4];',
    'const RADIATION = [-18, -14, -3, -1, -3, -2, -2, -3, -4, -4, -6, -6, -5, -7, -12, -17, -22, -26];', 1],
  ['for (let f = 612; f < Math.min(12500, fs * .45); f += (16 + 48 * r()) * Math.max(1, f / 4200))',
    'for (let f = 232; f < Math.min(7500, fs * .45); f += (7 + 20 * r()) * Math.max(1, f / 1500))', 1],
  ['Math.log2(f / 317.5)', 'Math.log2(f / 125)', 1],
  ['c = f < 1000 ? .9 : .78', 'c = f < 450 ? .9 : .78', 1],           // under it the body radiates the same way on both sides
  ['TAU * 330 / fs', 'TAU * 120 / fs', 1],                            // below the air mode
  ['Math.exp(-TAU * 2600 / fs)', 'Math.exp(-TAU * 1500 / fs)', 1],
  ['Math.log2(f / 600)', 'Math.log2(f / 230)', 1],                    // the bands of the display
];

export function celloModel(source) {
  for (const [from, to, times] of PATCHES) {
    const n = source.split(from).length - 1;
    if (n !== times) throw new Error(`reference/index.html: "${from}" found ${n} times, expected ${times}`);
    source = source.replaceAll(from, () => to);
  }
  return source;
}

// The page's performance script (the sequencer and the pieces) for both instruments. A piece may have
// a shift in semitones, added to its notes; the recorded violinist's notes, from which the others borrow
// their gestures, move with the open strings. Nothing changes for the pieces of the violin.
const PERFORMANCE = [
  ['const midiOf = s => {', 'let shift = 0; // of the piece being performed, in semitones\nconst midiOf = s => {'],
  ["(m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0); };", "(m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + shift; };"],
  ['function perform(piece) {\n', 'function perform(piece) {\n  shift = piece.shift ?? 0;\n'],
  ['notes[i].midi + player.centre[j]', 'notes[i].midi + shift + player.centre[j]'],
  ['EV.NOTE, q.midi, q.slur,', 'EV.NOTE, q.midi + shift, q.slur,'],
  ['Math.abs(d.midi - q.midi)', 'Math.abs(d.midi + OPEN[0] - 55 - q.midi)'],
];
export function familyPerformance(script, celloPieces) {
  for (const [from, to] of [...PERFORMANCE, ['const pieceById = ', `${celloPieces}const pieceById = `]]) {
    if (script.split(from).length !== 2) throw new Error(`reference/index.html: "${from}" expected once`);
    script = script.replace(from, () => to);
  }
  return script;
}
