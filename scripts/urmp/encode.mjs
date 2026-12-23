// A voice as the page keeps it (scripts/page/takes.js says what is in it and reads it). solve.mjs uses encode(), to tune what will be played.
//   node scripts/urmp/encode.mjs WORK    joins the takes of WORK in scripts/page/takes.json
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const PAGE = join(dirname(fileURLToPath(import.meta.url)), '..', 'page'), RANGE = new Function(`return ${/const TAKE_RANGE = (\{.*\});/.exec(readFileSync(join(PAGE, 'takes.js'), 'utf8'))[1]}`)();
export const VOICES = ['violin contrapunctus', 'viola contrapunctus', 'cello contrapunctus', 'bass contrapunctus', 'violin air', 'violin air-2', 'viola air', 'cello air'];
export function encode({ frames: n, notes, speed, force, drift, vibrato, attack, soft }) {
  const bytes = [];
  // count values, one every step frames, of the part of a curve that has len frames; after its end the curve goes on straight
  const put = (name, x, a, len, count, step) => {
    const [low, high] = RANGE[name], end = a + len - 1, slope = len > 1 ? x[end] - x[end - 1] : 0;
    for (let i = 0; i < count; i++) { const over = Math.max(0, i * step - len + 1), v = over ? x[end] + over * slope : x[a + i * step]; bytes.push(Math.round(255 * Math.min(1, Math.max(0, (v - low) / (high - low))))); }
  };
  put('speed', speed, 0, n, Math.ceil(n / 4) + 1, 4); put('force', force, 0, n, Math.ceil(n / 8) + 1, 8);
  const tenth = s => { const t = Math.round(s * 1e4), k = Math.round(s * 100); return Math.round(t / 100) > k ? t - 1 : t; }; // in the same frame
  let before = 0;
  const times = notes.map(q => {
    const on = tenth(q.on), end = tenth(q.end), a = Math.round(q.on * 100), len = Math.min(n, Math.round(q.end * 100)) - a;
    put('drift', drift, a, len, Math.floor((len - 1) / 12) + 2, 12); if (len > 9) put('vibrato', vibrato, a + 9, len - 9, Math.floor((len - 10) / 3) + 2, 3);
    const word = [on - before, Math.round(4 * q.centre), Math.round(4 * q.start), ...q.rest ? [end - on] : []].join(','); before = on; return word;
  }).join(' ');
  return { frames: n, ...attack && { attack }, ...soft && { soft }, times, data: Buffer.from(bytes).toString('base64') };
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const text = `{\n${VOICES.map(v => `${JSON.stringify(v)}: ${readFileSync(join(process.argv[2], `take-${v.replace(' ', '-')}.json`), 'utf8')}`).join(',\n')}\n}\n`;
  writeFileSync(join(PAGE, 'takes.json'), text); console.log(`wrote scripts/page/takes.json, ${Math.round(text.length / 1024)} KB`);
}
