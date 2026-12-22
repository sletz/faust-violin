// ── Gestures (scripts/page/gestures.js): a tab beside the live physics. What the player makes of the knobs:
// the curves of the last seconds and, while the tab is open, the knobs and the bow pad that move with them.
// The settings do not change: a mark on each knob keeps them, and a dragged knob still sets them.
// The values come from the model (TEL.player in web/cremona-engine.js), not from the score.
const gestures = (() => {
  const SPAN = 480, PLAYER = 34, KNOBS = 5, SHAKE = 3; // 8 s of telemetry; under 3 cents there is no vibrato to time
  const TOP = [100, 100, 25, 10, 50], history = Array.from({ length: KNOBS }, () => new Float32Array(SPAN).fill(NaN)); let head = 0, on = false;
  const aside = $('#physics'), tabs = make('div', aside, '<div class="seg" role="group" aria-label="Panel"></div><output>last 8 s</output>'); tabs.id = 'tabs'; $('#note').after(tabs);
  const lanes = history.map((_, i) => { const f = make('figure', aside, `<canvas></canvas><figcaption>${CONTROLS[i][0]}<output></output></figcaption>`, 'lane'); return { canvas: f.querySelector('canvas'), out: f.querySelector('output') }; });
  knobs.slice(0, KNOBS).forEach(e => make('u', e.querySelector('i')));
  const buttons = ['Physics', 'Gestures'].map((name, k) => { const b = make('button', tabs.firstChild, name); b.setAttribute('aria-pressed', !k); b.onclick = () => show(k === 1); return b; });
  buttons[1].title = 'What the player makes of the knobs: their curves, and the knobs move';
  const text = (i, v) => v.toFixed(CONTROLS[i][2] <= 25 ? 1 : 0) + CONTROLS[i][3];
  function show(open) {
    on = open; aside.classList.toggle('gestures', on); press(tabs, buttons[+on]);
    for (let i = 0; i < KNOBS; i++) { knobs[i].classList.remove('moving'); shown[i] = params[i]; setParam(i, params[i], true); }
  }

  // The rate of the vibrato, from its rising zero crossings: the recorded player has no rate of his own
  let mean = 0, before = 0, armed = false, since = NaN, periods = [], quiet = 0; // since the last crossing, in frames of 1/60 s
  function rate(cents, depth) {
    const median = () => periods.length ? 60 / [...periods].sort((a, b) => a - b)[periods.length >> 1] : NaN; // of the last three periods
    if (depth < SHAKE) { mean = cents; before = 0; armed = false; since = NaN; if (++quiet > 24) periods = []; return median(); } // a vibrato that swells and fades keeps its rate for 0.4 s
    quiet = 0;
    mean += (cents - mean) * .06; const x = cents - mean; since++;
    if (x < -.25 * depth) armed = true;
    if (armed && before < 0 && x >= 0) { const late = x / (x - before), n = since - late; if (n > 4 && n < 60) periods = [...periods, n].slice(-3); since = late; armed = false; }
    before = x; if (since > 60) periods = []; return median();
  }
  // 60 times per second of audio
  const played = new Float32Array(KNOBS).fill(NaN);
  function follow(t) {
    const [pressure, speed, depth, vibrato] = t.subarray(PLAYER, PLAYER + 4), hz = rate(vibrato, depth), bowed = t[TEL.gate];
    played.set(bowed ? [pressure * 100, 100 * Math.pow(speed / .85, 1 / 1.4), t[TEL.beta] * 100, hz, Math.max(0, depth)] : [NaN, NaN, NaN, NaN, NaN]);
    for (let i = 0; i < KNOBS; i++) history[i][head] = played[i]; head = (head + 1) % SPAN;
  }

  const shown = params.slice(0, KNOBS), trace = [];
  function draw(t, dt) {
    if (!on) return;
    lanes.forEach(({ canvas: c, out }, i) => {
      const r = devicePixelRatio, w = c.clientWidth, h = c.clientHeight; if (!w || !h) return; if (c.width !== (w * r | 0) || c.height !== (h * r | 0)) { c.width = w * r; c.height = h * r; }
      const g = c.getContext('2d'), top = i === 4 && params[4] > 25 ? 100 : TOP[i], X = k => w * k / (SPAN - 1), Y = v => h - 2 - clamp(v / top, 0, 1) * (h - 4); g.setTransform(r, 0, 0, r, 0, 0); g.clearRect(0, 0, w, h);
      g.strokeStyle = FAINT; g.lineWidth = 1; g.beginPath(); g.moveTo(0, h - .5); g.lineTo(w, h - .5); g.stroke();
      g.strokeStyle = 'rgba(231,163,92,.6)'; g.setLineDash([4, 4]); g.beginPath(); g.moveTo(0, Y(params[i])); g.lineTo(w, Y(params[i])); g.stroke(); g.setLineDash([]);
      g.strokeStyle = COOL; g.lineWidth = 1.6; g.lineJoin = 'round'; g.beginPath(); let pen = false;
      for (let k = 0; k < SPAN; k++) { const v = history[i][(head + k) % SPAN]; if (v !== v) { pen = false; continue; } pen ? g.lineTo(X(k), Y(v)) : g.moveTo(X(k), Y(v)); pen = true; } g.stroke();
      out.textContent = t && played[i] === played[i] ? text(i, played[i]) : '–';
    });
    // The knobs: they keep their last value in the rests of a piece, and go back to the setting when nothing plays
    const playing = t && (t[TEL.gate] || t[TEL.time] >= 0);
    for (let i = 0; i < KNOBS; i++) {
      const e = knobs[i], [, lo, hi] = CONTROLS[i], live = playing && played[i] === played[i], goal = live ? played[i] : playing && i < 3 ? shown[i] : params[i];
      shown[i] += (goal - shown[i]) * (1 - Math.exp(-dt * (live ? 40 : 6))); const moving = Boolean(playing) || Math.abs(shown[i] - params[i]) > .003 * (hi - lo); if (!moving) shown[i] = params[i];
      e.classList.toggle('moving', moving); e.style.setProperty('--set', (params[i] - lo) / (hi - lo)); e.style.setProperty('--v', clamp((shown[i] - lo) / (hi - lo), 0, 1));
      e.querySelector('output').textContent = text(i, moving && !e.matches(':hover, :active') ? shown[i] : params[i]); // the setting under the pointer
    }
    // The bow pad: the circle is the setting, the light the bow as it plays
    if (playing && t[TEL.gate]) trace.push([shown[1], shown[0]]); else trace.shift(); if (trace.length > 45) trace.shift(); if (!trace.length) return;
    const w = padG.canvas.clientWidth, h = padG.canvas.clientHeight, P = ([v, p]) => [w * (.04 + .92 * clamp(v, 0, 100) / 100), h * (.96 - .92 * clamp(p, 0, 100) / 100)];
    padG.lineWidth = 1.6; for (let k = 1; k < trace.length; k++) { padG.strokeStyle = `rgba(165,216,234,${.7 * k / trace.length})`; padG.beginPath(); padG.moveTo(...P(trace[k - 1])); padG.lineTo(...P(trace[k])); padG.stroke(); }
    padG.fillStyle = COOL; padG.beginPath(); padG.arc(...P(trace.at(-1)), 4, 0, TAU); padG.fill(); padG.lineWidth = 1;
  }
  return { follow, draw, show };
})();
