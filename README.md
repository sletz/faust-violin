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

| Violin | Viola | Cello | Double bass |
|:---:|:---:|:---:|:---:|
| <img src="docs/images/violin.jpg" width="200" alt="The violin, drawn by the 3D view of the page"> | <img src="docs/images/viola.jpg" width="200" alt="The viola, drawn by the 3D view of the page"> | <img src="docs/images/cello.jpg" width="200" alt="The cello, drawn by the 3D view of the page"> | <img src="docs/images/bass.jpg" width="200" alt="The double bass, drawn by the 3D view of the page"> |

The four instruments in the 3D view of the page, all drawn at the same size here. In the
page, the violin and the viola lie on their side.

- `dsp/bowedstrings.lib` — the model, a Faust library documented as the standard
  ones ([its documentation](docs/bowedstrings.md)): the instruments with their player,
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

**License.** GNU Affero General Public License, version 3 (AGPL-3.0-only,
`LICENSE`), as the original since 23 December 2026: the port is a derivative
of it. Whoever distributes the plugin, or puts a modified page on line, gives
its source under the same license; the music played with it is not concerned.
`NOTICE` says who wrote what. Versions 0.5.0 and 0.6.0 were released with a
notice of the MIT license, which this one replaces.

## Requirements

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

## The library

`dsp/bowedstrings.lib` (prefix `bw`) can be used by any Faust program, with `-I dsp`
or a copy of the `.lib` files of `dsp/`:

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

## Port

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

## The other instruments

The original has only the violin. The others are its violin with other
constants, and nothing else: `dsp/cello.dsp` is

```faust
bw = library("bowedstrings.lib");
process = bw.cello_ui;
```

