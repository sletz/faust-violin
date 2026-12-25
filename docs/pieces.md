# The pieces, the gestures and the quartets

What the [web page](https://sletz.github.io/faust-violin/) and the plugin play, where the notes and the gestures come from, and the way
from a score to the bow.

- [The pieces of each instrument](#the-pieces-of-each-instrument)
- [The quartets](#the-quartets)
- [How a piece is played](#how-a-piece-is-played)
- [The Gestures tab](#the-gestures-tab)

## The pieces of each instrument

They are in `scripts/page/pieces.js`. The violin has those of the original. The viola and the cello have the first ten bars of the Prélude
of Bach's Suite No. 1, on the cello and an octave higher on the viola, and the
violin's pieces and studies, lower by a fifth or a twelfth, without the
Preludio. The bass has the *Ode to Joy* of Beethoven's ninth symphony, which
the cellos and basses play first, and the same pieces two octaves lower,
without the Chaconne and the chords, which strings tuned in fourths do not
reach. The gestures are those of the recorded violinist.

## The quartets

Twelve pieces are played by four instruments together, a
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

### Two quartets with measured gestures

The Air and Contrapunctus I do not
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

### The stage

`dsp/stage.dsp` gives each player its place in the stereo image,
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

### The room

The same program puts a room around the four, in the measure of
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

### The volumes

In the concert view, a slider under each player sets how much of
it is heard, its part of the room included: 0 to 150 %, 100 at the start, which
a double click gives back. They are for the quartets: who plays alone is heard
as it is, bit for bit. *Export WAV* follows them. The second violin has its
own. In the plugin they are the parameters *Quartet violin volume* to *Quartet
second violin volume*. Several players over 100 % can go over full scale: the
knob *Volume* lowers them all.

### How the programs are connected

Each instrument is a Faust program of its own
(`dsp/<instrument>_web.dsp`, twice the violin for a quartet), and the host
gives their stereo outputs to the five stereo inputs of `dsp/stage.dsp`, whose
output is what is heard. In the page they are AudioWorklet nodes, in the
plugin the engines and the class `Stage` of `CremonaEngine.h`, block by block.
`make stage-check` measures the places, the reflections and the reverberation
at 44.1, 48, 96 and 192 kHz. The angles, the room and the levels are choices
of this port, not measurements.

### The concert view

*Concert view* shows the players of a quartet side by side,
in the order of their places in the sound, with their names: the bow, the
fingers and the strings of each are moved by its own engine, in the page and in
the plugin. It is the 3D view of the original, with several instruments in one
room. Their sizes are between the real ones and equal ones: a violin beside a
cello would be half as long.

![The concert view](images/concert.jpg)

### The hall

There is one room at a time. Who plays alone has the hall of the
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

## The Gestures tab

Beside the live physics, the page has a tab that the original does not have: **Gestures**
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

![The Gestures tab](images/gestures.jpg)
