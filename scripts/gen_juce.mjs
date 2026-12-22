// Writes the page of the JUCE plugin: web/index.html, the page of the web
// version, with juce/page/native-audio.js before its user interface and
// juce/page/native-sync.js after it. Nothing else changes: same 3D view, same
// pieces, same controls. Run by make juce-export.
//   node scripts/gen_juce.mjs generated/juce/index.html
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..'), read = f => readFileSync(join(ROOT, f), 'utf8');
let html = read('web/index.html');
const patch = (from, to) => { if (html.split(from).length !== 2) throw new Error(`web/index.html: ${from} expected once`); html = html.replace(from, () => to); };
const ui = '<script>\n// ═══════════════════════════════════════════════════════════════════════════\n// USER INTERFACE\n';
patch(ui, `<script>\n${read('juce/page/native-audio.js')}</script>\n${ui}`);
patch('</script>\n</body>', `</script>\n<script>\n${read('juce/page/native-sync.js')}</script>\n</body>`);
patch('The model runs in Faust: dsp/cremona_web.dsp, compiled to WebAssembly', 'The model runs in Faust: dsp/cremona_web.dsp, compiled to C++');
writeFileSync(process.argv[2], html);
