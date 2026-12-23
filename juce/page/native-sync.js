// The page and the plugin, after the page's own scripts: what the page did
// itself in a browser and the plugin does here (the audio starts alone, the WAV
// is rendered and saved natively, MIDI comes from the host), and the controls
// moved by the host, its automation or a restored session.
createNode = async (_, { of } = {}) => new NativeNode(of);
createStage = async () => ({ connect: x => x, port: { postMessage() {} } });   // the plugin has its own dsp/stage.dsp

// The quartet: one message with the four voices, which the plugin starts in the same block; its knobs and Stop reach every engine
players = () => [node];
played = () => params; leaveRoom = () => {};   // the parameter Reverb keeps its value: the plugin turns the halls of a quartet down itself
hush = () => {};   // the plugin stops them when it takes the new piece
const plain = ({ of, events, track }) => ({ player: everyone.indexOf(of), seat: placesOf(selected)[everyone.indexOf(of)], volume: volumes[everyone.indexOf(of)], events: Array.from(events), track: track ? Array.from(track) : [] });
start = parts => { Native.sentAt = performance.now(); Native.emit('cremona', { params, together: parts.map(plain) }); };

$('#wav').onclick = async () => {
  const b = $('#wav'), p = selected; b.disabled = true; b.textContent = 'Rendering';
  if (p.ensemble) { const parts = voices(); return Native.emit('exportWav', { name: `cremona-quartet-${p.id}.wav`, seconds: parts[0].seconds, params: inRoom(), space, together: parts.map(plain) }); }
  const { events, seconds: s, track } = perform(p);
  Native.emit('exportWav', { name: `cremona-${instrument.id}-${p.id}.wav`, instrument: Object.values(INSTRUMENTS).indexOf(instrument), seconds: s, params, events: Array.from(events), track: track ? Array.from(track) : [] });
};
Native.on('wavDone', () => { $('#wav').disabled = false; $('#wav').textContent = 'Export WAV'; });
$('#rec').style.display = 'none';   // MediaRecorder needs an audio stream of the browser: there is none here
$('#midi').title = 'MIDI input'; $('#midi').onclick = () => Native.emit('midi', {});
Native.on('midiSource', name => { $('#midi').textContent = name; });

// The room around a quartet and the volume of each of its players are parameters too
{ const page = setSpace; setSpace = v => { page(v); Native.sentAt = performance.now(); Native.emit('space', v); }; }
{ const page = setVolume; setVolume = (p, v) => { page(p, v); Native.sentAt = performance.now(); Native.emit('volume', [p, volumes[p]]); }; }

// The articulation and the hand bowing change what a MIDI note does
const ARTIC = ['Bowed', 'Tremolo', 'Pizzicato'], articButtons = [...$('#artic').querySelectorAll('button')];
articButtons.forEach((b, i) => b.addEventListener('click', () => { Native.sentAt = performance.now(); Native.emit('artic', i); }));
{ const page = setHand; setHand = on => { page(on); Native.emit('hand', handMode); }; $('#hand').onclick = () => setHand(!handMode); }

// The tabs: the plugin has one engine per instrument, and a parameter to choose it
{ const page = setInstrument; setInstrument = (id, quiet) => { const before = instrument; page(id, quiet); if (!quiet && instrument !== before) { Native.sentAt = performance.now(); Native.emit('instrument', Object.values(INSTRUMENTS).indexOf(instrument)); } }; }

let shown = [], midiKeys = [];
Native.state = f => {
  // the knobs, Human player and Articulation as the plugin has them: taken when they change there,
  // not while the page is sending its own
  if (performance.now() - Native.sentAt > 400) {
    for (let i = 0; i < 10; i++) if (f[3 + i] !== shown[i]) { shown[i] = f[3 + i]; if (Math.abs(shown[i] - params[i]) > 1e-4 * CONTROLS[i][2]) { setParam(i, shown[i], true); if (i < 8) press($('#presets'), null); } }
    if (f[13] !== shown[10]) { shown[10] = f[13]; if (params[10] !== f[13]) { params[10] = f[13]; const on = f[13] > 0; $('#human').setAttribute('aria-pressed', on); $('#human').textContent = on ? 'Human player: on' : 'Human player: off'; } }
    if (f[32] !== shown[12]) { shown[12] = f[32]; setInstrument(Object.keys(INSTRUMENTS)[f[32]], true); }
    if (f[33] !== shown[13]) space = shown[13] = f[33];
    for (let p = 0; p < volumes.length; p++) if (f[34 + p] !== shown[14 + p]) volumes[p] = shown[14 + p] = f[34 + p];
    if (f[14] !== shown[11]) { shown[11] = f[14]; artic = ARTIC[f[14]]; press($('#artic'), articButtons[f[14]]); }
  }
  const keys = Array.from(f.subarray(16, 16 + f[15]));
  for (const m of midiKeys) if (!keys.includes(m) && !held.includes(m)) keyEl[m]?.classList.remove('down');
  for (const m of keys) keyEl[m]?.classList.add('down');
  midiKeys = keys;
};
addEventListener('contextmenu', e => e.preventDefault());
startAudio().then(() => { Native.emit('ready', {}); Native.poll(); });
