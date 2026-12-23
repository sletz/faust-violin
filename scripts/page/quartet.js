// ── The hall. The concert view, which hides the knobs, has a slider for the reverb of who plays alone, or for the room around a quartet
// (space, dsp/stage.dsp): one or the other, and the knob Reverb fades meanwhile. ──
let setSpace = v => { space = v; mix?.port.postMessage({ space }); };
const hall = (() => {
  const knob = knobs[HALL], title = knob.title, input = { reverb: $('#reverb input'), space: $('#space input') }, seen = {};
  input.reverb.oninput = () => setParam(HALL, +input.reverb.value); input.space.oninput = () => setSpace(+input.space.value);
  for (const i of Object.values(input)) i.onchange = () => i.blur(); // the letters are the keys of the piano
  const show = (name, v) => { if (seen[name] === v) return; seen[name] = v; input[name].value = v; $(`#${name} output`).textContent = `${Math.round(v)}%`; };
  return { show() {
    const four = !!selected?.ensemble; show('reverb', params[HALL]); show('space', space); if (seen.four === four) return; seen.four = four;
    $('#space').hidden = !four; $('#reverb').hidden = four; knob.classList.toggle('off', four); knob.title = four ? 'For who plays alone. The room of a quartet is Space, in the concert view' : title;
  } };
})();

// ── The concert view of a quartet: its four players in one picture, from left to right in the places they have in the sound (dsp/stage.dsp).
// Each is the 3D view of its instrument, moved by its own engine; the room has the camera, the floor and the light. ──
const concert = (() => {
  const GAP = 4.15, FLOOR = -.77; // between two players, and the height of the floor, in the units of the 3D view
  // The violins would be half as long as the cello, and the bass one and a half times: half of that difference is shown
  const sizeOf = i => Math.sqrt(i.stage.size / INSTRUMENTS.cello.stage.size);
  const shot = (yaw, pitch, dist, x = -.35) => ({ yaw: Math.PI / 2 + yaw, pitch, dist, target: [x, 0, .4], ap: 10, focus: [-.5, .3, 0] });
  const shots = { wide: shot(0, 1.42, 21.6), bridge: shot(-.13, 1.2, 20.8), fingers: shot(.13, 1.12, 20.4), player: shot(0, .95, 20) }; // the four are in each
  const box = make('div', document.body); box.id = 'players';
  // under each player, its name and its volume; a double click gives 100 % back
  const labels = [0, 1, 2, 3].map(i => {
    const tag = make('label', box), name = make('span', tag), input = make('input', tag), output = make('output', tag), player = () => everyone.indexOf(seats[i].of);
    Object.assign(input, { type: 'range', min: 0, max: 150, step: 1, title: 'Volume of this player. Double-click: 100%' });
    input.oninput = () => setVolume(player(), +input.value); input.onchange = () => input.blur(); input.ondblclick = () => setVolume(player(), 100);
    let seen; return { tag, show(text) { const v = Math.round(volumes[player()]), now = text + v; if (seen === now) return; seen = now; name.textContent = text; input.value = v; input.setAttribute('aria-label', `${text}, volume`); output.textContent = `${v}%`; } };
  });
  let room = null, piece = null, seats = [];
  const wanted = () => { const p = current ? current.piece : selected; return has3D && document.body.classList.contains('concert') && p?.ensemble ? p : null; };
  function sit4(p) {
    const places = placesOf(p), order = everyone.map((of, i) => ({ of, seat: places[i] })).filter(s => s.seat).sort((a, b) => a.seat - b.seat);
    return order.map(({ of, seat }) => {
      const size = sizeOf(of), z = -(seat - 2.5) * GAP; // the camera is over the floor, the scrolls at the top: z goes to the left
      return { of, view: viewOf(of).player, at: [-.6 * (1 - size), FLOOR - (of.stage.back - .167) * size, z, size], name: of === second ? 'Second violin' : !QUARTETS.find(q => q.id === p.id).parts.bass && of.id === 'violin' ? 'First violin' : of.name };
    });
  }
  return {
    // Which view is on the screen: that of the tab, or the room
    follow() {
      const p = wanted(); if (p && p.id !== piece?.id) seats = sit4(p); piece = p;
      if (p && !room) { room = makeStage({ ...INSTRUMENTS.cello.stage, open: INSTRUMENTS.cello.open, back: FLOOR + .167, room: { floor: .5, light: [5.6, 11], aspect: 1.72, shots } }); room.init(stage); }
      const want = p ? room : viewOf(instrument), on = $('#vib').getAttribute('aria-pressed') === 'true'; if (p) for (const s of seats) s.of.view.vibration(on);
      if (Stage === want) return;
      Stage = want; Stage.vibration(on); camera(document.body.classList.contains('concert') ? 'auto' : 'wide'); layout();
    },
    players: now => piece ? seats.map(s => ({ view: s.view, at: s.at, t: s.of.tel && now - s.of.telAt < 400 ? s.of.tel : null })) : undefined,
    places: () => piece ? seats.map(s => { const [x, y] = room.at([2.05, FLOOR, s.at[2] - (s.of.stage.endpin ? .5 : 0)]); return { name: s.name, x: (1 + x) / 2, y: (1 - y) / 2 }; }) : [],
    names() { const on = !!piece && !film; box.classList.toggle('on', on); if (on) this.places().forEach((n, i) => { labels[i].show(n.name); labels[i].tag.style.left = 100 * n.x + '%'; labels[i].tag.style.top = 100 * n.y + '%'; }); },
  };
})();
