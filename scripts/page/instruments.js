// ── Instruments (scripts/page/instruments.js): the Violin, Viola, Cello and Bass tabs. Each has its model, its open strings, its keyboard,
// its pieces and its 3D view; the knobs are the player's and stay. The instrument that is left rings out on its own.
const instrumentTabs = Object.values(INSTRUMENTS).map(i => { const b = make('button', $('#instruments'), i.name); b.setAttribute('aria-pressed', i === instrument); b.onclick = () => setInstrument(i.id); return b; });
function setInstrument(id, quiet) { // quiet: the plugin has already changed, nothing to send
  const next = INSTRUMENTS[id]; if (next === instrument || recorder) return;
  const on = current?.piece.ensemble && FAMILY_PIECES[id].some(p => p.id === current.piece.id) && current; // the quartet goes on, seen from another of its players
  if (quiet || on) { held.length = 0; if (!on) current = null; } if (!quiet) { setHand(false); if (!on) stop(); }
  instrument = next; OPEN.splice(0, 4, ...next.open); node = next.node ?? null; tel = null; pointerKey = 0; for (const k in down) delete down[k];
  press($('#instruments'), instrumentTabs[Object.values(INSTRUMENTS).indexOf(next)]); stage.setAttribute('aria-label', `${next.name}. Drag to turn the camera.`);
  $('#spec').parentNode.querySelector('output').textContent = next.range;
  const four = on ? on.piece : selected?.ensemble && selected;
  buildKeys(); listPieces(FAMILY_PIECES[id], four ? FAMILY_PIECES[id].find(p => p.id === four.id) : undefined);
  Stage = viewOf(next); Stage.vibration($('#vib').getAttribute('aria-pressed') === 'true'); camera(document.body.classList.contains('concert') ? 'auto' : 'wide');
  if (ctx) startAudio().then(() => { if (!quiet && instrument === next) send({ params }); });
}

// ── The quartets: four players, each with its voice of a piece. The page shows the one whose tab is open; the second violin has none. ──
const second = { ...INSTRUMENTS.violin, node: null, ready: null, view: null }, everyone = [...Object.values(INSTRUMENTS), second]; // in the order of the engines of the plugin
let players = m => current?.piece.ensemble && (m.params || m.stop) ? everyone.map(i => i.node) : [node]; // who receives a message
// From a quartet to another piece: the new one replaces the voices of its players, the others stop. Not stop(): the page would take
// the silence between the two for the end of the new one.
let hush = stay => { for (const i of everyone) if (!stay.includes(i)) i.node?.port.postMessage({ stop: true }); };
const quartetOf = piece => { const { parts } = QUARTETS.find(q => q.id === piece.id); return everyone.filter(i => parts[i === second ? 'second' : i.id]); };
function voices() { // perform() reads the open strings of its instrument
  const mine = [...OPEN];
  try { return quartetOf(selected).map(i => { OPEN.splice(0, 4, ...i.open); return { of: i, ...perform(FAMILY_PIECES[i.id].find(p => p.id === selected.id + (i === second ? '-2' : ''))) }; }); } finally { OPEN.splice(0, 4, ...mine); }
}
// The places of the players, from left to right in the order of the parts of the piece: 1 to 4, null for who does not play. They stay
// after the end of the piece, while the strings ring, until something else is played: sit(null)
const placesOf = piece => { const { parts } = QUARTETS.find(q => q.id === piece.id), names = Object.keys(parts); return everyone.map(i => names.indexOf(i === second ? 'second' : i.id) + 1 || null); };
let seated = null;
function sit(piece) { if (seated !== (piece?.id ?? null)) { seated = piece?.id ?? null; mix?.port.postMessage({ seats: piece ? placesOf(piece) : everyone.map(() => 0) }); if (!piece) leaveRoom(); } sendBalance(); }
// The volume of each player in a quartet, in %. Who plays alone after it is heard as it is; the others keep theirs, for their strings still ring.
const volumes = everyone.map(() => 100), balance = () => everyone.map((i, p) => seated === null && i === instrument ? 100 : volumes[p]); let balanced = '';
function sendBalance() { const now = balance(); if (mix && balanced !== String(now)) { balanced = String(now); mix.port.postMessage({ volumes: now }); } }
let setVolume = (p, v) => { volumes[p] = clamp(v, 0, 150); sendBalance(); };
// One room at a time: who plays alone has the hall of the original (Reverb), a quartet the room around it (Space). Its halls are turned down and
// not off: at 0 the DSP stops them as they are, and the end of an old piece would come out at the start of the next one.
const HALL = 8, inRoom = () => params.map((v, i) => i === HALL ? Math.min(v, .02) : v);
let played = () => seated === null ? params : inRoom(), leaveRoom = () => node?.port.postMessage({ params: played() });
let start = parts => { for (const { of, events, track } of parts) of.node.port.postMessage({ params: played(), events, track }); };
async function quartet() {
  const piece = selected; await Promise.all(quartetOf(piece).map(i => startAudio(i))); if (selected !== piece) return;
  const parts = voices(); current = { piece, seconds: parts[0].seconds }; startedAt = performance.now(); showTitle(piece); sit(piece); hush(parts.map(p => p.of)); start(parts);
}
async function exportQuartet() {
  const b = $('#wav'); b.disabled = true; b.textContent = 'Rendering';
  try {
    const sr = ctx?.sampleRate || 48000, id = selected.id, parts = voices(), off = new OfflineAudioContext(2, Math.ceil(parts[0].seconds * sr), sr), sum = await createStage(off, placesOf(selected).map(s => s ?? 0), volumes);
    sum.connect(off.destination); for (const part of parts) (await createNode(off, { ...part, knobs: inRoom() })).connect(sum, 0, everyone.indexOf(part.of));
    save(encodeWav(await off.startRendering()), `cremona-quartet-${id}.wav`);
  } finally { b.disabled = false; b.textContent = 'Export WAV'; }
}
