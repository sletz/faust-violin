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
live instrument, and makes a **web page** of it: the original page, with the
Faust port in its AudioWorklet in place of the JavaScript model. The page and
the plugin have a tab for each of the instruments made from the same model: the
violin, a **viola**, a **cello** and a **double bass**.

- `dsp/bowed.dsp` — the model: the ten knobs of the page under the same names,
  ranges, defaults and units, and the note controls of its keyboard (`key`,
  `gate`, `velocity`, `Articulation`, `bow change`);
- `dsp/violin.dsp`, `viola.dsp`, `cello.dsp`, `bass.dsp` — the instruments, one line each:
  the model with the constants of `dsp/<instrument>.lib` (open strings, range,
  losses, filters of the body);
- `dsp/<instrument>_tables.lib` — the body modes and the evenness tables,
  the violin's generated from `reference/index.html` by the original's own code
  (`make tables`), the others' by the same code with other constants
  (`scripts/family.mjs`);
- `dsp/<instrument>_web.dsp` — the build of the web page: the same program with
  the port through which the page drives the model (events, scores, the
  recorded player, hand bowing) and the values it displays;
- `web/` — the page (`web/index.html`, generated from
  `reference/index.html` by `scripts/gen_web.mjs`), its worklet and the
  engine that runs the WebAssembly build (`make web`, `make web-serve`);
- `juce/` — an AU / VST3 / standalone instrument with the same page as its
  editor and the same program compiled to C++ (`make juce`);
- `presets/presets.json` — the four playing styles of the page (Warm,
  Bright, Soft, Aggressive), generated the same way (`make presets`);
- `reference/` — georgi/violin at the commit of `reference/UPSTREAM_COMMIT`;
- `tests/` — the parity tests: the original model run in Node against the
  port (`make parity`), against the web engine (`make web-check`) and against
  the engine of the plugin (`make juce-check`).

**License.** The port (everything outside `reference/`) is under the MIT
license (`LICENSE`). `reference/` is a copy of georgi/violin, which has no
license file: it stays its author's, and the MIT license does not apply to
it.

## Requirements

