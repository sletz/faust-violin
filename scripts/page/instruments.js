// ── Instruments (scripts/page/instruments.js): the Violin and Cello tabs. Each has its model, its open strings, its keyboard,
// its pieces and its 3D view; the knobs are the player's and stay. The instrument that is left rings out on its own.
INSTRUMENTS.violin.stage = Stage; INSTRUMENTS.violin.pieces = PIECES; INSTRUMENTS.cello.pieces = CELLO_PIECES;
const instrumentTabs = Object.values(INSTRUMENTS).map(i => { const b = make('button', $('#instruments'), i.name); b.setAttribute('aria-pressed', i === instrument); b.onclick = () => setInstrument(i.id); return b; });
function setInstrument(id, quiet) { // quiet: the plugin has already changed, nothing to send
  const next = INSTRUMENTS[id]; if (next === instrument || recorder) return;
  if (quiet) { held.length = 0; current = null; } else { setHand(false); stop(); }
  instrument = next; OPEN.splice(0, 4, ...next.open); node = next.node ?? null; tel = null; pointerKey = 0; for (const k in down) delete down[k];
  press($('#instruments'), instrumentTabs[Object.values(INSTRUMENTS).indexOf(next)]); stage.setAttribute('aria-label', `${next.name}. Drag to turn the camera.`);
  $('#spec').parentNode.querySelector('output').textContent = next.range;
  buildKeys(); listPieces(next.pieces);
  if (!next.stage) { next.stage = makeStage(id === 'cello'); if (has3D) next.stage.init(stage); }
  Stage = next.stage; Stage.vibration($('#vib').getAttribute('aria-pressed') === 'true'); camera(document.body.classList.contains('concert') ? 'auto' : 'wide');
  if (ctx) startAudio().then(() => { if (!quiet && instrument === next) send({ params }); });
}
