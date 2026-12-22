// The knobs of dsp/cremona.dsp against those of the page (CONTROLS of reference/index.html):
// same names, ranges and defaults. Exit 1 on any difference.
//   node scripts/check_params.mjs        (FAUSTPROBE: default faustprobe)
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { CONTROLS } from '../tests/cremona.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = execFileSync(process.env.FAUSTPROBE || 'faustprobe',
  ['--list-params', '--format', 'json', '-I', join(ROOT, 'dsp'), join(ROOT, 'dsp', 'cremona.dsp')], { encoding: 'utf8' });
const faust = JSON.parse(out).controls;
let bad = 0;
for (const [name, min, max, , init] of CONTROLS) {
  const leaf = '/' + name.replace(/ /g, '_');
  const c = faust.filter(x => x.path.endsWith(leaf));
  if (c.length !== 1) { console.error(`${name}: ${c.length} Faust controls`); bad++; continue; }
  const [f] = c;
  if (f.min !== min || f.max !== max || f.init !== init) { console.error(`${name}: page [${min}, ${max}] ${init}, Faust [${f.min}, ${f.max}] ${f.init}`); bad++; }
}
if (bad) process.exit(1);
console.log(`the ${CONTROLS.length} knobs of the page: same names, ranges and defaults in dsp/cremona.dsp`);
