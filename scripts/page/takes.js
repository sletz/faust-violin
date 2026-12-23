// ── Two quartets with measured gestures: the Air and Contrapunctus I ──
// Each voice has a take, made by scripts/urmp from recordings of the URMP data set (University of Rochester, CC0). The notes are those of
// the score; the take gives the time of each and the gestures: control curves, not audio, solved so that the model follows the loudness
// of the players. times: one word per note, "onset,centre,start[,length]": the onset after the previous one and the length, given before
// a rest, in tenths of a millisecond, then the correction of the finger over the note and at its start, in quarters of a cent.
// data, one byte each: the bow speed every 4 frames of 10 ms, the bow force every 8, then for each note the drift of the finger every 12
// and, from the tenth frame, the vibrato every 3. Between two values the curves are cubic. attack, on the low voices: how much less force the
// first 200 ms of a stroke get, where a heavy string took up to 250 ms to catch the bow; soft: how much slower the bow is there, so that the
// note does not start with a jolt.
const TAKE_RANGE = { speed: [-1.9, .9], force: [-1.2, 1.2], drift: [-10, 10], vibrato: [-45, 45] };
function replay(piece) {
  const { frames: n, times, data, attack = 0, soft = 0 } = TAKES[piece.replay] ?? piece.replay, raw = Uint8Array.from(atob(data), c => c.charCodeAt(0)); let at = 0, t = 0, beat = 0;
  const curve = (name, count, step) => { // reads count values, gives the curve at any frame
    const [low, high] = TAKE_RANGE[name], a = at, v = i => low + raw[a + clamp(i, 0, count - 1)] / 255 * (high - low); at += count;
    return u => { const x = u / step, i = Math.floor(x), f = x - i, p = v(i - 1), q = v(i), r = v(i + 1), s = v(i + 2); return q + f * (r - p + f * (2 * p - 5 * q + 4 * r - s + f * (3 * (q - r) + s - p))) / 2; };
  };
  const speed = curve('speed', Math.ceil(n / 4) + 1, 4), force = curve('force', Math.ceil(n / 8) + 1, 8), track = new Float32Array((n + 8) * TRACK), ev = [0, EV.VIB, 1, 1, 0, -1, 0, 0, EV.DYN, 1, 0, 0, -1, 0], notes = [];
  for (const tok of piece.score.split(/\s+/)) { const m = /^([a-g][#b]?\d)(?::[\d.]+)?(\S*)$/.exec(tok); if (m) notes.push({ midi: midiOf(m[1]), slur: +m[2].includes('~') }); }
  const played = times.split(' ').map(w => w.split(',').map(Number)); if (played.length !== notes.length) throw new Error(`${piece.replay}: ${played.length} notes in the take, ${notes.length} in the score`);
  notes.forEach((q, i) => { const [gap, centre, start, length] = played[i]; q.on = (t += gap) / 1e4; q.centre = centre / 4; q.start = start / 4; q.rest = length !== undefined; q.end = (t + (length ?? played[i + 1][0])) / 1e4; });
  for (const q of notes) {
    const a = Math.round(q.on * 100), len = Math.min(n, Math.round(q.end * 100)) - a, long = q.end - q.on, drift = curve('drift', Math.floor((len - 1) / 12) + 2, 12), vibrato = len > 9 ? curve('vibrato', Math.floor((len - 10) / 3) + 2, 3) : () => 0;
    const w = Math.min(9, len / 4), sway = Float64Array.from({ length: len }, (_, u) => u < 10 ? 0 : vibrato(u - 9));
    for (let u = 0; u < len; u++) {
      let s = 0, c = 0; for (let j = Math.max(0, Math.ceil(u - 3 * w)); j < len && j <= u + 3 * w; j++) { const g = Math.exp(-.5 * ((j - u) / w) ** 2); s += g * Math.abs(sway[j]); c += g; }
      track.set([(2 + drift(u) + q.centre + q.start * Math.exp(-(a + u - q.on * 100) / 9)) / 100, sway[u], 1.57 * s / c], (a + u) * TRACK);
    }
    // A long note of an open string is played with a finger on the string below, as players do
    const open = OPEN.indexOf(q.midi), string = open > 0 && long > .28 ? open - 1 : -1;
    ev.push(Math.max(0, q.on - .012), EV.NOTE, q.midi, q.slur, q.slur || soft ? .03 : attack ? .02 : long > .45 ? .03 : .018, string, 0); if (q.rest) ev.push(q.end - .03, EV.LIFT, .1, 0, 0, -1, 0);
  }
  for (let k = 0; k < n + 8; k++) { const j = Math.min(n - 1, k), d = force(j); track.set([Math.exp(speed(j)), Math.exp(-.2 * d), .1 * d], k * TRACK + 3); }
  if (attack) for (const q of notes) if (!q.slur) for (let a = Math.round(q.on * 100) - 1, u = 0; u < 20 && a + u < n; u++) {
    const w = Math.min(1, 2 - u / 10), k = (a + u) * TRACK; track[k + 3] *= 1 - soft * w; track[k + 5] -= attack * w;
  }
  ev.push(n / 100 - .1, EV.END, 0, 0, 0, -1, 0);
  return { events: Float64Array.from(ev), seconds: n / 100, track };
}
