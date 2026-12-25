# Faust Cremona

A violin, a viola, a cello and a double bass computed from a physical model, alone or in quartet, as a Faust library, a plugin and a web
page. A bow sticks and slips on four strings, the strings drive a body of more than 200 modes, and a player moves the bow and the
fingers. No sample is played.

This is the Faust port of [Cremona](https://github.com/georgi/violin) (JavaScript, AGPL-3.0), a solo violin written as one HTML page. The
model and its player are Faust, and the violin gives the samples of the original, within -225 dB. The three other instruments, the
quartets and their room are added here.

**[Play it in the browser](https://sletz.github.io/faust-violin/)** ·
**[Documentation of the library, with its diagrams](docs/bowedstrings.md)** ·
**[Plugins for macOS, Windows and Linux](https://github.com/sletz/faust-violin/releases)**

![The concert view of the web page: the violin, the viola, the cello and the bass of a quartet, side by side](docs/images/concert.jpg)

*The web page: a quartet in the concert view, with a volume for each player.*

![The plugin: the violin, its pieces, its knobs and its keyboard](docs/images/juce-editor.jpg)

*The plugin (JUCE): its editor is the page.*

## What is in it

| | |
| --- | --- |
| [`dsp/bowedstrings.lib`](dsp/bowedstrings.lib) | the library, prefix `bw`: the instruments with their player, and their parts for other programs |
| `dsp/violin.dsp`, `viola.dsp`, `cello.dsp`, `bass.dsp` | the four instruments, one line each |
| `dsp/violin.lib`, `violin_tables.lib`… | the constants of each instrument, and the modes of its body |
| `dsp/violin_web.dsp`… | the same programs with what a host needs to play scores: what the page and the plugin run |
| [`dsp/stage.dsp`](dsp/stage.dsp) | the places of the players of a quartet, and the room around them |
| [`juce/`](juce) | the plugin: standalone, VST3, Audio Unit |
| [`web/`](web) | the page, its AudioWorklet and its engine |
| [`presets/presets.json`](presets/presets.json) | the four playing styles of the page: Warm, Bright, Soft, Aggressive |
| [`reference/`](reference) | the original, that the port is compared with |

**The strings** are four, each a pair of digital waveguides on the two sides of the bow, with their losses, their stiffness and their
torsion. They run four times per sample at 44.1 and 48 kHz, and are coupled at the bridge.

**The bow** sticks to the string, then slips, with a static and a dynamic friction and the hysteresis between them. Its force stays between
the minimum and the maximum of Schelleng.

**The player** turns the notes into bow strokes and bow changes, attacks, slides, an uneven vibrato, tremolo and pizzicato, and wanders a
little around what is asked.

**The body** is 208 to 235 resonators, heard by two microphones. Its four low modes move the bridge back. A small hall can follow.

![The stages of the instrument, from the controls to the output](docs/images/bowedstrings-model.svg)

Three pages say more: [how the port is made](docs/port.md), [the pieces, the gestures and the quartets](docs/pieces.md), and
[what is checked](docs/checks.md).

## The instruments

| Violin | Viola | Cello | Double bass |
|:---:|:---:|:---:|:---:|
| <img src="docs/images/violin.jpg" width="200" alt="The violin, drawn by the 3D view of the page"> | <img src="docs/images/viola.jpg" width="200" alt="The viola, drawn by the 3D view of the page"> | <img src="docs/images/cello.jpg" width="200" alt="The cello, drawn by the 3D view of the page"> | <img src="docs/images/bass.jpg" width="200" alt="The double bass, drawn by the 3D view of the page"> |

*The four instruments in the 3D view of the page, all drawn at the same size here. In the page, the violin and the viola lie on their side.*

The original has only the violin. The others are its violin with other constants, and nothing else:

| | Violin | Viola | Cello | Double bass |
|---|---|---|---|---|
| Open strings | G3 D4 A4 E5 | C3 G3 D4 A4 | C2 G2 D3 A3 | E1 A1 D2 G2 |
| Keys | 55–100 | 48–93 | 36–81 | 28–73 |
| Air mode, low plate modes (Hz) | 274, 402, 452, 538 | 225, 330, 381, 457 | 102, 144, 176, 208 | 61, 86, 106, 125 |
| Body modes | 208, to 12.5 kHz | 217, to 11 kHz | 223, to 7.5 kHz | 235, to 5 kHz |
| Ringing of an open string | 1.9 s | 2.0 s | 2.4 s | 3.0 s |
| Length of an attack (`CATCH`) | 1 | 1.5 | 3 | 4.75 |

The knobs and the player are the violin's: same names, ranges, defaults and presets, same strokes, vibrato and walks. Only the attack
changes: the bow stays heavier and nearer the bridge for as many periods of the lowest string as on the violin.

**The constants of the three others are estimates.** The low modes follow the orders of magnitude of published modal analyses; the levels of
the modes, the radiation and the losses were set by measuring the notes. No measured instrument was used, and none was compared with them.
[More on them](docs/port.md#the-other-instruments).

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

The four styles set the first eight. The note controls send the events of the keyboard of the page:
[which ones, and when](docs/port.md#the-controls-of-the-notes).

## The library

`dsp/bowedstrings.lib` can be used by any Faust program, with `-I dsp` or a copy of the `.lib` files of `dsp/`:

```faust
bw = library("bowedstrings.lib");
// a cello string, bowed by signals, through the body of a double bass
process = bw.bowedString(bw.cello, 3, 0.3, 220, 0.11, 0.3, bw.bowForce(0.5, 0.11, 0.3))
        : bw.body(bw.bass, 0.85) : _,_,!;
```

| | Functions |
| --- | --- |
| Instruments, ready to play | `violin_ui`, `viola_ui`, `cello_ui`, `bass_ui` |
| The same with other constants, or without user interface | `bowedInstrument_ui(ins)`, `bowedInstrument(ins, key, gate, ...)` |
| For a host that plays scores | `bowedInstrumentHost_ui(ins)` |
| Bow and strings | `bowFriction`, `bowForce`, `bowedString` |
| Body and room | `body`, `evenness`, `hall`, `softLimit` |
| Several players | `stagePosition`, `stageRoom`, `quartetStage`, `quartetStage_ui` |

The strings and the player need faust-rs; the friction, the body, the hall and the
stage compile with the C++ `faust` too. Each public function has its documentation in
the library, in the format of the
[Faust libraries](https://faustlibraries.grame.fr/contributing/): description, Usage,
parameters, Test. `make check-lib` compiles all of it and runs the tests, `make lib-doc`
makes [docs/bowedstrings.md](docs/bowedstrings.md) and `tests/bowedstrings_tests.dsp` from it.
Two diagrams open it: [the physical model](docs/bowedstrings.md#structure-of-the-physical-model),
with the parameters of each stage, and [the library](docs/bowedstrings.md#structure-of-the-library),
its functions and its files.

## The plugin

Install it from the [releases](https://github.com/sletz/faust-violin/releases), for macOS (Apple silicon and Intel), Windows and Linux. The
binaries are **not notarized** by Apple: on macOS, run this on the unpacked folder first.

```sh
xattr -dr com.apple.quarantine "Faust Cremona"
```

Then copy the plugins you use into the folders of `~/Library/Audio/Plug-Ins` (`Components`, `VST3`), or open the application. On Windows and
Linux there is the VST3 and the application, which nobody has tried yet; the editor needs the WebView2 runtime on Windows, WebKitGTK on
Linux.

- **MIDI**: a note plays as on the keyboard of the page, legato included, and its velocity is the dynamic. Controller 1 is the depth of the
  vibrato, 2 and 11 are the dynamic. A note from the host stops a piece.
- **Parameters**: nineteen, saved with the session. The ten knobs, *Articulation*, *Human player*, *Instrument*, *Quartet space*, and the
  volumes of the five players of the quartets.
- **Not in the plugin**: the video export of the page.

To build it, with `faust-rs`, CMake and a C++17 compiler:

```sh
make juce JUCE_DIR=~/JUCE   # juce/build/Cremona_artefacts/Release: AU, VST3 and application; installs nothing
```

Without `JUCE_DIR`, CMake downloads JUCE 8.0.10. [The workflow](.github/workflows/plugins.yml) builds the same on GitHub and publishes a
release for each tag `X.Y.Z`. [How the plugin is made](docs/port.md#the-plugin).

## The web page

`make web-serve` compiles the programs to WebAssembly and serves the page on <http://127.0.0.1:8090/web/>. It is the page of the original:
3D view, keyboard, MIDI, bowing by hand with the mouse, pieces, WAV and video export. Its model is the Faust port. Three things are added:

- **the tabs** of the four instruments;
- **twelve quartets**, from Bach to Ravel, each player at its place in a common room, with the concert view;
- **the *Gestures* tab**, that shows what the player makes of five knobs during a piece.

A piece is a score and the gestures of a violinist, measured on a recording. The page has the gestures, and no recorded sound:
[the pieces, their sources and how they are played](docs/pieces.md).

## Checked

### Against the original

`make parity` gives the same notes and the same knobs to the original's own JavaScript, run in Node, and to the Faust program, and subtracts
the two sounds. The viola, the cello and the bass have no original: they are compared with its JavaScript, with their constants in it. This
says that the two programs are the same instrument, not that it sounds like a real one.

| | Compared | Worst difference |
| --- | --- | ---: |
| Violin | 66 cases, at 44.1 to 192 kHz | -225.6 dB |
| Viola | 66 cases | -222.3 dB |
| Cello | 66 cases | -208.5 dB |
| Double bass | 66 cases | -192.7 dB |
| The web page (WebAssembly) | live play and every piece, 36 to 70 cases per instrument | -142 dB |
| The plugin (C++) | the same cases as the page | under -60 dB, the limit of the test |

Each figure is the level of the difference, against the peak of the original.

`make check-robust` runs [faustcheck](https://github.com/grame-cncm/faustcheck) on the four instruments: controls at their bounds and jumping
between them, second `init`, two minutes at 192 kHz, other sample rates, single against double precision. All pass, but for the two minutes on
the cello and on the bass: in the quiet end of the note, single and double precision differ by 4.4 % and 1.6 % in level, for a limit of 1 %. No
deviation is accepted. [The details, and the bugs that these checks found](docs/checks.md).

### Cost

On one core of an Apple M5 at 48 kHz: 21 to 24 times real time for the plugin, about 17 times for the WebAssembly, where the JavaScript of the
original runs at 31 to 33 times. A quartet runs four models at once, about a quarter of a core in the plugin.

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
| Body resonators | direct form | the same filter with small coefficients, for single precision ([why](docs/checks.md#robustness)) |
| Output | the worklet writes float32 | the port outputs what the model computes (double in the tests, float in a float build) |
| Display | telemetry, stroboscope, 3D view, analysers | the web build outputs the telemetry and the string writes; the engine rebuilds the shapes (rates from 22.5 kHz) |
| Viola, cello, double bass | none | the same program with other constants (*The instruments*, above), in tabs of the page and of the plugin |
| Quartet | none | twelve pieces for four instruments together, each at its place in the stereo image and in a room (*Space*), with its volume, and together in the concert view (web page and plugin) |
| Reverb at the start | 0 % | 12 % in the page and in the plugin, for who plays alone; 0 in the Faust programs |
| *Gestures* tab | none | the curves of what the player makes of five knobs, and the knobs that move with them (web page and plugin) |
| *Play* button | its text is written at every frame: WebKit makes no click of a press whose text is replaced before the release | written when it changes, so that every click counts in Safari and in the plugin on macOS |
| Speed | the JavaScript model, about 33× real time in Node, 31× in Chromium | about 17× real time in WebAssembly (Node and Chromium), 15× with faustprobe, 21× to 24× in the plugin |
| Compiler | | faust-rs only (`ondemand`) |

## License

AGPL-3.0-only, as the original since 23 December 2026, of which the port is a derivative: see [LICENSE](LICENSE), and [NOTICE](NOTICE) for who wrote what. Whoever distributes the
plugin, or puts a modified page on line, gives its source under the same license; the music played with it is not concerned. Versions 0.5.0 and
0.6.0 were released with a notice of the MIT license, which this one replaces.
