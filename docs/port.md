# How the port is made

The [README](../README.md) presents the project, and the [documentation of the library](bowedstrings.md) its functions. This page is
about the code: what the original is, how each part of it became Faust, and what surrounds the Faust programs in the web page and
in the plugin.

- [The original](#the-original)
- [The files](#the-files)
- [To build and check](#to-build-and-check)
- [The model](#the-model)
- [The controls of the notes](#the-controls-of-the-notes)
- [The other instruments](#the-other-instruments)
- [The web page](#the-web-page)
- [The plugin](#the-plugin)

## The original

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

## The files

- `dsp/bowedstrings.lib` — the model, a Faust library documented as the standard
  ones ([its documentation](bowedstrings.md)): the instruments with their player,
  and their parts, for other programs; the ten knobs of the page under the same names,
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
- `dsp/stage.dsp` — the places of the players of a quartet in the stereo image
  and the room around them, for the page and the plugin;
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

## To build and check

`faust-rs` (the strings use `ondemand`, which the C++ `faust` compiler does
not have) and its `faustprobe` (December 2026 or later), Node.js 18 or later
(the reference model), Python 3 with numpy (the parity test), and for
`make check-robust` [faustcheck](https://github.com/grame-cncm/faustcheck)
0.4 or later: `python3 -m pip install faustcheck`. The plugin needs CMake and
a C++17 compiler.

```sh
make help          # the list of targets
make check-lib     # the library: documentation, Usage, Example and Test of every public function (part of check)
make lib-doc       # docs/bowedstrings.md and tests/bowedstrings_tests.dsp, from the library
make check         # compile with faust-rs, the knobs against the page, tables and presets up to date
make parity        # the port vs the original model, 66 cases per instrument (about 1.5 min each)
make check-robust  # the port as a Faust program: extremes, jumps, reinit, long, sr, precision (several minutes)
make web           # web/dsp/*.wasm and web/index.html
make web-check     # the web engine vs the original model: live play and every piece, 36 to 70 cases per instrument (about 5 min in all)
make web-serve     # the page on http://127.0.0.1:8090/web/ (PORT=...)
make cpp           # generated/<instrument>.cpp (faust-rs)
make juce JUCE_DIR=~/JUCE   # the plugin: AU, VST3 and standalone
make juce-run      # build and open the standalone application
make stage-check   # the places of the players of a quartet (part of web-check)
make juce-check    # the plugin's engine vs the original model: the cases of web-check
make juce-snapshot # the plugin without a host, and its editor in a window (macOS)
```

## The model

Each block of `dsp/bowedstrings.lib` names the method of `reference/index.html`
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
  recursions that advance once per run (`_lag`, `_lagFrom`) and whose outputs
  hold in between. What the events write too, and what the step computes from
  the outputs of the blocks, goes round the outer recursion. The blocks take
  their inputs as one list (`_named`), and a record gives its fields their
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

## The controls of the notes

The note controls produce the events the page's keyboard handlers send to
the model (`noteOn`, `noteOff`, the space bar): a gate on is
`DYN(velocity, 20 ms)`, `TREM`, `NOTE(key, new bow)`; a key change while the
gate is held is a slur, `NOTE(key, slur, 25 + 4·|interval| ms glide)`; a gate
off is `LIFT(70 ms)`; with Pizzicato a gate on or a key change is
`PLUCK(key, velocity)`. A velocity change during a held note is the page's
MIDI expression controller, `DYN(velocity, 30 ms)`.

## The other instruments

The original has only the violin. The others are its violin with other
constants ([the main ones](../README.md#the-instruments)), and nothing else: `dsp/cello.dsp` is

```faust
bw = library("bowedstrings.lib");
process = bw.cello_ui;
```

`dsp/bowedstrings.lib` has the algorithm, once, and reads what depends on the
instrument in its parameter `ins`: some fifteen constants (`dsp/violin.lib`, `viola.lib`,
`cello.lib`, `bass.lib`) and the table of the body modes. The C++ that
faust-rs makes of the violin did not change, but for the names in its
metadata, when its constants moved there.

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

## The web page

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

The other is a tab beside the live physics, [Gestures](pieces.md#the-gestures-tab).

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

### Its speed

Rendering *Jupiter* at 48 kHz (Apple M5), the page's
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

## The plugin

`make juce` builds *Faust Cremona* as an AU, a VST3 and a standalone
application in `juce/build/Cremona_artefacts/Release`. Without `JUCE_DIR`,
CMake downloads JUCE 8.0.10. The plugins are not installed;
`make juce JUCE_FLAGS=-DCREMONA_INSTALL_PLUGINS=ON` copies them into
`~/Library/Audio/Plug-Ins`. Built and tested on macOS only. For Windows
(WebView2) and Linux (WebKitGTK), GitHub builds the VST3 and the application,
which nobody has tried yet.

**Builds on GitHub** (`.github/workflows/plugins.yml`): macOS for Apple silicon
and Intel, Windows and Linux for x86-64, at each push that changes the plugin or by hand from the
[Actions](https://github.com/sletz/faust-violin/actions/workflows/plugins.yml)
tab: the archive is at the bottom of the page of a run, for those signed in to
GitHub. The versions are in the [releases](https://github.com/sletz/faust-violin/releases),
for everybody. The workflow pins the versions of faust-rs, of the Faust libraries and
of the Faust headers. On macOS the plugins are signed *ad hoc*, not notarized: the system
blocks a downloaded copy until
`xattr -dr com.apple.quarantine "Faust Cremona"` is run on the unpacked folder.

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
- **The host** has nineteen parameters: the ten knobs, *Articulation*, *Human
  player*, *Instrument*, the tab, *Quartet space* and the volumes of the five
  players of the quartets. They are saved with the
  session; a session saved before the tabs opens on the violin. The plugin has
  one engine per instrument: the one that is left plays its release, then
  costs nothing. The MIDI notes of the host play as those of the page's MIDI
  input do: legato, return to the key still held, velocity as the dynamic, CC
  1 to *Vibrato depth*, CC 2 and CC 11 to the dynamic. A note from the host
  stops a piece.

Two differences with the page: there is no video export (it records an
audio stream of the browser, and there is none here), and the MIDI button
shows the host's input or opens the audio and MIDI settings of the
standalone application.
