# What is checked

The programs are compared with the original model, sample by sample, then checked as Faust programs. The
[README](../README.md#checked) has the figures in short; this page says what each check does, and what it found.

- [The instruments, against the original](#the-instruments-against-the-original)
- [The web page](#the-web-page)
- [The plugin](#the-plugin)
- [Robustness](#robustness)
- [Cost](#cost)

## The instruments, against the original

`make parity` runs `tests/parity.py`. `tests/render_ref.mjs` loads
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

## The web page

`make web-check` runs `tests/web_check.mjs`: the engine against the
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

## The plugin

`make juce-check`: the engine passes the cases of `make
web-check`, **all cases**, the same 70, 54, 54 and 36. It is compiled with
`-ffp-contract=off`: when the compiler fuses `start + t × fs` into one
operation, a note of the live *Jupiter* starts one sample away from the
original's, and the renders part there. `make juce-snapshot` plays the
processor through MIDI (legato, release, pizzicato, controllers, state, each
instrument at the ends of their keyboards, 22.05 to 192 kHz), then opens the
editor and works it through its own buttons and tabs, in both directions, with
a real-time audio thread; the button *Play* is also pressed with events of the
mouse, which `element.click()` does not replace. `auval` validates the AU.

## Robustness

`make check-robust` runs faustcheck 0.4 on the cases of `faustcheck.json`:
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

## Cost

`faustprobe --check all` (block sizes 1, 7 and 512, reset, a second
compilation) gives identical samples. Cost with faustprobe: 15× real time at
48 kHz, 5.8× at 192 kHz (a held note, double, Apple M5, one core).

**The plugin** runs at 21× to 24× real time at 48 kHz for a held note, telemetry included, about the same for each instrument (Apple M5, one
core).

**The web page** renders *Jupiter* at about 17× real time: [what this speed is made of](port.md#its-speed).