`faust-rs` (the strings use `ondemand`, which the C++ `faust` compiler does
not have) and its `faustprobe` (December 2026 or later), Node.js 18 or later
(the reference model), Python 3 with numpy (the parity test), and for
`make check-robust` [faustcheck](https://github.com/grame-cncm/faustcheck)
0.4 or later: `python3 -m pip install faustcheck`. The plugin needs CMake and
a C++17 compiler.

```sh
make help          # the list of targets
make check         # compile with faust-rs, the knobs against the page, tables and presets up to date
make parity        # the port vs the original model, 66 cases per instrument (about 1.5 min each)
make check-robust  # the port as a Faust program: extremes, jumps, reinit, long, sr, precision (several minutes)
make web           # web/dsp/*.wasm and web/index.html
make web-check     # the web engine vs the original model: live play and every piece, 30 cases per instrument (about 0.5 min each)
make web-serve     # the page on http://127.0.0.1:8090/web/ (PORT=...)
make cpp           # generated/<instrument>.cpp (faust-rs)
make juce JUCE_DIR=~/JUCE   # the plugin: AU, VST3 and standalone
make juce-run      # build and open the standalone application
make juce-check    # the plugin's engine vs the original model: the 30 cases of web-check
make juce-snapshot # the plugin without a host, and its editor in a window (macOS)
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

Each block of `dsp/bowed.dsp` names the method of `reference/index.html`
it follows. The structure:

- **Rates.** `Violin.render` runs `control()` every 16 samples, then the
  strings `os = round(180000 / fs)` times, then the body. The port computes
  the same state machine once per sample in one recursion: the events
  (`Violin.fire`, in an `ondemand` clocked by the events of the sample), then
  `control()` (`violinControl`, in an `ondemand` clocked by `ba.time % 16 == 0`,
  so it is computed once every 16 samples as in the original), and runs the strings in
  an `ondemand` of faust-rs with the count clock `os`: its body runs `os`
  times per sample, sees the outer sample rate and reads the same inputs on
  every run. The clock is 0 while the original is *idle* (no bow, level under
  2e-6, no pluck), so the strings stop as they do in `Violin.render`; the body
  and the hall are in `ondemand`s too, frozen while idle and, for the hall,
  while the reverb knob is at 0, as in the original.
- **State.** What only `control()` writes (the smoothed knobs, the random
  walks, the bow's speed, the vibrato's phase) lives in its block, as small
  recursions that advance once per run (`lag`, `lagFrom`) and whose outputs
  hold in between. What the events write too, and what the step computes from
  the outputs of the blocks, goes round the outer recursion. The blocks take
  their inputs as one list (`named`), and a record gives its fields their
  names (`evState`, `ctlOut`, `stState`): `e.gate`, `c.wt(i)`, `s.bowPos`.
- **Strings.** The delay lines are the values written by the recursion, read
  one step late (`W @ (j - 1)` for a value written `j` steps ago); the
  Lagrange and linear taps are written out with the products of `tap()` and
  `tapLin()` in their order. The increments that `tune()` and `bow()` set at a
  control tick are added on every run, as `incoming()` and `advance()` do.
- **Libraries.** The high-pass of the body and the decimation filter are
  `fi.tf22t`, the original's structure; the modulated lines of the hall are
  read with `de.fdelay`. They round differently, by about 1e-14 of the output.
- **Randomness.** The xorshift generators of the strings run on 32-bit
  integers. String 0's generator is also the player's (`Violin.rnd` is bound
  to it): its state goes from `control()` (six draws) into the strings (one
  draw per step while bowing) and back to the knock noise, in the original's
  order.
- **Tables.** The body modes come from the original's random draws
  (`Body` constructor), the evenness of each semitone from `Body.evenness`,
  both computed by `scripts/gen_tables.mjs` with the original's code.

## The other instruments

<img src="docs/images/cello.jpg" width="49%" alt="The cello, in the 3D view of the page"> <img src="docs/images/bass.jpg" width="49%" alt="The double bass">

The original has only the violin. The others are its violin with other
constants, and nothing else: `dsp/cello.dsp` is

```faust
process = component("bowed.dsp")[ins = library("cello.lib");];
```

`dsp/bowed.dsp` has the algorithm, once, and reads what depends on the
instrument in `ins`: some fifteen constants (`dsp/violin.lib`, `viola.lib`,
`cello.lib`, `bass.lib`) and the table of the body modes. The C++ that
faust-rs makes of the violin did not change, but for the names in its
metadata, when its constants moved there.

| | Violin | Viola | Cello | Double bass |
|---|---|---|---|---|
| Open strings | G3 D4 A4 E5 | C3 G3 D4 A4 | C2 G2 D3 A3 | E1 A1 D2 G2 |
| Keys | 55–100 | 48–93 | 36–81 | 28–73 |
| Air mode, low plate modes (Hz) | 274, 402, 452, 538 | 225, 330, 381, 457 | 102, 144, 176, 208 | 61, 86, 106, 125 |
| Body modes | 208, to 12.5 kHz | 217, to 11 kHz | 223, to 7.5 kHz | 235, to 5 kHz |
| Ringing of an open string | 1.9 s | 2.0 s | 2.4 s | 3.0 s |
| Length of an attack (`CATCH`) | 1 | 1.5 | 3 | 4.75 |

The knobs and the player are the violin's: same names, ranges, defaults and
presets, same strokes, vibrato and walks. One thing of the player changes. At
the start of a stroke the original's bow is heavier and nearer the bridge, for
some 50 ms, until the string catches. That is ten periods of a violin's G3 and
two of a double bass's E1, and the string then often stayed in a motion with
several slips per period. `CATCH` makes this last as many periods of the
lowest string as on the violin. On held notes with bow changes, the time spent
with several slips per period goes from 6.2 % to 0.6 % on the bass, from 2.4 %
to 0.0 % on the cello and from 0.2 % to 0.0 % on the viola (the violin: 0.2
%).

**What they are worth.** The frequencies of the low modes follow the orders of
magnitude of published modal analyses. The levels of the modes, the radiation
and the losses of the strings are estimates, set by measuring the notes: at
the default knobs each of the 46 semitones sounds with one slip of the bow per
period, within 10 cents, at about the level of the violin. On the lowest
string of the bass a very heavy bow can still slip twice per period, where the
violin does not. No measured instrument was used, and none was compared with
them.

**Their reference.** `scripts/family.mjs` puts the same constants in the text
of the original's JavaScript model. The result is the reference of each
instrument: the Faust program is compared with it sample for sample, as the
violin with the original (`make parity`, `make web-check`, `make juce-check`).
These tests say that the two programs are the same instrument, not that it
sounds like a real one.

**Their pieces** (`scripts/page/pieces.js`). The first ten bars of the Prélude
of Bach's Suite No. 1, on the cello and an octave higher on the viola, and the
violin's pieces and studies, lower by a fifth or a twelfth, without the
Preludio. The bass has the *Ode to Joy* of Beethoven's ninth symphony, which
the cellos and basses play first, and the same pieces two octaves lower,
without the Chaconne and the chords, which strings tuned in fourths do not
reach. The gestures are those of the recorded violinist.

## Web page

`make web` compiles each `dsp/<instrument>_web.dsp` to WebAssembly in double
precision (`web/dsp/<instrument>.wasm` and its JSON) and writes `web/index.html`
from the original page. The page is the original one: 3D view, keyboard,
MIDI, hand bowing, the pieces with the gestures of the recorded violinist,
the *Human player* toggle, WAV and video export. Only its AudioWorklet
changes: `web/cremona-processor.js` runs `web/cremona-engine.js`, which
offers the page the interface of the original's `Violin` (`setParams`,
`load`, `stop`, `fire`, `render`, `telemetry`) on top of the Faust program
(`web/faust-wasm-dsp.js`, the loader of faust-ceezy). The page still
evaluates the model's script, for its constants.

Two things are added to it. The **Violin**, **Viola**, **Cello** and **Bass**
tabs (`scripts/page/instruments.js`, `.css`) change the model, the keyboard,
the pieces, the range of the spectrum and the 3D view: a cello has deeper
ribs, a higher bridge, an endpin and a shorter bow for its size, held on the
side of the low string. The cello and the bass are seen upright, the scroll at
the top. The knobs are the player's and stay. The instrument that is left
rings out.

The other is a tab beside the live physics: **Gestures**
(`scripts/page/gestures.js`, `.css`). A piece does not move the knobs: the
player works around their settings, and the original shows none of it. While
the tab is open:

- five curves show the last eight seconds of what the player makes of *Bow
  pressure*, *Bow velocity*, *Bow position*, *Vibrato rate* and *Vibrato
  depth*, with the setting of the knob as a dashed line;
- these five knobs move with them. An orange mark on each knob keeps the setting,
  which does not change; a dragged knob still sets it, and its value shows the
  setting while the pointer is on it;
- a light moves in the bow pad with the pressure and the speed.

It works for the pieces, the keyboard, MIDI and the hand bowing. The five other
knobs are not touched by the player. The values come from the model
(outputs 118 to 121 of `dsp/violin_web.dsp`, and the contact point that the
telemetry already had), not from the score. *Bow velocity* is the knob setting
that would give the speed the bow aims at. The recorded violinist has a
measured vibrato without a rate, so the rate is measured on the page, from
the zero crossings of the vibrato (within 0.1 Hz of the setting, in the median,
on held notes from 2 to 10 Hz): it needs two of them, and its curve has gaps
where there is no vibrato or it has just started.

![The Gestures tab](docs/images/gestures.jpg)

The physics and the player run in Faust; the engine is their host, as the
original's render loop is the host of its events:

- **Events.** `fire()` and the events of a score reach the program through
  K = 8 event slots (`ev<k> n, type, a..e, neg`), applied in slot order in
  the sample where their counter changes. The engine splits a block at the
  sample where `Violin.render` fires the next event of the score, so every
  event lands on its sample; events beyond eight in one sample would wait one
  sample (`make web-check` counts them: none). `load` is an event of its own
  (type 9: `fire(END)`, the dynamic, the start of the score, the mean bow
  speed of the track). The main build's note controls go through the same
  `fire`.
- **The recorded player.** The engine hands the program the frames of the
  track around the one being read (`tr<j> <c>`, eight frames, at most one
  write per frame); the program interpolates them as `Violin.control` does.
- **Display.** On request (`tel`) the program outputs, at the last sample of a
  block, what `Violin.telemetry` reads, the energy of the body's modes
  included. For the string shapes and the stroboscope it outputs, per sample,
  the frequency and delays of each string and the values written into its
  two delay lines in this sample; the engine rebuilds the lines and runs
  `BowedString.shape` as the original does. Up to eight string steps per
  sample are followed, so the shapes need a rate of 22.5 kHz or more.

**Fidelity** (`make web-check`, `tests/web_check.mjs`): the engine against the
original model in Node, driven as the page's worklet drives them (events
between blocks of 128 frames, telemetry every `round(sr / 60)` frames): five
live cases (legato, chords and bow changes, tremolo, pizzicato, hand bowing),
knobs moved, 44.1 and 96 kHz, and every piece both as the page plays it
(loaded on the live node, telemetry included) and as Export WAV renders it. A
case passes when the audio stays 60 dB under the reference peak, every value
of the telemetry within 1e-6 of its own peak, and no event waits. The four
values of the Gestures tab are compared too, with the variables of the
original's `control()`. **30 / 30 cases pass** for each instrument, 28 / 28
for the bass, which has one piece less: the audio within −142 dB (the
float32 buffers of both), the telemetry within 7.9e-7 (the original keeps the
mode energies in a Float32Array). The check fails when the string shapes are
read one step off (19 of 30 cases).

**Cost.** Rendering *Jupiter* at 48 kHz (Apple M5), the page's
WebAssembly build runs at about 17× real time in Node and in Chromium
(Export WAV), where the original's JavaScript runs at about 33× and 31×.
Two changes account for most of the speed so far; neither changes a sample
of the double build in the renders compared.

`control()` used to be computed in every sample and kept on ticks only: a
`select` of WebAssembly evaluates both of its branches, so its powers,
exponentials and arc tangents ran 16 times too often, also inside the
strings. In its own `ondemand` it runs once every 16 samples, which doubled
the speed of the WebAssembly build (5.4× to 11× in Node, 8.6× to 13× in
Chromium). It is a function with all its inputs given
(`violinControl`): faust-rs computes outside an `ondemand` an expression of
its inputs that is used more than once, so values merely routed into it were
still computed in every sample.

The second is about reads and selects (11× to 16× in Node, 13× to 17× in
Chromium). The delay lines are read at `j & (SIZE - 1)`, as the original
masks its buffers, instead of an index clamped with `min` and `max`: this is
most of the gain. The state variables that start at 0 no longer go through a
`select` on the first sample, and the limiter computes its `tanh` in an
`ondemand`, only above 0.7. Tried and not kept, for 1 to 3 %: the friction
in an `ondemand`, the body's divisions turned into products, `-mcd 0`.

## JUCE plugin

![The editor of the plugin](docs/images/juce-editor.jpg)

`make juce` builds *Faust Cremona* as an AU, a VST3 and a standalone
application in `juce/build/Cremona_artefacts/Release`. Without `JUCE_DIR`,
CMake downloads JUCE 8.0.10. The plugins are not installed; pass
`-DCREMONA_INSTALL_PLUGINS=ON` to CMake to copy them into
`~/Library/Audio/Plug-Ins`. Built and tested on macOS only; the CMake file
provides for Windows (WebView2) and Linux, neither of which was tried.

- **The models** are the `dsp/<instrument>_web.dsp` of the page, compiled to C++
  by faust-rs in double (`generated/juce/<instrument>_dsp.h`).
  `juce/Source/CremonaEngine.h` is their host, the C++ counterpart of
  `web/cremona-engine.js`: the events of a score on their samples, the
  recorded track, the string shapes. No sound is computed there.
- **The editor** is the page, `web/index.html`, in a web view:
  `scripts/gen_juce.mjs` adds two scripts to it. `juce/page/native-audio.js`
  gives the page the few names of Web Audio it uses, over the plugin: its
  messages go to the processor, and at each frame of the display it reads the
  telemetry and the sound played. `juce/page/native-sync.js` replaces what the
  page did itself in a browser, and follows the controls moved by the host.
- **The host** has thirteen parameters: the ten knobs, *Articulation*,
  *Human player* and *Instrument*, the tab. They are saved with the session; a
  session saved before that parameter opens on the violin. The plugin has one engine
  per instrument: the one that is left plays its release, then costs nothing. The MIDI notes of the host play as those
  of the page's MIDI input do: legato, return to the key still held, velocity
  as the dynamic, CC 1 to *Vibrato depth*, CC 2 and CC 11 to the dynamic. A
  note from the host stops a piece.

Two differences with the page: there is no video export (it records an
audio stream of the browser, and there is none here), and the MIDI button
shows the host's input or opens the audio and MIDI settings of the
standalone application.

**Fidelity** (`make juce-check`): the engine passes the cases of `make
web-check`, **30 / 30** for each instrument (28 / 28 for the bass). It is
compiled with `-ffp-contract=off`: when the compiler fuses `start + t × fs`
into one operation, a note of the live *Jupiter* starts one sample away from
the original's, and the renders part there. `make juce-snapshot` plays the
processor through MIDI (legato, release, pizzicato, controllers, state, each
instrument at the ends of their keyboards, 22.05 to 192 kHz), then opens the
editor and works it through its own buttons and tabs, in both directions, with
a real-time audio thread. `auval` validates the AU.

**Cost**: 21× to 24× real time at 48 kHz for a held note, telemetry
included, about the same for each instrument (Apple M5, one core).

## Validation

**Fidelity** (`make parity`, `tests/parity.py`). `tests/render_ref.mjs` loads
the model from `reference/index.html` unchanged (the text of its `<script
id="dsp">` element, the code the page runs) and renders a case with the events
the page's handlers would fire; faustprobe renders `dsp/violin.dsp` in double
with the same knobs and the same note controls at the same frames. A case
passes when the largest sample difference, on both channels, stays 60 dB under
the reference peak, and the idle frames (exact zeros) are the same. **66 / 66
cases pass; the worst difference is −225.6 dB, the median −249.1 dB** of the
peak: the port computes the same samples as the original, to the last bits of
double precision. Cases: open strings and stopped notes across the keyboard,
legato on one string and across strings, a release to silence and a new note,
staccato, bow changes, a six-second note (the bow reaches its end), tremolo,
pizzicato (single, runs, then bowed, plucked while the violin rests),
velocities, an expression change, the four playing styles, every knob at each
bound, knobs moved during a note, the reverb switched on and off, and legato
and pizzicato at 44.1, 96 and 192 kHz. The others pass the same cases on their
strings against their own references: **66 / 66** each, the worst difference
−222.3 dB for the viola, −208.5 dB for the cello, −192.7 dB for the bass.

The parity test found two bugs of the first version: Faust turns `fs / 48000`
into `fs × (1/48000)`, 0.99999…, so the hall's first line was 1558 samples
instead of 1559 (the division is kept with `opaque()`); and a pluck counts
for the idle test in the sample it is fired. Another bug was outside its
rates: under 27.8 kHz the original leaves out the body modes above 0.45 fs;
the port ran them with their output silenced, and above the Nyquist frequency
they are unstable, so the output became NaN after a few seconds (at 22.05 and
16 kHz). They are no longer excited; `make check` renders a note at 16 kHz.
The test of the plugin found one more: a string plucked at rest was silent
unless the note fell on a sample where `control()` runs (one in 16), because
the pluck was forgotten before the strings woke. It now waits for them, and
four cases of `make parity` cover it.

**Robustness** (`make check-robust`, faustcheck 0.4, `faustcheck.json`):
`extremes` (56 renders), `jumps` (28), `reinit` (3), `long` (2 min at 192
kHz), `sr` (44.1, 96, 192 kHz) and `precision` (single against double, 44.1 to
192 kHz) all pass for every instrument, but for `long` on the cello and on the
bass; no deviation is accepted in a baseline. In the second after the note, at
−95 and −88 dB, the levels of the single and of the double build differ by 4.4
% (0.4 dB) and 1.6 %, for a limit of 1 %. The ringing is not wrong: after a
note of 3 s the two builds decay together, within 0.2 dB down to −100 dB.
After 60 s of bowing the rounding has moved the string a little, so the bow
leaves it in another state, and the quiet end starts from there. The violin
does it too (up to 0.8 dB), under the level that the check looks at. `sr`
renders 12 seconds: over 2, the slow random walks of the player, which draw
other values at each rate, moved the level of the cello by 1.05 dB between
44.1 and 96 kHz, over the limit of 1 dB (the violin was at 0.9). Over twelve
seeds the mean level is the same at every rate within about 0.1 dB.
`precision` found one problem, fixed: the body's resonators in the original's
direct form (`y = b·d + a1·y1 + a2·y2`, `a1` close to 2) move their poles when
the coefficients are rounded to float, and the low modes feed the bridge back,
so a single-precision build differed from the double one by 1.9e-3 in RMS
level at 192 kHz. They are now written with the small coefficients `a1 − 2`
and `a2 + 1` (the same filter; in double the samples move by about 1e-16): the
gap is 4.1e-4 or less at every rate. The waveform of a float build still
departs from the double one after a few milliseconds (a slip of the bow
happens one step earlier or later), the level does not.

`faustprobe --check all` (block sizes 1, 7 and 512, reset, a second
compilation) gives identical samples. Cost with faustprobe: 15× real time at
48 kHz, 5.8× at 192 kHz (a held note, double, Apple M5, one core).

## Known differences with the original

| | Original | Port |
|---|---|---|
| Pieces, scores, the recorded player | `load()` plays a score, `track` gives the gestures of the URMP violinist; the *Human player* toggle fades them | ported in the web build (`dsp/violin_web.dsp`, `web/`); `dsp/violin.dsp` is played live, without a score (where the human amount has no effect in the original either) |
| *Human player* toggle | `p[10]` is taken only when a `Violin` is built (`setParams(p, true)`): the toggle changes the WAV export, not the live node | the same in the web build (`human` is read at the first sample) |
| Hand bowing | the mouse moves the bow (`EV.HAND`, `EV.FINGER`) | ported in the web build |
| Events in one sample | any number | eight in the web build; more would wait one sample (none in the pieces) |
| Returning to a held key | the page keeps a stack of held keys: releasing the top key slurs back to the one below with a 35 ms glide | the stack is the host's; a key change while the gate is held is a slur with the note-on glide (25 ms + 4 ms per semitone) and its `DYN(velocity)` |
| Recovery | `recover()` rebuilds the resonators when the output is not finite or above 50 | not ported; no setting found by faustcheck (extremes, jumps) makes the output non-finite |
| Evenness at other rates | `Body.evenness(fs)` at the actual rate | tables at 32, 44.1, 48, 88.2, 96, 176.4 and 192 kHz; another rate uses the nearest |
| Body resonators | direct form | the same filter with small coefficients, for single precision (above) |
| Output | the worklet writes float32 | the port outputs what the model computes (double in the tests, float in a float build) |
| Display | telemetry, stroboscope, 3D view, analysers | the web build outputs the telemetry and the string writes; the engine rebuilds the shapes (rates from 22.5 kHz) |
| Viola, cello, double bass | none | the same program with other constants (*The other instruments*, above), in tabs of the page and of the plugin |
| *Gestures* tab | none | the curves of what the player makes of five knobs, and the knobs that move with them (web page and plugin) |
| Speed | the JavaScript model, about 33× real time in Node, 31× in Chromium | about 17× real time in WebAssembly (Node and Chromium), 15× with faustprobe, 21× to 24× in the plugin |
| Compiler | | faust-rs only (`ondemand`) |
