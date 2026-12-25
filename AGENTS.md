# Agent instructions for faust-violin

This repository ports Cremona (georgi/violin), a physically modelled solo
violin, to Faust: `dsp/bowedstrings.lib` is the model, a library, `dsp/violin.dsp` the product, and `web/` the original's
page with the port in its AudioWorklet (`dsp/violin_web.dsp`, the same
program with `web = 1`, compiled to WebAssembly). `dsp/viola.dsp`,
`dsp/cello.dsp` and `dsp/bass.dsp` are the same model with other constants, in tabs of the page and
of the plugin. `reference/` is the
original repository as it was at the commit of `reference/UPSTREAM_COMMIT`;
its model, the `<script type="text/plain" id="dsp">` element of
`reference/index.html`, is the reference the port is checked against, sample
for sample.

This file is the operational summary. `README.md` presents the port, with its
known differences with the original; `docs/port.md` explains the code,
`docs/pieces.md` the scores and the quartets, `docs/checks.md` the validation.

## Commands

```bash
make check        # compile dsp/ with faust-rs (double and single), the 10 knobs vs the page, tables and presets up to date
make check-lib    # the library: every public function documented, its Usage, Example and Test compiled and run (part of check)
make lib-doc      # docs/bowedstrings.md and tests/bowedstrings_tests.dsp, from the documentation of the library
make parity       # dsp/ (faustprobe, double) vs the original model in Node, 66 cases per instrument within -60 dB
make check-robust # faustcheck 0.4 or later (python3 -m pip install faustcheck): extremes, jumps, reinit, long, sr, precision
make takes URMP=DIR  # rewrite scripts/page/takes.json, the gestures of two quartets, from the URMP recordings
make tables       # rewrite dsp/*_tables.lib from reference/index.html
make presets      # rewrite presets/presets.json from reference/index.html
make web          # web/dsp/*.wasm (dsp/*_web.dsp) and web/index.html (from reference/index.html)
make web-check    # the web engine (web/cremona-engine.js + WASM) vs the original model in Node, 36 to 70 cases per instrument
make stage-check  # the places of a quartet (dsp/stage.dsp): levels, delays, a player alone unchanged; part of web-check
make web-serve    # serve the page on http://127.0.0.1:8090/web/ (PORT=...)
make cpp          # generated/<instrument>.cpp with faust-rs
make juce JUCE_DIR=~/JUCE   # AU, VST3 and standalone in juce/build
make juce-check   # the plugin's engine (juce/Source/CremonaEngine.h) vs the original model, the cases of web-check
make juce-snapshot JUCE_DIR=~/JUCE   # the plugin through MIDI and its editor in a window (macOS)
make help         # every target and variable
```

`faustcheck.json` lists the cases of `make check-robust`. `test-results/` and
`generated/` and `web/dsp/` are outputs, never committed.
`dsp/*_tables.lib`, `presets/presets.json` and `web/index.html` are
generated from the reference and committed; `make check` says when they are
out of date. Change the page through `scripts/gen_web.mjs`, not by hand; its
instrument tabs and its Gestures tab, which the original does not have, are in
`scripts/page/`.

The plugin's editor is this page plus the two scripts of `juce/page/`
(`scripts/gen_juce.mjs`). `juce/Source/CremonaEngine.h` and
`web/cremona-engine.js` are the same code in two languages: change them
together, then run `make web-check` and `make juce-check`. Compile the first
with `-ffp-contract=off`. The notes of the host in
`juce/Source/CremonaProcessor.cpp` follow the page's `noteOn`, `noteOff` and
`onMidi`. A change of `juce/` runs `make juce-check` and `make juce-snapshot`.
`.github/workflows/plugins.yml` builds the plugin on GitHub with pinned versions of
faust-rs, of the Faust libraries and headers: raise them when the port needs a newer one.

## Rules for the DSP

1. **The JavaScript model is the reference.** Every per-sample rule follows a
   method of `BowedString`, `Body`, `Hall` or `Violin` in
   `reference/index.html`, and the comment of each block names it. The knobs
   keep the names, ranges, defaults and units of the page's `CONTROLS`
   (`scripts/check_params.mjs` checks them); the note controls produce the
   events of the page's keyboard handlers, which `tests/render_ref.mjs`
   reproduces on the reference side.
