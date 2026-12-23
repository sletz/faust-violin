// The notes of the Air and of Contrapunctus I, voice by voice, for targets.py: [onset, pitch, length (in sixteenths), slur]
//   node scripts/urmp/scores.mjs WORK
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { INSTRUMENTS } from '../../tests/cremona.mjs';

const STEP = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 }, midi = s => { const m = /^([a-g])([#b]?)(\d)$/.exec(s); return STEP[m[1]] + (m[2] === '#') - (m[2] === 'b') + 12 * (+m[3] + 1); };
const out = {};
for (const [id, { performance }] of Object.entries(INSTRUMENTS)) for (const p of performance.PIECES) if (/^(air|contrapunctus)(-2)?$/.test(p.id)) {
  let t = 0, d = 1; const notes = [];
  for (const tok of p.score.split(/\s+/)) {
    if (!tok || '|!=&'.includes(tok[0])) continue;
    const m = /^([^:~'>*^\/]+)(?::([\d.]+))?(.*)$/.exec(tok); if (m[2]) d = +m[2];
    if (m[1] !== 'r' && m[1] !== '-') notes.push([t, midi(m[1]), d, +m[3].includes('~')]); t += d;
  }
  out[`${id} ${p.id}`] = { bpm: p.bpm, len: t, notes };
}
writeFileSync(join(process.argv[2], 'scores.json'), JSON.stringify(out));
