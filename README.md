# Cremona — a Faust port of georgi/violin

[Cremona](https://github.com/georgi/violin) is a physically modelled solo
violin written as one HTML page: no samples, no libraries, no build step. Its
model, a few hundred lines of JavaScript run in an AudioWorklet, is:

- **four strings** (G3 D4 A4 E5), each a pair of digital waveguides of
  travelling velocity waves (nut side and bridge side of the bow), with a
  third-order Lagrange fractional delay, a one-pole loss and an all-pass pair
  for stiffness at the finger, and torsional waves;
- **stick-slip bow friction** (static 0.8, dynamic 0.3, Stribeck speed
  0.1 m/s, Friedlander's construction with its hysteresis), the bow force
  chosen between Schelleng's minimum and maximum by the pressure knob;
- the strings run **four times per sample** at 44.1/48 kHz
  (`round(180000 / fs)`), all coupled at the bridge, then a fourth-order
  decimation filter;
- a **player**: bow strokes and bow changes at the ends of the bow, attack
  and release times, a delayed and uneven vibrato, slow random walks of bow
  speed, force, contact point and intonation, legato glides, finger knocks
  and slides, tremolo strokes, pizzicato;
- a **modal body**: 208 resonators (A0, CBR, B1−, B1+ and a dense field of
  plate modes), heard by two microphones with different gains per mode, whose
  four low modes move the bridge back; a high-pass below the air mode;
- an optional **hall**: early reflections and an eight-line feedback delay
  network with a Householder matrix.

The page adds a WebGL view, a keyboard and MIDI input, hand bowing with the
mouse, pieces played from scores with gestures measured from a real violinist
(URMP data set), WAV and video export.

This repository ports the **model** to Faust, with the controls of the page's
live instrument:

- `dsp/cremona.dsp` — the instrument: the ten knobs of the page under the
  same names, ranges, defaults and units, and the note controls of its
  keyboard (`key`, `gate`, `velocity`, `Articulation`, `bow change`);
- `dsp/cremona_tables.lib` — the 208 body modes and the evenness tables,
  generated from `reference/index.html` by the original's own code
  (`make tables`);
- `presets/presets.json` — the four playing styles of the page (Warm,
  Bright, Soft, Aggressive), generated the same way (`make presets`);
- `reference/` — georgi/violin at the commit of `reference/UPSTREAM_COMMIT`;
- `tests/` — the parity test: the original model run in Node against the
  port.

**License.** georgi/violin has no license file: its code is all rights
reserved by default. The port is a translation of it, so this repository
gives it no license either; ask the author before distributing either.

## Requirements

`faust-rs` (the strings use `ondemand`, which the C++ `faust` compiler does
not have) and its `faustprobe` (December 2026 or later), Node.js 18 or later
(the reference model), Python 3 with numpy (the parity test), and for
`make check-robust` [faustcheck](https://github.com/grame-cncm/faustcheck)
0.4 or later: `python3 -m pip install faustcheck`.

```sh
make help          # the list of targets
make check         # compile with faust-rs, the knobs against the page, tables and presets up to date
make parity        # the port vs the original model, 62 cases (about 15 s)
make check-robust  # the port as a Faust program: extremes, jumps, reinit, long, sr, precision (about 2 min)
make cpp           # generated/cremona.cpp (faust-rs)
```

## Controls

| Control | Range | Default | Original |
|---|---|---|---|
| Bow pressure | 0–100 % | 50 | `CONTROLS`, `PARAMS[0]` (× 0.01) |
| Bow velocity | 0–100 % | 55 | `PARAMS[1]` |
| Bow position | 2–25 % | 11 | `PARAMS[2]`, the contact point β |
| Vibrato rate | 0–10 Hz | 5.6 | `PARAMS[3]` |
| Vibrato depth | 0–100 ct | 20 | `PARAMS[4]` |
| Resonance | 0–100 % | 85 | `PARAMS[5]`, body resonance |
| Bow noise | 0–100 % | 25 | `PARAMS[6]` |
| Damping | 0–100 % | 30 | `PARAMS[7]`, string damping |
| Reverb | 0–30 % | 0 | `PARAMS[8]` |
| Volume | 0–100 % | 75 | `PARAMS[9]` |
| key | MIDI 55–100 | 69 | the keyboard's note (G3 to E7) |
| gate | button | | a key held |
| velocity | 0.1–1.5 | 1 | the dynamic of a note-on: 1 for the computer keys, 0.35 + v/127 × 1.1 for a MIDI velocity |
| Articulation | Bowed, Tremolo, Pizzicato | Bowed | the articulation buttons |
| bow change | button | | the space bar: a new bow stroke on the held note |

The note controls produce the events the page's keyboard handlers send to
the model (`noteOn`, `noteOff`, the space bar): a gate on is
`DYN(velocity, 20 ms)`, `TREM`, `NOTE(key, new bow)`; a key change while the
gate is held is a slur, `NOTE(key, slur, 25 + 4·|interval| ms glide)`; a gate
off is `LIFT(70 ms)`; with Pizzicato a gate on or a key change is
`PLUCK(key, velocity)`. A velocity change during a held note is the page's
MIDI expression controller, `DYN(velocity, 30 ms)`.

## Port

Each block of `dsp/cremona.dsp` names the method of `reference/index.html`
it follows. The structure:

- **Rates.** `Violin.render` runs `control()` every 16 samples, then the
  strings `os = round(180000 / fs)` times, then the body. The port computes
  the same state machine once per sample in one recursion (events, then
  `control()` on ticks, selected by `ba.time % 16`), and runs the strings in
  an `ondemand` of faust-rs with the count clock `os`: its body runs `os`
  times per sample, sees the outer sample rate and reads the same inputs on
  every run. The clock is 0 while the original is *idle* (no bow, level under
  2e-6, no pluck), so the strings stop as they do in `Violin.render`; the body
  and the hall are in `ondemand`s too, frozen while idle and, for the hall,
  while the reverb knob is at 0, as in the original.
- **Strings.** The delay lines are the values written by the recursion, read
  one step late (`W @ (j - 1)` for a value written `j` steps ago); the
  Lagrange and linear taps are written out with the products of `tap()` and
  `tapLin()` in their order. The increments that `tune()` and `bow()` set at a
  control tick are added on every run, as `incoming()` and `advance()` do.
- **Randomness.** The xorshift generators of the strings run on 32-bit
  integers. String 0's generator is also the player's (`Violin.rnd` is bound
  to it): its state goes from `control()` (six draws) into the strings (one
  draw per step while bowing) and back to the knock noise, in the original's
  order.
- **Tables.** The body modes come from the original's random draws
  (`Body` constructor), the evenness of each semitone from `Body.evenness`,
  both computed by `scripts/gen_tables.mjs` with the original's code.

## Validation

**Fidelity** (`make parity`, `tests/parity.py`). `tests/render_ref.mjs`
loads the model from `reference/index.html` unchanged (the text of its
`<script id="dsp">` element, the code the page runs) and renders a case with
the events the page's handlers would fire; faustprobe renders
`dsp/cremona.dsp` in double with the same knobs and the same note controls at
the same frames. A case passes when the largest sample difference, on both
channels, stays 60 dB under the reference peak, and the idle frames (exact
zeros) are the same. **62 / 62 cases pass; the worst difference is
−225.5 dB, the median −249.1 dB** of the peak: the port computes the same
samples as the original, to the last bits of double precision. Cases: open
strings and stopped notes across the keyboard, legato on one string and
across strings, a release to silence and a new note, staccato, bow changes,
a six-second note (the bow reaches its end), tremolo, pizzicato (single,
runs, then bowed), velocities, an expression change, the four playing
styles, every knob at each bound, knobs moved during a note, the reverb
switched on and off, and legato and pizzicato at 44.1, 96 and 192 kHz.

The parity test found two bugs of the first version: Faust turns `fs / 48000`
into `fs × (1/48000)`, 0.99999…, so the hall's first line was 1558 samples
instead of 1559 (the division is kept with `opaque()`); and a pluck counts
for the idle test in the sample it is fired.

**Robustness** (`make check-robust`, faustcheck 0.4, `faustcheck.json`):
`extremes` (56 renders), `jumps` (28), `reinit` (3), `long` (2 min at
192 kHz), `sr` (44.1, 96, 192 kHz) and `precision` (single against double,
44.1 to 192 kHz) all pass, with no accepted deviation. `precision` found one
problem, fixed: the body's resonators in the original's direct form
(`y = b·d + a1·y1 + a2·y2`, `a1` close to 2) move their poles when the
coefficients are rounded to float, and the low modes feed the bridge back,
so a single-precision build differed from the double one by 1.9e-3 in RMS
level at 192 kHz. They are now written with the small coefficients
`a1 − 2` and `a2 + 1` (the same filter; in double the samples move by about
1e-16): the gap is 2.6e-4 or less at every rate. The waveform of a float
build still departs from the double one after a few milliseconds (a slip of
the bow happens one step earlier or later), the level does not.

`faustprobe --check all` (block sizes 1, 7 and 512, reset, a second
compilation) gives identical samples. Cost with faustprobe: 12× real time at
48 kHz, 4.8× at 192 kHz (Apple M5, one core).

## Known differences with the original

| | Original | Port |
|---|---|---|
| Pieces, scores, the recorded player | `load()` plays a score, `track` gives the gestures of the URMP violinist; the *Human player* toggle fades them | not ported: the instrument is played live (without a score the human amount has no effect in the original either) |
| Hand bowing | the mouse moves the bow (`EV.HAND`, `EV.FINGER`) | not ported |
| Returning to a held key | the page keeps a stack of held keys: releasing the top key slurs back to the one below with a 35 ms glide | the stack is the host's; a key change while the gate is held is a slur with the note-on glide (25 ms + 4 ms per semitone) and its `DYN(velocity)` |
| Recovery | `recover()` rebuilds the resonators when the output is not finite or above 50 | not ported; no setting found by faustcheck (extremes, jumps) makes the output non-finite |
| Evenness at other rates | `Body.evenness(fs)` at the actual rate | tables at 32, 44.1, 48, 88.2, 96, 176.4 and 192 kHz; another rate uses the nearest |
| Body resonators | direct form | the same filter with small coefficients, for single precision (above) |
| Output | the worklet writes float32 | the port outputs what the model computes (double in the tests, float in a float build) |
| Display | telemetry, stroboscope, 3D view, analysers | not ported |
| Compiler | | faust-rs only (`ondemand`) |
