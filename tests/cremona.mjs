// The physical model of the original page, loaded as it is: the text of the
// <script type="text/plain" id="dsp"> element of reference/index.html, which the
// page itself runs in its AudioWorklet and its OfflineAudioContext. INSTRUMENTS has
// that model for each instrument of scripts/family.mjs.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { FAMILY, familyModel, familyPerformance } from '../scripts/family.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const html = readFileSync(join(ROOT, 'reference', 'index.html'), 'utf8');
const m = /<script type="text\/plain" id="dsp">([\s\S]*?)<\/script>/.exec(html);
if (!m) throw new Error('reference/index.html: no <script id="dsp"> element');
export const source = m[1];
const evaluate = text => new Function(`${text}
return { Violin, Body, Hall, BowedString, EV, OPEN, CTL, SIZE, MU_S, MU_D, TORS, TSPEED, PARAMS, hz, limit, clamp };`)();
export const model = evaluate(source);

// The ten knobs of the page (CONTROLS of the user interface script): name, minimum, maximum, unit, default.
const ui = /const CONTROLS = (\[[\s\S]*?\]\]);/.exec(html);
export const CONTROLS = new Function(`return ${ui[1]};`)();
const pr = /const PRESETS = (\{[^}]*\});/.exec(html);
export const PRESETS = new Function(`return ${pr[1]};`)();

// The performance script of the page (the pieces, their scores, the gestures of
// the recorded violinist, perform()), run with the model's constants in scope.
const perf = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(x => x[1]).find(s => s.includes('const TAKE'));
export const performance = new Function(`${source}
${perf}
return { perform, PIECES, player, TAKE };`)();

// What the tests need of each instrument: the text of its model, the model, the page's pieces,
// the key it starts on, and how far its open strings are from the violin's
export const INSTRUMENTS = Object.fromEntries(Object.entries(FAMILY).map(([id, { KEY, LOW }], index) => {
  const text = familyModel(source, id);
  return [id, { index, source: text, key: KEY, shift: LOW - 55, model: id === 'violin' ? model : evaluate(text),
    performance: id === 'violin' ? performance : new Function(`${text}\n${familyPerformance(perf)}\nreturn { perform, PIECES: FAMILY_PIECES.${id}, player, TAKE };`)() }];
}));