`dsp/bowedstrings.lib` has the algorithm, once, and reads what depends on the
instrument in its parameter `ins`: some fifteen constants (`dsp/violin.lib`, `viola.lib`,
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

**The quartets.** Twelve pieces are played by four instruments together, a
voice each. They are in the list of the tabs of their players; these tabs then
go from one player to another without stopping the music. The knobs and *Stop*
reach the four, and *Export WAV* writes their sum.

| Piece | Players | Played | Notes from |
| --- | --- | --- | --- |
| J. S. Bach, *The Art of Fugue*, Contrapunctus I | violin, viola, cello, bass | all 78 bars | [Mutopia Project](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=693) (CC0, after Breitkopf & Härtel, 1885) |
| J. S. Bach, *The Art of Fugue*, Contrapunctus IX | violin, viola, cello, bass | all 130 bars, without the three ornaments | [Mutopia Project](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=740) (CC0, after Breitkopf & Härtel, 1885) |
| J. S. Bach, *The Well-Tempered Clavier*, Book I, Fugue in C minor BWV 847 | violin, viola, cello, bass | all 31 bars: a voice each for the first three, the chords of the end in double stops; the bass plays the last theme with the cello, then the low C | [Open Well-Tempered Clavier](https://commons.wikimedia.org/wiki/File:J.S._Bach_-_The_Well-Tempered_Clavier,_Book_1_-_OpenWTC.pdf) (CC0, MuseScore edition by Olivier Miquel) |
| J. S. Bach, *The Well-Tempered Clavier*, Book I, Fugue in G minor BWV 861 | violin, viola, cello, bass | all 34 bars, a voice each | the same edition (CC0) |
| J. S. Bach, Orchestral Suite No. 3, Air | two violins, viola, cello | once through, bars 1 to 5 and 7 to 19, without the trills | [Mutopia Project](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=461) (CC0), an arrangement for four trombones that has all the notes of the four parts, put back in each; three notes corrected from [another](https://www.mutopiaproject.org/cgibin/piece-info.cgi?id=1534) (CC0) |
| F. Schubert, Quartet D. 810, *Death and the Maiden*, Andante con moto | two violins, viola, cello | the 24 bars of the theme, without the repeats | [OpenScore String Quartets](https://github.com/OpenScore/StringQuartets) (CC0) |
| J. Brahms, Quartet Op. 51 No. 1, Romanze | two violins, viola, cello | bars 1 to 24, then the last eleven of the movement | [OpenScore String Quartets](https://github.com/OpenScore/StringQuartets) (CC0) |
| L. van Beethoven, Quartet Op. 130, Cavatina | two violins, viola, cello | bars 1 to 8, then the last ten of the movement (57 to 66), which start like the ninth | [OpenScore String Quartets](https://github.com/OpenScore/StringQuartets) (CC0) |
| A. Borodin, Quartet No. 2, Notturno | two violins, viola, cello | bars 1 to 47, the theme by the cello, then by the first violin | [OpenScore String Quartets](https://github.com/OpenScore/StringQuartets) (CC0) |
| A. Dvořák, Quartet Op. 96, the “American”, Lento | two violins, viola, cello | bars 1 to 18, then the last sixteen of the movement (82 to 97) | [OpenScore String Quartets](https://github.com/OpenScore/StringQuartets) (CC0) |
| C. Debussy, Quartet Op. 10, Andantino | two violins, viola, cello | bars 1 to 27, the first part of the movement | [OpenScore String Quartets](https://github.com/OpenScore/StringQuartets) (CC0) |
| M. Ravel, Quartet in F, Allegro moderato | two violins, viola, cello | bars 1 to 23, then the last thirty of the movement (184 to 213) | [OpenScore String Quartets](https://github.com/OpenScore/StringQuartets) (CC0) |

All at the pitch written. The second violin is another instance of the violin;
it has no tab. The tempos, the levels of the dynamics and the slowing down at
the end are of this page, and so are the slurs of the Bach pieces; those of the
others are the scores'. Mutes are not modelled. The four keep one tempo (two
pieces have gestures of their own, below): the timing of the recorded player,
which each voice would take its own way, is left out, its dynamics and its
vibrato stay. They are in tune together too: alone, a note is a few cents off
at random and keeps a part of the intonation of the recorded note, as in the
original, while in a quartet it is centred on its pitch, with the recorded
vibrato around it (`PERFORMANCE` in `scripts/family.mjs`). The vibrato comes in
between 0.1 and 0.3 s, as the recorded ones start downwards. The page and the
plugin run four models at once, about a quarter of a core in the plugin at 48
kHz.

*Two quartets with measured gestures.* The Air and Contrapunctus I do not
borrow the gestures of the violinist of *Jupiter*: each of their eight voices
has its own, as *Jupiter* does. They come from recordings of the
[URMP data set](https://labsites.rochester.edu/air/projects/URMP.html) (B. Li,
X. Liu, K. Dinesh, Z. Duan, G. Sharma, University of Rochester; CC0,
[doi:10.5061/dryad.ng3r749](https://doi.org/10.5061/dryad.ng3r749)). The page
contains the gestures and no recorded sound.

| | Time and dynamics | Vibrato |
| --- | --- | --- |
| Contrapunctus I | the string quartet of no. 32, which plays it in the same key: the common beat, half of the distance of each player to it (35 ms at most), the loudness and the brightness of each | the same players, note by note (the cello plays the part of our bass) |
| Air | the trumpet and the trombone of no. 07, for the first violin and the cello; the two inner voices take the mean of the two | notes of the violinists, violists and cellists of nos. 19, 32 and 38, chosen by their length |

The notes are those of the scores above, the recordings give their times and
the curves. `scripts/urmp` finds the speed and the force of the bow in a closed
loop: it plays a voice with the original's model, compares the loudness with
the recording's, corrects the bow and starts again. The loudness then follows
the recording with a correlation of 0.80 to 0.93, for an error of 1.3 to 2.9
dB. The intonation of the players (11 to 13 cents, standard deviation) is not
kept: every note is centred on its pitch, by measuring what the model plays and
moving the finger. The held notes are 0.5 to 1.3 cents off (root mean square),
none by more than 6 cents. In Contrapunctus I the cello and the bass start their
strokes with a lighter bow, because a heavy string took up to 250 ms to catch it,
and the cello with a slower one too, for a softer attack, at the cost of some of
its dynamics; 9 of the 100 long notes of the bass still take 120 ms or more to
find their pitch. With the *Human player* off
these two pieces keep their time and lose their dynamics, as *Jupiter* does.
`make takes URMP=<folder>` starts again from the recordings, which are not in
this repository (`scripts/page/takes.json` is the result,
`scripts/page/takes.js` reads it).

*The stage.* `dsp/stage.dsp` gives each player its place in the stereo image,
from left to right in the usual order: first violin, second violin, viola,
cello; for the two fugues of Bach, violin, viola, cello, bass. The outer two
are at 39° from the middle, the inner two at 13.5°, heard by two microphones
17 cm apart. The difference of level is that of `sp.constantPowerPan` (7.7 and
2.4 dB), the difference of time, 0.31 and 0.12 ms, that of `de.fdelay3`: the
pan takes both channels of an instrument, which keeps part of its own image
around its place. A gain of 0.7 keeps the sum of the four under full scale.
The page, its *Export WAV* and the plugin run the same program. A player
without a place goes through it bit for bit: what is played alone sounds as
before.

*The room.* The same program puts a room around the four, in the measure of
its control *Space* (0 to 100 %, 60 at the start): the seven first reflections
of each place, on the side walls, the wall behind the players and the one
behind the listener, at the times and from the sides that the geometry of a
room 13 m wide gives (the first after 17 to 24 ms), then a reverberation
common to the four, `re.zita_rev1_stereo` with a decay of 1.5 s. The players
step back meanwhile, by 3 dB at 100 %, where the room is 1.5 to 2.4 dB over
the direct sound of an impulse. In the mix of the quartets, the correlation of
the two channels goes from about 0.4 without the room to 0.2 at 100 %. At 0,
only the places are left. The slider is in the concert view, in the place
of *Reverb*, for a quartet only; in the plugin it is the parameter *Quartet space*.

*The volumes.* In the concert view, a slider under each player sets how much of
it is heard, its part of the room included: 0 to 150 %, 100 at the start, which
a double click gives back. They are for the quartets: who plays alone is heard
as it is, bit for bit. *Export WAV* follows them. The second violin has its
own. In the plugin they are the parameters *Quartet violin volume* to *Quartet
second violin volume*. Several players over 100 % can go over full scale: the
knob *Volume* lowers them all.

How the programs are connected: each instrument is a Faust program of its own
(`dsp/<instrument>_web.dsp`, twice the violin for a quartet), and the host
gives their stereo outputs to the five stereo inputs of `dsp/stage.dsp`, whose
output is what is heard. In the page they are AudioWorklet nodes, in the
plugin the engines and the class `Stage` of `CremonaEngine.h`, block by block.
`make stage-check` measures the places, the reflections and the reverberation
at 44.1, 48, 96 and 192 kHz. The angles, the room and the levels are choices
of this port, not measurements.

*The concert view.* *Concert view* shows the players of a quartet side by side,
in the order of their places in the sound, with their names: the bow, the
fingers and the strings of each are moved by its own engine, in the page and in
the plugin. It is the 3D view of the original, with several instruments in one
room. Their sizes are between the real ones and equal ones: a violin beside a
cello would be half as long.

*The hall.* There is one room at a time. Who plays alone has the hall of the
original, *Reverb*, which starts at 12 % where the original has none: a choice
of the page and of the plugin, the default of the Faust programs stays 0, and
so does the setting of the checks. A quartet has *Space* and not *Reverb*,
which would put each player in a small hall of its own inside the common room:
the hosts lower it to 0.02 %, 55 dB below, while a quartet plays, and give it
back to what is played alone after it. It is not switched off, because the
program would then keep the end of an old piece and let it out at the start of
the next one. The concert view, which hides the knobs, has the slider of the
room in use beside *Show controls*, and the knob *Reverb* fades when a quartet
is chosen. *Space* alone at 60 % is as much room as *Space* at 50 % and
*Reverb* at 12 % were together, 3 dB below the direct sound in the *Fugue in G
minor*. The peaks of the twelve quartets are between 0.58 and 0.79 of full
scale, 0.87 for Contrapunctus I, and up to 0.88 with the room at 100 %.

## How a piece is played

A piece is not audio, and not MIDI. When *Play* is pressed, the page turns its
score into two arrays, and the instrument, in Faust, turns these into the
motion of a finger and of a bow:

```
score (text) ─┐                        ┌─ events: what happens, at which time ──────┐
              ├─ perform(), JavaScript ┤                                            ├─ engine ─ port ─ Faust program
gestures ─────┘                        └─ track: six curves, 100 frames per second ─┘  (host)          fire(), control(), strings
```

**1. The score** is a line of text (`PIECES` in the page, `QUARTETS` in
`scripts/page/pieces.js`), for instance `!.85 d5:6 !.95 e5:2~ | !.8 b4:6 r:2`:

| Token | Meaning |
| --- | --- |
| `d5:6` | a note and its length in sixteenths; a note without a length keeps the last one |
| `g3+d4+bb4` | a chord |
| `r:2`, `-:4` | a rest; the note goes on, towards the current dynamic |
| `!.85`, `=54`, `&.5` | the dynamic, the tempo, the amount of vibrato, from here on |
| `~` `^` `'` `>` `*` | after a note: slurred, with a slide, staccato, accented, plucked |
| `/2` | after a note: the string, from 0, the lowest |

**2. The events** are what the player decides. `perform()` writes them in one
array, seven numbers each: the time in seconds, the type, and five arguments.
The type `NOTE` does not have a length: the note lasts until the next one, or
until `LIFT`.

| Event | Arguments |
| --- | --- |
| 0 `NOTE` | pitch (MIDI, with a fraction), 0 a new stroke, 1 a slur or 2 the top of a rolled chord, time of the attack or of the slide (s), string or −1 (the model chooses), a second pitch on the next string or 0 |
| 1 `LIFT` | the bow leaves the string, in so many seconds |
| 2 `DYN` | dynamic to reach, time to reach it (s) |
| 3 `VIB` | depth and rate of the vibrato, relative to the two knobs |
| 4 `END` | end of the piece |
| 5 `PLUCK` | pitch, strength, string |

The score above, on the violin at 80 bpm, starts with these (the numbers are
rounded):

```
0.049  VIB   1.29  .966          the vibrato of a long note
0.049  DYN   .883  .006          its dynamic
0.049  NOTE  74.014  0  .11  -1  D5, new stroke, attack of 110 ms, any string
1.237  VIB   .508  1.037
1.237  DYN   1.056  .2
1.237  NOTE  76  1  .032  -1     E5, slurred, the finger moves in 32 ms
```

The times are not those of the score: `phrase()` gives each phrase a shape
(faster and louder in its middle), and each note takes a part of the timing and
of the accent of a recorded note. The voices of a quartet do not move their
times, to stay together.

**3. The track** is how the player does it, all along the notes: one frame of
six numbers every 10 ms, for the whole piece.

| Column | Curve | What `control()` does with it |
| --- | --- | --- |
| 0 | place of the finger: an offset in semitones, or the pitch itself (*Jupiter*) | moves the pitch of the note |
| 1 | vibrato, in cents | added to the pitch, × *Vibrato depth* / 20 |
| 2 | extent of this vibrato, in cents | used when *Vibrato rate* is not at 5.6 Hz: a vibrato at the rate of the knob, as wide as the recorded one |
| 3 | speed of the bow, 1 is ordinary | × *Bow velocity* × the dynamic of `DYN` |
| 4 | contact point, 1 is ordinary | × *Bow position* |
| 5 | force of the bow, 0 is ordinary | added to *Bow pressure* (.1 is 10 % of the knob) |

So the gestures do not replace the knobs, they move around them, and a knob
turned during a piece is heard. Where the curves come from depends on the
piece:

- *Jupiter* (`reenact()`): the curves measured on the violinist, as they are;
- the other pieces and quartets (`borrow()`): each note takes the curves of the
  recorded note that is the most like it in length, slur and pitch; the vibrato
  keeps its speed, the stroke of the bow stretches to the new length;
- the Air and Contrapunctus I (`replay()` in `scripts/page/takes.js`): curves
  made for each voice from the URMP recordings (see *The quartets* above). They
  are in `scripts/page/takes.json`, one byte per value, at fewer points (every
  40 ms for the speed, 80 ms for the force, 30 ms for the vibrato, 120 ms for the
  place of the finger) with cubic curves between them; the times of the notes
  are beside them;
- the studies marked `human: 0`: no track.

**4. To the instrument.** The page posts `{ params, events, track }` to the
AudioWorklet of the instrument: the values of the knobs and the two arrays, once, for
the whole piece. For a quartet, `quartet()` posts one such message to each
player, each with its own voice. The plugin sends the same arrays to its processor
(`makeScore`), which starts all the players in the same audio block
(`loadTogether`). The piece starts 60 ms later.

**5. The engine** (`web/cremona-engine.js`, `juce/Source/CremonaEngine.h`) keeps
the two arrays and gives the Faust program only what it needs now, through
ordinary controls, the *port* of `bw.bowedInstrumentHost_ui`:

- an event is written in one of eight slots (`ev<k> type, a, b, c, d, e`), then the
  counter `ev<k> n` of the slot goes up by one: this change is what
  triggers it. The engine cuts its audio block at the sample of each
  event, so the times are exact to the sample;
- the track goes through a ring of eight frames (`tr<j> <c>`, where frame *f* is
  in `j = f % 8`): the engine keeps there those around the present time;
- `playing` is 1 until the last event, and `human` is the *Human player* button.

**6. The Faust program** (`dsp/bowedstrings.lib`) has the rest, all of it at
audio time:

- `fire`, at the sample of the event, changes the state of the player: which string,
  which finger, up-bow or down-bow, which dynamic to go to;
- `violinControl`, every 16 samples, reads the track between its frames (a cubic
  curve for the vibrato, a line for the others), combines it with the knobs and
  the state, adds the small irregularities of the player, and gives each string
  its frequency, and the speed, the force and the contact point of the bow;
- the strings, at about 180 kHz, are bowed with these values.

With *Human player* off, the vibrato is the synthetic one of `VIB` and the two
knobs, the contact point and the force are those of the knobs, and the speed of the bow
is the mean of its curve; the events stay. The *Gestures* tab of the page draws the
result of step 6.

**The keyboard and MIDI** use the same path without a track: a key sends `DYN`,
`TREM` and `NOTE` events to the same slots at the start of the next audio block, and
the gestures are the synthetic ones. In `dsp/violin.dsp`, which has no host, the
program makes these events itself from its controls `key`, `gate` and `velocity`.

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
original's `control()`. **All cases pass**, 70 for the violin with the voices
of the second one, 54 for the viola and for the cello, 36 for the bass, which
has fewer pieces: the audio within −142 dB (the float32 buffers of both), the
telemetry within 6e-11, compared in double precision: in the original's own
Float32Array, the last bit of a sum can be more than 1e-6 of the shape of a
string that nobody plays. The check fails when the string shapes are read one
step off (19 of the 30 cases of the violin then).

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

**Fidelity** (`make juce-check`): the engine passes the cases of `make
web-check`, **all cases**, the same 70, 54, 54 and 36. It is compiled with
`-ffp-contract=off`: when the compiler fuses `start + t × fs` into one
operation, a note of the live *Jupiter* starts one sample away from the
original's, and the renders part there. `make juce-snapshot` plays the
processor through MIDI (legato, release, pizzicato, controllers, state, each
instrument at the ends of their keyboards, 22.05 to 192 kHz), then opens the
editor and works it through its own buttons and tabs, in both directions, with
a real-time audio thread; the button *Play* is also pressed with events of the
mouse, which `element.click()` does not replace. `auval` validates the AU.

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
| Quartet | none | twelve pieces for four instruments together, each at its place in the stereo image and in a room (*Space*), with its volume, and together in the concert view (web page and plugin) |
| Reverb at the start | 0 % | 12 % in the page and in the plugin, for who plays alone; 0 in the Faust programs |
| *Gestures* tab | none | the curves of what the player makes of five knobs, and the knobs that move with them (web page and plugin) |
| *Play* button | its text is written at every frame: WebKit makes no click of a press whose text is replaced before the release | written when it changes, so that every click counts in Safari and in the plugin on macOS |
| Speed | the JavaScript model, about 33× real time in Node, 31× in Chromium | about 17× real time in WebAssembly (Node and Chromium), 15× with faustprobe, 21× to 24× in the plugin |
| Compiler | | faust-rs only (`ondemand`) |