2. **Float rounding is part of the port.** Keep the order of the operations
   of the original (the products of `tap()`, the sums in their order). Faust
   turns a division by a constant into a product by its inverse; where an
   exact quotient matters (a ratio truncated to an integer, as
   `fs / 48000` in the hall), divide by `opaque(constant)`. Library
   functions are welcome in the linear parts (body, hall, decimation), where
   another rounding stays at 1e-14; not in the loop of the strings, whose
   friction amplifies it. The hall uses `de.fdelay`, not `de.fdelay1`: the
   second is the same interpolation, but within 5e-6 of a whole delay it
   extrapolates from the next pair of samples (5e-9 in the hall's output).
3. **A change of `dsp/` runs `make check`, `make parity`,
   `make check-robust`, `make web-check` and `make juce-check`** before it is committed (a
   change of `web/` runs `make web-check`); report the counts in the
   commit message and update `docs/checks.md` and the README when they move. A deliberate
   departure from the original goes into the README's *Known differences*
   table, with what the original does and what the port does.
4. **Tolerances are not loosened to pass.** The −60 dB bound of
   `make parity` and `make web-check`, and the 1e-6 bound of the telemetry,
   are the tests (the port is at −225 dB); a case that fails is a
   bug of the port, of the test or of a compiler, to be found, not hidden.
5. **faustcheck baselines** (`tests/*-baseline.json`, none today) accept a
   deviation only with its reason, written by hand; never add or loosen an
   entry to silence a failure you caused, and remove an entry a fix makes
   unnecessary.
6. **faust-rs only.** The strings run in an `ondemand` with a count clock,
   which the C++ `faust` compiler does not have. What the strings read from
   the control state enters their `ondemand` as an input (the same value on
   every run of a sample); what they keep from one control tick to the next
   (the increments, the values set by `tune()`) is latched inside it.
7. **What runs at a tick is computed at a tick.** `control()` is
   `violinControl`, a function with all its inputs, in an `ondemand` on
   `_tick`: never compute per-tick values in the step and keep them with
   `select2(_tick, ...)` (WebAssembly evaluates both branches), and do not pass
   expressions into an `ondemand` expecting them to be computed inside it
   (faust-rs computes a shared one in every sample).
8. **Delay lines are read with a mask** (`W @ (j & (SIZE - 1))`, `SIZE` a
   power of two), as the original does (`& MASK`), not with `min`/`max`: the
   clamp cost a quarter of the WebAssembly build's time. In `INIT`, a state
   variable that starts at 0 is `_`; only the others go through `from(v)`.

9. **Where the state lives.** What only `control()` writes stays inside
   `violinControl`, with `_lag`, `_lagFrom` or a small recursion. What the
   events write too goes round the outer recursion. So does what the step
   computes from the output of a block (`cr`, `thud`, `band`): in a recursion
   of its own, it makes faust-rs emit the block once more, and the web build
   was 2.5 times slower. Time a change of this kind, the samples do not show it.
10. **Fields have names.** A block is `_named(n, f)`, its list is read through
   a record (`evState`, `ctlOut`, `stState`). The order of the outputs of
   `fire`, `violinControl` and `step`, of `INIT` and of the record must agree;
   the documentation of `bowedInstrumentHost_ui` lists the outputs that the page's engine reads.

11. **One model, several instruments.** `dsp/bowedstrings.lib` has no constant of
   the violin: what depends on the instrument is read in `ins`, the
   first parameter of its functions (`bw.cello`). An instrument other than the
   violin has no original: its reference is the original's text with the
   constants of `dsp/<instrument>.lib` and the body of `scripts/family.mjs`.
   After a change of either, run `make tables` and the checks. Compare the C++
   of `make cpp` before and after: the violin must not move. The README says
   that the constants of the others are estimates; do not present them as
   measurements. A new instrument goes into `scripts/family.mjs`, the
   `INSTRUMENTS` of the `Makefile`, `tests/parity.py` (`DSP`),
   `faustcheck.json`, `scripts/page/pieces.js`, `INSTRUMENT` in
   `juce/Source/CremonaEngine.h`, `juce/CMakeLists.txt` and
   `juce/tools/Snapshot.mm` (`low`), in the same order everywhere.
12. **The quartets** (`QUARTETS` in `scripts/page/pieces.js`) are pieces with
   `ensemble: true` and one voice in the list of each instrument that plays,
   so `make web-check` and `make juce-check` cover each voice. The second
   violin has no tab: its voices are pieces `<id>-2` of the violin, in a group
   that the list does not show, and its engine comes after those of the
   instruments (`second` in `scripts/page/instruments.js`, `NUM_PLAYERS` in
   the plugin). The page starts them in `quartet()`, the plugin in
   `loadTogether`, in one block. The `ensemble` lines of `PERFORMANCE` in
   `scripts/family.mjs` keep the voices together and in tune, the solos keep
   the original's gestures note for note; a change there is measured in cents,
   note by note. The places in the stereo image and the gain of the sum are in
   `dsp/stage.dsp` (`quartetStage` of the library), with the room around them (`space`) and the
   volume of each (`volume<p>`, 100 for who plays alone), for both. One room at a
   time: *Reverb* is for who plays alone, the hosts turn it down in a quartet (`inRoom` in the page,
   `takeParameters` in the plugin), never to 0; the order
   of `parts` in `QUARTETS` is that of the seats, from left to right. Its
   inputs follow `everyone` in the page and the engines of the plugin. Without
   a seat it must stay the identity, bit for bit (`make stage-check`). The
   concert view is `scripts/page/quartet.js`: a view without an instrument of
   its own, the room, draws those of the players; each needs the telemetry of
   its engine (`tel` of the player in the page, the number that ends each
   frame of `live.bin` in the plugin).
13. **The measured quartets.** The Air and Contrapunctus I play
   `scripts/page/takes.json`, which only `make takes URMP=<folder>` writes
   (`scripts/urmp/`, about 3 min; the recordings are not in the repository,
   never commit them). The notes stay those of the score in `pieces.js`:
   changing one of these scores asks for new takes. The friction amplifies
   the smallest change, so the takes are tuned as the page decodes them:
   after a change of `scripts/page/takes.js`, of the model's constants or of
   the encoding, make them again and measure the notes in cents.
14. **The model is a library**, `dsp/bowedstrings.lib` (prefix `bw`), and follows the
   conventions of the Faust libraries: a public function has a documentation
   block (description, `#### Usage`, `Where:`, `#### Test`) and a license line (`AGPL-3.0-only`),
   an internal one starts with `_`; the core has no user interface, its `_ui`
   variant has it. Say *faust-rs only* in the block of a function that uses `ondemand`:
   the others must compile with `faust` too. After a change of the library, `make lib-doc`,
   and see *Versions* below. A change that should not move the sound is
   checked on the C++ of `dsp/*.dsp` before and after, which must be the same
   but for the metadata.

## Versions

One version for the library, the instruments and the plugin (`scripts/version.py`,
part of `make check`; the page and the plugin show it under their title). For a release, when the user asks: a section in
`CHANGELOG.md`, `python3 scripts/version.py X.Y.Z`, `make web`, the checks, the commit, then the
tag `X.Y.Z` pushed: `plugins.yml` publishes the release.

## Git

- Commit only when the user asks; one commit per coherent change, with a
  subject in the style of the history.
- Name the files you stage, never `git add -A` or `git commit -a`.
- Push and publish (`make pages`, then `git push origin gh-pages`) only when
  the user asks. The repository is github.com/sletz/faust-violin, the page
  https://sletz.github.io/faust-violin/web/.
- `reference/` changes only when following an upstream update of
  georgi/violin, recorded in `reference/UPSTREAM_COMMIT`; then run
  `make tables presets check parity`.
- The whole is under the AGPL-3.0-only (`LICENSE`, `NOTICE`), the license of
  georgi/violin, from which the port derives: never announce another one, and keep
  the notice of its author. New code from elsewhere must be compatible with it.
