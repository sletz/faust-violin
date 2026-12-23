// ── The pieces of the other instruments (scripts/page/pieces.js) ──
// The violin's go down with the open strings, a fifth for the viola and a twelfth for the cello: each string then plays
// what the violin's string plays, chords included. The bass, tuned in fourths, plays them two octaves lower, without the chords.
const lower = (shift, how) => (id, key, more = {}) => { const p = PIECES.find(p => p.id === id); return { ...p, shift, ...(key && { note: `${p.note} Here ${key === true ? how : `in ${key}`}.` }), ...more }; };
const onCello = lower(-19, 'a twelfth lower'), onViola = lower(-7, 'a fifth lower'), onBass = lower(-24, 'two octaves lower');
const score = (id, ...changes) => changes.reduce((s, [from, to]) => { if (!s.includes(from)) throw new Error(`${id}: ${from}`); return s.replace(from, to); }, PIECES.find(p => p.id === id).score);
// Pitches and slurs of the ten bars checked against the Mutopia Project edition
const PRELUDE = { id: 'prelude', group: 'Repertoire', title: 'Prélude', by: 'J. S. Bach', note: 'Suite No. 1 for cello solo, the first ten bars and a closing chord.', bpm: 66, phrase: 32, start: .8, lead: .2, vib: .35, release: .4,
  score: `${rep('!1 g2:1 !.85 d3~ b3~ a3 b3 d3 b3 d3', 2)} | ${rep('!1 g2 !.87 e3~ c4~ b3 c4 e3 c4 e3', 2)} | ${rep('!1.05 g2 !.9 f#3~ c4~ b3 c4 f#3 c4 f#3', 2)}
    | !1 g2 !.87 g3~ b3~ a3 b3 g3 b3 g3 !1 g2 !.87 g3~ b3~ a3 b3 g3 b3 f#3 | !1 g2 !.87 e3~ b3~ a3 b3 g3 f#3 g3 e3 g3 f#3 g3 b2 d3 c#3 b2
    | ${rep('!1.05 c#3 !.92 g3~ a3~ g3 a3 g3 a3 g3', 2)} | !1.1 f#3 !1 a3~ d4~ c#4 d4 a3 g3 a3 f#3 a3 g3 a3 d3 f#3 e3 d3
    | ${rep('!1.05 e2 !.9 b2~ g3~ f#3 g3 b2 g3 b2', 2)} | !1.05 e2 !.95 c#3~ d3~ e3 d3 c#3 b2 a2 g3 f#3~ e3~ d4 c#4 b3 a3 g3
    | =62 !1.05 f#3 e3~ d3~ d4 a3 d4 f#3 a3 =54 !.95 d3 e3~ f#3~ a3 =46 g3 f#3 e3 d3 | !1.15 g2+b3+g4:12` };
// The quartet: one voice for each instrument, played together (quartet() in instruments.js). ensemble: the voices keep one
// tempo, without the timing of the human player, which each would take its own way. Notes of the Mutopia Project edition
// (Mutopia-2016/07/21-693, CC0, after Breitkopf & Härtel, 1885), all 78 bars at sounding pitch; the dynamics, the slurs of two
// notes and the slowing down of the last three bars are added here, and the bass changes its bow in the long D of the end.
const FUGUE = {
  violin: `r:64 | !1.05 a4:8 d5 | c5 a4 | g#4 a4:4 b4 | c5:10 d5:2 c5 bb4~ | !0.82 a4 d4 d5:8 c#5:4 | d5:2 a4 c5:6 a4:2 bb4:6 | e4:2 a4:14 | c5:4 b4:2 c5:10 | d4:2 c5:6 a4:2 b4:8 |
    a4:2 g#4~ a4:8 | b4 c5:4 d5 | g4:2 bb4 a4:6 bb4:2 a4 g4:4 | e4:2 f4 d4 bb4:10 | g4:2 a4:4 d5:10 | b4:2 c5:4 f5:10 | d5:2 e5:4 a4 d5:6 | b4:2 c5:4 f4 bb4 | a4:8 d4:4
    g4:6 | e4:2 f4 d5 e4:10 | d4:2 a4:8 g4:4 | a4:8 r | r:48 | !1.05 a4:8 e5 | c5 a4 | g#4 a4:4 b4 | c5:10 d5:2 c5 bb4~ | !0.82 a4:4 r r a4:6 | c5:2 bb4 a4~ bb4 a4~ g4
    f#4~ | g4:6 bb4:2 e4:6 f#4:2 | g4:6 e4:2 c#4:6 a4:2 | d4:6 f4:2 e4:6 c5:2 | f4:6 a4:2 g4:6 e5:2 | a4:6 c5:2 b4:6 g5:2 | c#5:8 d5:4 e5:6 | c#5:2 d5:10 e5:2 | f5 e5~
    g5:6 f5:2 e5 d5~ | c#5 a4 d5:6 b4:2 c5:8 | bb4:4 a4 r | r:64 | !1.05 e5:8 a5 | f5 d5 | c#5 d5:4 e5 | f5:10 g5:2 f5 e5~ | !0.82 d5:6 e5:2 c#5:4 d5:2 f5 | bb4:10 bb4:2
    a4 g4~ | f4:8 bb4 | a4:12 e5:6 | c#5:2 d5 e5~ f5 d5 g5:6 | e5:2 a5 g5~ f5 e5~ d5 c#5~ | d5 c5~ bb4 a4~ g4:10 | !0.85 e4:2 f4 d4 a4:10 | !0.88 f#4:2 g4 bb4 c5:10 |
    !0.91 a4:2 bb4 d5 eb5:4 d5 | !0.94 c#5 a5:6 d5:2 g5:6 | !0.97 c#5:2 f5:6 d5:2 e5:6 | !1 c#5:2 d5:6 b4:2 c5:8 | !1.03 bb4:4 a4:6 a4:2 | !1.06 d5 f5 e5 g5 f5 e5~ d5:6 |
    !1.09 f5:4 e5:2 f5 d5 e5:6 | !1.12 d5:2 c5 b4~ c5:6 a5:2 | !1.15 g5 f#5~ g5 bb5 c#5:4 r | r:8 !1.2 d5:4 r | r:8 d5:18 | !1.1 b4:2 c#5:4 | d5:6 c5:2 bb4:6 a4:2 | d4:8
    r:2 g4 a4 c5:4 | bb4:2 c5 eb5:4.035 d5:2.105 f#5:2.175 a5:4.56 | g5:1.184 a5:1.201~ bb5:2.455 c#5:2.525 d5:43.76`,
  viola: `!1.05 d4:8 a4 | f4 d4 | c#4 d4:4 e4 | f4:10 g4:2 f4 e4~ | !0.82 d4:4 e4 f4 g4 | a4 a3:2 b3~ c4 a3 f4:6 | b3:2 e4:6 f4:2 e4 d4~ | e4:4 f#4 g4:12 | f4:4 e4:8 | d4:6 e4:2
    f4:6 d4:2 | g4:6 g4:2 f4 e4~ d4 c#4~ | d4:4 g4:8 c4:4 | f4:6 e4:2 f4:6 g#3:2 | e4:12 d4:2 c4~ | d4 f4 e4 d4~ c4:4 r | r:112 | !1.05 d4:8 a4 | f4 d4 | c#4 d4:4 e4 |
    f4:10 g4:2 f4 e4~ | !0.82 d4:4 g4:6 e4:2 f4:4 | e4 a4:6 f#4:2 g4:4 | f#4:6 d5:2 g#4:8 | a4:4 r:2 a3 c4:4 a3 | d4 f4 e4 d4 | c4 a4:8 d4:4 | e4 a4:6 g4:2 f4 e4~ | d4:18
    | d4:2 g4:6 g4:2 c4:6 | a3:2 bb3:4 a3:10 | f3:2 g3:4 c4:10 | a3:2 b3:4 e4:10 | c#4:2 d4:4 g4:10 | a4:2 bb4:4 a4:18 | f4:2 g4:4 | a4:6 bb4:2 a4:4 g4:8 | f4:2 d4 a4:6
    g4:2 | f#4 d4 g4:6 e4:2 f4:6 | d4:2 g4:6 e4:2 a4:6 | f4:2 bb4:6 g4:2 a4:6 | f4:2 g4:8 f4:2 d4 | a4:8 d5:10 | c#5:2 b4 c#5~ d5 a4 e5:6 | a4:2 d5:4 r:2 f4 bb4:6 | e4:2
    a4:6 g4:2 f4 e4~ | d4 a4 d5 b4 g4 e4 c5:8 | bb4:4 a4:8 | g4:6 f4:2 e4:12 | d4:2 c#4~ d4:4 g4:10 | f4:2 e4:6 e4:2 | a4:12 g4:2 bb4 | a4:10 g4:2 f4 e4~ | d4:12 e4:4 |
    !0.85 a3 r r eb4 | !0.88 d4:8 r:4 f#4 | !0.91 g4:2 f#4~ g4:4 r bb4:6 | !0.94 a4:2 f5 d5 b4:4 e5:2 c#5 | !0.97 a4:4 d5:2 a4 bb4:6 g4:2 | !1 a4:6 f4:2 e4:6 g4:2 | !1.03
    f#4 d4 g4:6 e4:2 f4:6 | !1.06 d5:2 c5:10 c5:2 | !1.09 bb4 a4~ g#4:4 a4:6 e4:2 | !1.12 a4:4 g4:10 c5:2 | !1.15 a4:4 g4:8 r:4 | r:8 !1.2 a4:4 r | r:8 b4 | !1.1 a4:14
    g4:2 | f#4 g4~ a4:6 g4:2 c5:6 | f#4:2 g4 bb4 eb4:8 | d4:4 a3 bb3:4.14 c4:4.42 | d4:4.7 g3:7.575 bb4:2.665 a4:2.735 g4:5.68 | !1 f#4:2.945 e4:3.015 g4:3.085 f#4:21.04`,
  cello: `r:192 | !1.05 a3:8 d4 | c4 a3 | g#3 a3:4 b3 | c4:10 d4:2 c4 bb3~ | !0.82 a3:10 f3:2 g3:4 | c4:10 a3:2 b3:4 | e4:10 c#4:2 d4:4 | g4:10 e4:2 f4:4 | e4:6 a4:2 d4:6 e4:2 |
    c#4:4 d4:2 a3 b3:6 c#4:2 | d4:4 a3:20 | bb3:8 | r:2 e3 a3:6 bb3:2 a3 g3~ | a3:4 b3 c4:10 | a3:2 bb3:4 a3 d4:6 | b3:2 c4:4 b3 e4:6 | a3:2 d4:6 d4:2 c4 b3~ | c4 d4~
    e4:6 e4:2 d4 c4~ | b3:8 c4:4 g#3 | a3:2 g3~ f#3 e3~ f#3:4 g3:6 | g3:2 f3 e3~ f3 e3~ d3 c#3~ | d3:4 r r:8 | r:80 | !1.05 e3:8 a3 | f3 d3 | c#3 d3:4 e3 | f3:10 g3:2 f3
    e3~ | !0.82 d3:12 a3:2 f3 | bb3:6 g3:2 c4:6 a3:2 | d4:4 g3 c4 f3 | bb3 e3 a3:8 | e3:4 a3:6 g#3:2 f#3 g#3~ | a3:6 g3:2 f3 e3~ d3 c#3~ | d3:4 f3:2 d3 bb3:4 g3:2 e3 |
    a3:6 f4:2 b3:4 c#4 | d4 b3:2 g3 c4:4 a3:2 f3 | bb3 d4 g4:6 e4:2 f4:6 | f4:2 e4 d4~ c#4:8 | d4:2 c4~ bb3 a3~ g3 a3~ bb3 c4~ | d4 a3 d4:6 b3:2 c#4:6 | e4:2 a3 c#4 d4:4
    bb3:2 g3 | e3:8 f3:4 g3 | a3:8 b3:4 c#4 | !0.85 d4 r r f#3 | !0.88 g3:2 a3~ bb3:4 r c4 | !0.91 d4:8 r:2 g3:4 f3:2 | !0.94 e3:4 r r:8 | r:4 !0.97 f3:2 d3 g3:6 c#3:2 |
    !1 f3:6 d3:2 a3:8 | !1.03 d3:4 d4:8 a3:2 f3 | !1.06 bb3:10 g#3:2 a3:4 | !1.09 d4:10 b3:2 c4:4 | !1.12 f4:10 d4:2 eb4:4 | !1.15 d4:8 e4:4 r | r:8 !1.2 f4:4 r | r:8
    f4:12 | !1.1 e4:2 d4~ e4:4 r | a3:8 d4 | bb3 g3 | f#3 g3:4.14 a3:4.42 | bb3:12.275 d4:2.665 c4:2.735 bb3:2.805~ | !1 a3:32.96`,
  bass: `r:128 | !1.05 d3:8 a3 | f3 d3 | c#3 d3:4 e3 | f3:10 g3:2 f3 e3~ | !0.82 d3:8 r | r:4 a2:2 b2~ c3 a2 f3:6 | b2:2 e3:6 f3:2 e3 d3~ | e3 g3 f#3 a3 g3:8 | d3:12 e3:2 d3~ |
    e3:4 f3:2 e3~ f#3:4 g3:2 f#3~ | g#3:4 a3:2 g#3~ a3:4 bb3:2 a3~ | b3:4 c4:2 b3~ c#4:4 d4:2 g#3 | a3:10 f3:2 g3:6 | e3:2 f3:6 d3:2 e3:4 | d3:10 b2:2 c#3:4 | d3:6 c3:2
    bb2:8 | a2:6 g2:2 f2 g2~ f2 e2~ | d2 f2 e2 d2~ a2:6 f2:2 | bb2:6 g2:2 d3:6 f3:2 | a3:6 a2:2 e2:4 r | r:8 e3 | a3 f3:10 | f3:2 e3 d3~ c3 d3~ c3 b2~ | !1.05 a2:8 d3 |
    c#3 a2 | f#2 g2:4 a2 | bb2:10 c3:2 bb2 a2~ | !0.82 g2:10 e2:2 f2:4 | bb2:10 g2:2 a2:4 | d3:10 b2:2 c3:4 | f3:10 d3:2 e3:4 | a2:6 g3:2 f3 e3~ d3 c#3~ | d3:6 f2:2 bb2:8
    | a2:22 | bb2:2 a2 g2~ a2:4 | bb2:6 g2:2 d3:12 | e3:8 f3:10 | d3:2 e3:6 c#3:2 | d3:6 b2:2 c#3 a2 d3:6 | c3:2 b2 a2~ b2:8 | a2:4 r r:8 | r:96 | !1.05 d3:8 a3 | f3 d3 |
    c#3 d3:4 e3 | f3:10 g3:2 f3 e3~ | !0.85 d3:10 eb3:2 d3 c3~ | !0.88 bb2:10 c3:2 bb2 a2~ | !0.91 g2:12 g2:4 | !0.94 a2:16 | !0.97 a2 | !1 a2:12 a2:4 | !1.03 bb2:6 g2:2
    d3:10 | !1.06 bb2:2 c3:4 f3:10 | !1.09 d3:2 e3:4 a3:10 | !1.12 f3:2 g3:4 c4:10 | !1.15 a3:2 bb3:8 r:4 | r:8 !1.2 a3:4 r | r:8 g#3 | !1.1 a3:12 a2:4 | d3:16 | d3 |
    d3:16.56 | d3:20.48 | !1 d3:32.96` };
// Contrapunctus IX: the edition of the same project, Mutopia-2006/04/18-740 (CC0, after Breitkopf & Härtel, 1885), all 130 bars, without the three
// ornaments; the dynamics bring out the theme of the first one, in long notes, each time it comes in, and /2
// keeps an octave of the bass on the string of the note before, where it speaks better.
const FUGUE9 = {
  violin: `r:112 | | | | | | | r:4 !0.92 a4 a5:12 | g#5:2 f#5~ e5 d5~ c5 b4~ | a4 g#4~ a4 b4~ c5 a4 b4 c5~ | d5 c#5~ d5 e5~ f5 d5 e5 f5~ | f5:4 e5~ r:2 e5 d5 e5~ | f5 a5 g5 f5~
    g5 f5~ e5 d5~ | c5 f5 e5 d5~ e5 d5~ c5 bb4~ | !0.8 a4 d5 c5 bb4~ c5 bb4~ a4 g#4~ | a4:4 e5 c#5:8 | d5 r:4 c5:8 | bb4:2 d5~ g5:4 e5 | c#5:8 r:4 c#5 | d5 f5 e5:1
    f5~ g5:2~ bb4:4 | a4 d5 c#5:1 d5~ e5:2~ g4:4 | f4:8 r:4 c5 | b4:8 r:4 g#4 | a4:32 | | b4:2 c5~ d5 b4 c5:16 | bb4:8 | a4 g4 | f4:2 a4 g4 f4~ g4 f4~ e4 d4~ | g4
    bb4 a4 g4~ a4 g4~ f4 e4~ | a4:4 c5 f5:16 | e5 | d5 | c#5:8 | !1.06 d5:16 | a5 | f5 | d5 | c#5 | d5:8 e5 | f5:20 | g5:4 f5 e5 | !0.8 d5:18 | d5:2 c5 bb4~ c5 bb4~
    a4 g4~ | a4 c6 bb5 a5~ bb5 a5~ g5 f5~ | e5 f5~ g5:4 r g5 | g5 f5~ r:2 c5 bb4 c5~ | a4:4 d5 c5 b4 | c5 bb4:2 a4~ bb4:8 | a4:4 f5 d5:10 | c5:2 bb4 a4~ bb4 a4~ g4
    f4~ | e4 f4~ g4 a4~ bb4:10 | a4:2 b4 c5~ d5:10 | c5:2 d5 e5~ f5:10 | f5:2 e5 d5~ e5 d5~ c5 b4~ | c5 d5~ c5 bb4~ c5 bb4~ a4 g4~ | a4:4 c#5 d5 e5 | a4:2 bb4~ a4
    g4~ a4 g4~ f4 e4~ | f4 c5 bb4 a4~ bb4 a4~ g4 f4~ | e4:4 e5 r:2 e5 d5 c#5~ | d5:4 a4 d5 c5 | bb4 a4 g4 f4 | e4:2 d4~ e4 f4~ g4 e4 a4:6 | f4:2 bb4:6 g4:2 c5 bb4~ |
    a4 d5 c5 bb4~ c5 a4 c5:6 | d5:2 c5 bb4~ c5 bb4~ a4 g4~ | f4:18 | a4:2 g4 f4~ g4 f4~ e4 d4~ | e4:18 | g5:2 f5 e5~ f5 e5~ d5 c5~ | d5:18 | f5:2 e5 d5~ e5 d5~ c5
    b4~ | c5 e5 d5 c5~ d5 c5~ b4 a4~ | b4:4 r r:8 | r:4 e4 e5:12 | eb5:4 r eb5 | e5:2 f5~ e5 d5~ e5 d5~ c5 b4~ | c5:4 a5 d5 f5:6 | e5:2 d5 c5~ d5 c5~ b4 a4~ | g#4:8
    a4:4 b4 | c5:20 | a4:4 d5 c5 | b4:20 | g4:4 c5 bb4 | a4:16 | e5 | c5:2 a5 g5 f5~ g5 f5~ e5 d5~ | c#5 e5 d5 c#5~ d5 c#5~ b4 a4~ | d5:4 a4 a5:12 | g5:2 f5~ e5 d5~
    c#5 b4~ | a4 g4~ a4 b4~ c5 a4 b4 c#5~ | d5 c#5~ d5 e5~ f5 d5 e5 f5~ | f5:4 e5~ r:2 e5 d5 e5~ | f5 a5 g5 f5~ g5 f5~ e5 d5~ | c5 f5 e5 d5~ e5 d5~ c5 bb4~ | a4 d5
    c5 bb4~ c5 bb4~ a4 g4~ | f4 bb4 a4 g4~ a4 g4~ f4 e4~ | d4:18 | d5:2 c5 bb4~ c5 bb4~ a4 g4~ | a4:4 r r:8 | r bb4:12 | b4:4 c5 c#5 | r:2 d5 c5 bb4~ c5:4 d5 | bb4
    g5:8 f5:2 eb5~ | d5:4 eb5 f5 r | r:96 | | | | | | r:2 d4 e4 f#4~ g4 f#4~ g4 a4~ | bb4 g4 a4 b4~ c5 b4~ c5 d5~ | eb5:4 d5 c5 bb4 | a4:2 g4~ a4 bb4~ c5 a4 b4 c#5~
    | d5:4 g4:8 f4:6 | e4:2 d4:8 g4:6 | bb4:2 a4 g4~ a4 g4~ f4 e4~ | !0.86 f4 e4~ f4 a4 g4 f4~ e4 d4~ | e4:8 r:4 c#5 | d5:10 c5:2 bb4 a4~ | g4:32 | | f4:8 r:4 bb4 |
    a4:8 r:4 c#5 | d5:2 c5~ bb4 a4~ bb4 a4~ g4 f#4~ | g4:18.029 | !1 bb4:2.088 a4:2.146 g4:2.204~ a4:2.262 g4:2.321~ f4:2.379 e4:2.438~ | f4:7.662 g4:2.671 e4:8.363
    d4:2.904 | d4:33.333`,
  viola: `r:4 !0.92 d4 d5:12 | c#5:2 b4~ a4 g4~ f4 e4~ | d4 c#4~ d4 e4~ f4 d4 e4 f4~ | g4 f#4~ g4 a4~ bb4 g4 a4 bb4~ | bb4:4 a4~ r:2 a4 g4 a4~ | bb4 d5 c5 bb4~ c5 bb4~ a4 g4~
    | f4 bb4 a4 g4~ a4 g4~ f4 e4~ | !0.8 d4 g4 f4 e4~ f4 e4~ d4 c4~ | b3:4 e4 g#4 e4 | c4:2 d4~ c4 b3~ a3:4 g4 | f4:2 g4~ f4 e4~ d4:4 d5 | g#4 a4:2 b4~ c5:4 b4 |
    a4:8 r:4 g#4 | a4:8 r:4 e4 | f4:8 r:4 f4 | e4:8 r:4 g4:8 | f4:2 g4~ a4:8 | d4 r:4 g4 | e4 f4:2 g4~ f4:4 e4 | d4 r r e4 | f4 r r c#4 | d4:8 r:4 e4 | f4 d4 r:2 f4
    e4 d4~ | c4 b3~ c4 d4~ e4 c4 d4 e4~ | f4:4 r r:8 | r:80 | | | | | r:8 r:4 a4 | bb4:2 d5 c5 bb4~ c5 bb4~ a4 g4~ | f4 a4 g4 f4~ g4 f4~ e4 d4~ | e4 bb4 a4 g4~ a4
    g4~ f4 e4~ | d4 c5 bb4 a4~ g4 f4~ e4 g4 | f4:4 e4 r c#5 | d5 a4 d5 c5:8 | bb4:2 a4~ g4:4 f4 | e4 f4:2 g4~ f4:4 e4 | d4 g4:8 bb4:4 | a4 c5 f4 a4:2 g4~ | a4 e5 d5
    c#5~ d5 c5~ bb4 a4~ | bb4:4 c5 bb4 a4 | g4:8 r | r:4 c4 c5:12 | bb4:2 a4~ g4 f4~ e4 d4~ | c4 bb3~ c4 d4~ e4 c4 d4 e4~ | f4 e4~ f4 g4~ a4 f4 g4 a4~ | a4:4 g4~ r:2
    g4 f4 g4~ | a4 c5 bb4 a4~ bb4 a4~ g4 f4~ | e4 a4 g4 f4~ g4 f4~ e4 d4~ | c4:8 r:2 c4 d4 e4~ | f4:10 e4:2 f#4 g#4~ | a4:10 g4:2 a4 b4~ | c5:4 e4 f#4 g#4 | a4 c4 d4
    e4 | f4 g4 f4 c#4 | c#4 d4~ r:8 | !1.06 d4:16 | a4 | f4 | d4 | c#4 | d4:8 e4 | f4:20 | g4:4 f4 e4 | !0.8 d4:2 e4~ d4 c#4~ d4 c4~ b3 a3~ | b3:18 | d4:2 c4 b3~ c4
    b3~ a3 g#3~ | a3:4 r r:8 | r:2 c5 b4 a4~ b4 a4~ g#4 f#4~ | g#4:4 r r:8 | r:4 e4 e5:12 | d5:2 c5~ b4 a4~ g#4 f#4~ | e4 d4~ e4 f#4~ g#4 e4 f#4 g#4~ | a4 g#4~ a4
    b4~ c5 a4 b4 c5~ | c5:4 b4~ r:2 b4 a4 b4~ | c5 e5 d5 c5~ d5 c5~ b4 a4~ | g4 c5 b4 a4~ b4 a4~ g#4 f#4~ | e4:4 f4~ e4:12 | e4:4 a4 g4 | f#4 r r:8 | r:4 d4 g4 f4 |
    e4 r r:8 | r:2 e5 d5 c5~ d5 c5~ b4 a4~ | b4 c5~ b4 a4~ b4 a4~ g#4 f#4~ | e4:16 | a4:20 | d5:2 e5~ f5:4 e5:2 d5~ | e5:4 r r:8 | r r:2 c4 d4 e4~ | f4:4 r r:2 f4 g4
    a4~ | bb4 a4~ g4 bb4 a4:12 | bb4:8 c5:2 bb4~ | a4:4 f4 g4 e4 | f4 r r c#4 | d4 r r:8 | r:16 | r:4 d4 d5:12 | c5:2 bb4~ a4 g4~ f#4 e4~ | d4 c#4~ d4 e4~ f#4 d4 e4
    f#4~ | g4 f#4~ g4 a4~ bb4 g4 a4 bb4~ | bb4:4 a4~ r:2 a4 g4 a4~ | bb4 d5 c5 bb4~ c5 bb4~ a4 g4~ | f4 bb4 g#4 g4~ g#4 g4~ f4 eb4~ | d4:8 eb4:4 f4 | bb3 b3 c4 d4 |
    eb4:18 | g4:2 f4 eb4~ f4 eb4~ d4 c4~ | a4:18 | bb4:2 a4 g4~ bb4 a4~ g4 f#4~ | g4:4 r r:8 | r:16 | r:2 b3 c4 d4~ eb4 c4 d4 e4~ | f4:24 | e4:8 | d4:6 c4:2 bb3:8 |
    a3:4 r r:8 | !1.06 d4:16 | a4 | f4 | d4 | c#4 | d4:8 e4 | f4:20 | g4:4 f4 eb4 | !0.86 d4:8 r:4 d4 | !1 e4:4.117 c#4:4.35 d4:19.733 | c#4:11.267 | a3:33.333`,
  cello: `r:336 | | | | | | | | | | | | | | | | | | | | | r:4 !0.92 a3 a4:12 | g#4:2 f#4~ e4 d4~ c4 b3~ | a3 g#3~ a3 b3~ c4 a3 b3 c4~ | d4 c#4~ d4 e4~ f4 d4 e4 f4~ | f4:4 e4~
    r:2 e4 d4 e4~ | f4 a4 g4 f4~ g4 f4~ e4 d4~ | c4 f4 e4 d4~ e4 d4~ c#4 b3~ | !0.8 a3:4 bb3:2 a3~ bb3:12 | c4:2 bb3~ c4:12 | r:4 r:8 | r:48 | | | r:4 d3 d4:12 |
    c#4:2 b3~ a3 g3~ f3 e3~ | d3 c#3~ d3 e3~ f3 d3 e3 f3~ | g3 f#3~ g3 a3~ bb3 g3 a3 bb3~ | bb3:4 a3~ r:2 a3 g3 a3~ | bb3 d4 c4 bb3~ c4 bb3~ a3 g3~ | f3 bb3 a3 g3~
    a3 g3~ f3 e3~ | d3:8 r:2 d3 e3 f3~ | g3 a3~ g3 f3~ g3 f3~ e3 d3~ | e3 f3~ e3 d3~ e3 c3 d3 e3~ | !1.06 f3:16 | c4 | a3 | f3 | e3 | f3:8 g3 | a3:20 | bb3:4 a3 g3 |
    !0.8 f3 d4 c4 b3 | a3 f4 e4 d4 | c4:8 b3 | a3 g3 | f3:2 bb3 a3 g3~ a3 g3~ f3 e3~ | f3 g3~ f3 e3~ f3 e3~ d3 c#3~ | d3:8 r | r:208 | | | | | | | | | | | | | !1.06
    a3:16 | e4 | c4 | a3 | g#3 | a3:8 b3 | c4:20 | e4:4 c4 b3 | !0.8 a3:2 g#3~ a3 b3~ c4 a3 b3 c4~ | d4 c#4~ d4 e4~ f#4 d4 e4 f#4~ | g3 f#3~ g3 a3~ b3 g3 a3 b3~ | c4
    b3~ c4 d4~ e4 c4 d4 e4~ | f3:4 e3 f#3 d3 | g3 f#3 g#3 e3 | a3 bb3:2 a3~ bb3:4 g3:6 | g4:2 f4 e4~ f4 e4~ d4 c#4~ | d4 e3 f3 g3~ a3 g3~ a3 b3~ | c#4 b3~ c#4 d4~
    c#4 d4~ e4:8 | d4:4 a3:12 | f3:4 bb3 d4 | g3 bb3 e3:2 g3 f3 e3~ | d3:4 r r:8 | r:4 a3 bb3:8 | c4:4 r r g3 | a3 e3 f3 a3 | bb3:2 c4~ bb3 a3~ bb3 a3~ g3 f#3~ |
    !1.06 g3:16 | d4 | bb3 | g3 | f#3 | g3:8 a3 | bb3:20 | c4:4 bb3 g#3 | !0.8 g3:20 | g3:4 a3 bb3 | c4:18 | eb4:2 d4 c4~ d4 c4~ bb3 a3~ | bb3:8 c4:4 a3 | bb3 c4 bb3
    a3 | g3:8 a3:4 b3 | c4 r r:8 | r:16 | r:2 c4 bb3 a3~ g3 bb3 a3 g3~ | f3:4 r r:8 | r:16 | r:4 !0.86 d3 d4:12 | c#4:2 b3~ a3 g3~ f3 e3~ | d3 c#3~ d3 e3~ f3 d3 e3
    f3~ | g3 f#3~ g3 a3~ bb3 g3 a3 bb3~ | bb3:4 a3~ r:2 a3 g3 a3~ | bb3 d4 c4 bb3~ c4 bb3~ a3 g3~ | f3 bb3 a3 g3~ a3 g3~ f3 e3~ | d3:8 r:4 a3 | bb3:8 r:4 bb3 | !1
    c#3:4.117 g3:4.35 f3:4.583 bb3:4.817 | a3:15.85 g3:5.75 | f#3:33.333`,
  bass: `r:224 | | | | | | | | | | | | | | r:4 !0.92 d3 d4:12 | c#4:2 b3~ a3 g3~ f3 e3~ | d3 c#3~ d3 e3~ f3 d3 e3 f3~ | g3 f#3~ g3 a3~ bb3 g3 a3 bb3~ | bb3:4 a3~ r:2 a3 g3
    a3~ | bb3 d4 c4 bb3~ c4 bb3~ a3 g3~ | f3 bb3 a3 g3~ a3 g3~ f3 e3~ | !0.8 d3 g3 f3 e3~ f3 e3~ d3 c3~ | d3:4 b2 e3:8 | a2 r | r:2 g3 f3 e3~ d3 c3~ b2 a2~ | g#2:6
    f#2:1 g#2 a2:2 g2~ f2 e2~ | d2:4 d3/2 e3 c3 | f3 b2 c#3 a2 | d3:8 r:4 d3 | e3:8 r:4 c3 | f3:2 a3 g3 f3~ g3 f3~ e3 d3~ | g3 bb3 a3 g3~ a3 g3~ f3 e3~ | a3:8 r:4 bb3
    | g3 e3 a3 a2 | bb2 f3 bb3:8 | a3 r | r:352 | | | | | | | | | | | | | | | | | | | | | | r:4 d2 d3:12 | c#3:2 b2~ a2 g2~ f2 e2~ | d2 c#2~ d2 e2~ f2 d2 e2 f2~ | g2
    f#2~ g2 a2~ bb2 g2 a2 bb2~ | bb2:4 a2~ r:2 a2 g2 a2~ | bb2 d3 c3 bb2~ c3 bb2~ a2 g2~ | f2 bb2 a2 g2~ a2 g2~ f2 e2~ | d2:8 r | r:4 d2 e2 f2 | g2 g3 e3 g3 | c3 c2
    d2 e2 | f2 a3 d3 f3 | b2 d3 g#2 b2 | e2 e3 f#3 g#3 | a3:18 | g#3:2 a3 f#3 g#3:4 b3 | b3 a3~ r e3 | f3:16 | e3 | r:32 | | r:2 d3 c3 b2~ c3 b2~ a2 g#2~ | a2:4 r
    r:8 | r:112 | | | | | | | !1.06 d3:16 | a3 | f3 | d3 | c#3 | d3:8 e3 | f3:20 | g3:4 f3 e3 | !0.8 d3:18 | eb3:2 d3 c3~ d3 c3~ bb2 a2~ | bb2:8 r:4 bb3 | f#3 a3 f#3
    d3 | g3:8 d3 | eb3:4 f3 e3 eb3 | d3:8 r:2 c3 bb2 a2~ | g2:4 r r:8 | r:4 eb3 d3 g3 | f3:2 g#3 g3 f3~ g3 f3~ eb3 d3~ | eb3 f3~ eb3 d3~ eb3 d3~ c3 b2~ | c3 d3~ c3
    bb2~ c3 bb2~ a2 g2~ | a2 bb2~ a2 g2~ a2 g2~ f#2 e2~ | f#2:8 r:4 f#3 | g3 eb3 c3 d3 | g2 r r:8 | r:4 f3 eb3 d3 | c3 r r:8 | r:2 e3 f3 g3~ a3 f3 g3 a3~ | bb3:4 r
    r:8 | r:2 g3 f3 e3~ d3 f3 e3 d3~ | c#3:4 e3 c#3 a2 | !0.86 d3 c3 bb2:8 | a2 r:4 a2 | bb2:24 | r:2 e3 f3 g3~ | a2 e3 a3 g3~ f3:4 e3 | d3:8 r:4 c#3 | d3:8 r:4 a2 |
    bb2:8 r:4 c3 | bb2:2 c3~ bb2 a2~ bb2 a2~ g2 f2~ | !1 e2:4.117 e3:4.35 f3:4.583 g3:4.817 | a3:5.05 g3:5.283 a3:5.517 a2:5.75 | d3:33.333` };
// The Fugue in C minor of The Well-Tempered Clavier, Book I (BWV 847), all 31 bars at the pitch written: the notes of the Open Well-Tempered
// Clavier (CC0, MuseScore edition by Olivier Miquel, 2015), each of its three voices to one player, the chords of the end in double stops. The bass plays
// the last theme with the cello, then the low C of the pedal. The dynamics, the slurs of two notes and the slowing down of the last bar are added;
// /0, /1 and /2 keep an open string and the lower note slurred to it on one string, where the second speaks at once.
const FUGUE2 = {
  violin: `r:34 !1.05 g5:1 f#5~ g5:2 c5 eb5 g5:1 f#5~ g5:2 a5 d5 g5:1 f#5~ g5:2 a5 c5:1 d5~ eb5:4 d5:1 c5~ !0.84 bb4:2 eb5:1 d5~ eb5:2 g4 ab4 f5:1 eb5~ f5:2 a4 bb4 g5:1 f5~
    g5:2 b4 c5 d5:1 eb5~ f5:6 eb5:1 d5~ c5 bb4~ ab4 g4~ f4:2 ab5 g5 f5 eb5 d5 eb5 f5 b4 c5 d5 b4 c5 g5:1 f#5~ g5:2 d5 eb5:4 r:2 e5 f5 f5:1 e5~ f5:2 c5 d5:4 r:2 d5
    eb5 !1.05 eb5:1 d5~ eb5:2 bb4 c5 eb5:1 d5~ eb5:2 f5 bb4 eb5:1 d5~ eb5:2 f5 ab4:1 bb4~ c5:4 bb4:1 ab4~ !0.84 g4 eb4~ f4 g4~ ab4 bb4~ c5 d5~ eb5 d5~ c5 d5~ eb5 f5~
    g5 a5~ bb5 f4 g4 ab4~ bb4 c5~ d5 e5~ f5 eb5~ d5 eb5~ f5 g5~ a5 b5~ c6:2 b5:1 a5~ g5 f5~ eb5 d5~ c5:2 eb5 d5 c5 bb4 a4 bb4 c5 f#4 g4 a4 f#4 g4 d5:1 c5~ d5:2 r:4
    e5:1/2 d5~/2 e5:2 r:4 f#5:1 e5~ f#5:2 r:4 g4:1 f4~ g4:2 r:4 a4:1/1 g4~/1 a4:2 r:4 b4:1 a4~ b4:2 r:4 !1.05 c5:1 b4~ c5:2 g4 ab4 c5:1 b4~ c5:2 d5 g4 c5:1 b4~ c5:2
    d5 f4:1 g4~ ab4:4 g4:1 f4~ !0.84 eb4:2 c5:1 b4~ c5:2 g4 ab4:4 r:2 a4 bb4 bb4:1 a4~ bb4:2 f4 g4:4 r:2 g4:4 ab4:1 bb4~ c5 b4~ c5 ab4~ f4:10 d5:1 c5~ d5:2 f4 eb4
    eb5:1 d5~ eb5:2 g4 f4 f5:1 eb5~ f5:2 ab4 g4:1 f5 eb5 d5~ c5 b4~ a4/1 g4~/1 c5:2 f5 eb5 d5 r ab4 g4 f4 g4 f4:1 eb4~ f4:2 d4 ab4 g4 r a4 !0.92 b4 c5 f4:1 eb4~ d4/0
    c4~/0 c4:2 !1.12 c5:1 b4~ c5:2 g4 ab4 c5:1 b4~ c5:2 b4+d5 g4 c5:1 b4~ c5:2 d5 f4:1.017 g4:1.053~ ab4:4.56 g4:1.228 f4:1.262~ !1.1 e4:15.2`,
  viola: `r:2 !1.05 c5:1 b4~ c5:2 g4 ab4 c5:1 b4~ c5:2 d5 g4 c5:1 b4~ c5:2 d5 f4:1 g4~ ab4:4 g4:1 f4~ !0.84 eb4 c5 b4 a4~ g4 f4~ eb4 d4~ c4:2 eb5 d5 c5 bb4 a4 bb4 c5 f#4 g4 a4
    f#4 g4:4 r:1 c4 d4 eb4~ f4 g4~ ab4:3 d4:1 eb4 f4~ g4 a4~ bb4:3 eb4:1 f4 g4~ ab4 g4~ f4 eb4~ d4:2 c5:1 b4~ c5:4 r:6 f5:2 eb5 d5 r ab4 g4 f4 g4 f4:1 eb4~ f4:2 d4
    g4:4 r:2 b4 c5 c5:1 b4~ c5:2 g4 ab4:4 r:2 a4 bb4 bb4:1 a4~ bb4:2 f4 g4:4 r:2 g4 ab4 ab4 g4 f4 r ab3 bb3 c4 r ab3:1 g3~ ab3:2 f3 bb3 c4 bb3 ab3 bb3 g3 f3 eb3 f3
    c#4 c4 bb3 c4 ab3 g3 f3 g3 !1.05 g4:1 f#4~ g4:2 c4 eb4 g4:1 f#4~ g4:2 a4 d4 g4:1 f#4~ g4:2 a4 c4:1 d4~ eb4:4 d4:1/1 c4~/1 !0.84 bb3:2 r:3 d4:1 e4 f#4~ g4 a4~
    bb4:3 e4:1 f4 g4~ a4 bb4~ c5:3 f#4:1 g4 a4~ bb4:2 eb4:1 d4~ eb4:2 g3 ab3 f4:1 eb4~ f4:2 a3 bb3 g4:1 f4~ g4:2 b3 c4:1 f4~ eb4 d4~ c4 bb3~ ab3 g3~ f3:2 ab4 g4 f4
    eb4 d4 eb4 f4 b3 c4 d4 b3 c4:4 r:2 e4 f4 f4:1 e4~ f4:2 c4 d4:4 r:2 d4 eb4 eb4:1 d4~ eb4:2 bb3 c4:10 d4:1 eb4~ f4 eb4~ f4 d4~ b3:2 r:4 b3:2 c4 r:4 eb4:2 d4 r:4 f4
    r f4:2 eb4 ab4 g4 f4 eb4 d4 eb4 f4 b3 c4 d4 b3 b3 c4 r c4 !0.92 f4:1 d4~ eb4 c4:3 b3:2 c4:4 r:2 e4 f4:4 r:2 f4+ab4 f4 eb4:1 d4~ eb4:2 f4+ab4 b3+d4:2.07 r:2.21
    b3+d4:2.35 r:2.49 !1.1 g3+c4:15.2`,
  cello: `r:98 !1.05 c4:1 b3~ c4:2 g3 ab3 c4:1 b3~ c4:2 d4 g3 c4:1 b3~ c4:2 d4 f3:1 g3~ ab3:4 g3:1 f3~ !0.84 eb3 c4 b3 a3~ g3 f3~ eb3 d3~ c3 d3~ eb3 d3~ c3 bb2~ ab2 g2~ f2 bb3
    ab3 g3~ f3 eb3~ d3/1 c3~/1 bb2 c3~ d3/1 c3~/1 bb2 ab2~ g2/0 f2~/0 eb2 ab3 g3 f3~ eb3 c#3~ c3 bb2~ ab2:2 c4 bb3 ab3 g3 f3 g3 ab3 d3 eb3 f3 d3 eb3 ab3 g3 f3 g3 eb3
    d3 c3 d3 bb3 ab3 g3 ab3 f3 eb3 d3 eb3 r:8 c3:2 bb2 a2 r eb3 d3 c3 d3 c3:1 bb2~ c3:2 d3 g2 bb3:1 a3~ bb3:2 d3 eb3 c4:1 bb3~ c4:2 e3 f3 d4:1 c4~ d4:2 f#3 g3:4 r:1
    g2 a2 b2~ c3 d3~ eb3:3 a2:1 bb2 c3~ d3 eb3~ f3:3 b2:1 c3 d3~ eb3:2 r:4 e3:2 f3 f2 eb2 d2 r ab2 g2 f2 g2 f2:1 eb2~ f2:2 g2 c3:1 d3~ eb3 d3~ c3 bb2~ ab2 g2~ f2 bb3
    ab3 g3~ f3 eb3~ d3/1 c3~/1 bb2 c3~ d3/1 c3~/1 bb2 ab2~ g2/0 f2~/0 eb2 ab3 g3 f3~ eb3 d3~ c3 bb2~ ab2 bb2~ c3 bb2~ ab2 g2~ f2 eb2~ d2 g3 f3 eb3~ d3/1 c3~/1 b2 a2~
    g2:4 r:5 g2:1 a2 b2~ c3 d3~ eb3 f3~ g3 f3~ ab3 g3~ f3 eb3~ d3/1 c3~/1 b2:2 !1.05 c3:1 b2~ c3:2 g2 ab2 c3:1 b2~ c3:2 d3 g2 c3:1 b2~ c3:2 d3 f2:1 g2~ ab2:4 g2:1/0
    f2~/0 !0.84 eb2:4 r:2 eb3 !0.92 d3 c3 g3 g2 !0.95 c3:16 c3:17.12 !1.1 c3:15.2`,
  bass: `r:410 !0.95 c3:1 b2~ c3:2~ g2 ab2 c3:1 b2~ c3:2~ d3 g2 c3:1 b2~ c3:2~ d3 f2:1 g2~ ab2:4 g2:1/2 f2~/2 !0.84 eb2:4 r:2 eb3 !0.92 d3 c3 g3 g2 !0.95 c2:8 c2:16 c2:24.32` };
// The Fugue in G minor of the same book (BWV 861), all 34 bars at the pitch written, from the same edition: its four voices, one to each player.
const FUGUE16 = {
  violin: `r:26 !1.04 g4:2 bb4 d4 c#4:4 d4 r:2 e4:1 f4~ g4:2 f4:1 e4~ f4:2 g4:1 a4~ bb4:2 a4:1/1 g4~/1 !0.82 a4:2 bb4:1 c5~ d5:2 c5:1 bb4~ c5:4 bb4 a4:2 d5:1 c5~ bb4:2 c5:1 d5~
    eb5:2 c5 a4 f#5 g5:4 r:6 e4:2 a4 f4 d4:4 c#4:2 e4:4 d4:2 g4:5 f#4:1 g4 a4~ bb4:8 a4:5 d4:1 e4 f#4~ g4:6 f#4:1 g4~ a4:2 g4:1 f#4~ g4:6 c5:2 f4 g4:1 a4~ bb4:8 a4:4
    bb4 r:46 !1.04 c5:2 d5 f4 e4:4 f4 r:2 g4:1 a4~ bb4:2 a4:1/1 g4~/1 a4:2 bb4:1 c5~ d5:2 c5:1 bb4~ !0.82 c5:2 d5:1 c5~ bb4:2 c5:1 d5~ eb5:2 f5:1 eb5~ d5:2 eb5:1 f5~
    g5:2 eb5 c5 a5 bb5 r:8 g5:1 ab5~ bb5:2 ab5:1 g5~ ab5:2 ab5:1 g5~ f5:2 g5:1 ab5~ d5:2 g5:4 f5:1 eb5~ d5:6 c5:1 b4~ c5:4 b4:2 d5 g4 !1.04 g5 ab5 c5 b4:4 c5 r:2
    d5:1 eb5~ f5:2 eb5:1 d5~ eb5 d5~ eb5 f5~ g5:2 r:4 !0.82 d5:1 c5~ bb4:2 c5:1 d5~ eb5 d5~ c5 bb4~ a4:2 f#5 g5 r:3 d5:1 c5 bb4~ a4:5 bb4:1 c5 d5~ g4:5 bb4:1 ab4 g4~
    f4:5 g4:1 ab4 bb4~ eb4:5 g4:1 f4 eb4~ d4:5 d4:1 e4 f#4~ g4:5 bb4:1 a4/1 g4~/1 !0.9 f#4:2 !1.1 d5 eb5 g4 f#4:4 g4 r:2 a4:1 bb4~ c5:2 bb4:1 a4~ d5:2 r:16 !0.9 d5:1
    eb5~ f5:2 eb5:1 d5~ eb5:5 d5:1 c5 bb4~ a4:4 r:2 eb5:1 d5~ c5:2 d5:1 eb5~ d5:2 e5:1 f#5~ g5:2 f#5:1 g5~ a5:6 d5:2 g5 f5 eb5 d5 c5 bb4 a4:9.12 !1.08 g4:15.2`,
  viola: `r:2 !1.04 d4 eb4 g3 f#3:4 g3 r:2 a3:1 bb3~ c4:2 bb3:1 a3~ bb3:4 g3 r:2 !0.82 a3:1 g3~ f3:2 g3:1 a3~ bb3:2 g3 e3 c#4 d4:6 e4:2 f4 e4 f4 g4 a4 g4:1 f#4~ g4:2 c#4 d4
    a4:4 g4:1 f#4~ g4:4 f#4:2 a4 d5:4 r:86 !1.04 f4:2 g4 bb3 a3:4 bb3 r:2 c4:1 d4~ eb4:2 d4:1/1 c4~/1 d4 e4~ d4 e4~ f4:2 e4:1 d4~ !0.82 g4:6 f4:1 e4~ f4:4 e4:2 bb4:4
    a4 g4:1 a4~ bb4:2 a4:1/2 g4~/2 a4:6 g4:1 f4~ e4:2 c4:4 d4:1 eb4~ f4:3 g4:1 a4:4 g4 r:2 !1.04 c5 d5 f4 eb4:4 f4 r:2 f4:1 g4~ ab4:2 g4:1 f4~ g4:2 r:8 !0.82 f5:1
    eb5~ d5:2 eb5:1 f5~ b4:2 eb5:1 d5~ c5:2 d5:1 eb5~ f4:2 g4:1 f4~ eb4:2 f4:1 g4~ ab4:2 f4 d4 b4 c5:4 r:2 eb4 d4 eb4:1 f4~ g4:2 a4:1 b4~ c5:2 b4:1 c5~ d5:2 g4:4
    c5:1 d5~ eb5:2 g4 f#4:4 g4:6 a4:1 bb4~ c5:2 bb4:1 a4~ bb4 d4 e4 f#4~ g4:5 g4:1 f4 eb4~ d4:5 bb3:1 c4 d4~ eb4:5 eb4:1 d4/1 c4~/1 bb3:5 g3:1 a3 b3~ c4:5 c4:1 bb3
    a3~ g3:5 g3:1 a3 bb3~ c4:2 c#4 !0.9 d4:4 r:6 d5:1 c5~ bb4:2 c5:1 d5~ eb5:2 d5 c5 eb5 a4 r:8 f#4:1 g4~ a4:2 g4:1 f#4~ g4:16 r:2 !1.1 d5 eb5 g4 f#4:4 g4 r:2 a4:1
    bb4~ c5:2 bb4:1 a4~ bb4:6 g4+b4:2 !0.9 a4+c5 r d4+g4 r eb4+g4:4.28 d4+f#4:4.84 !1.08 d4+g4:15.2`,
  cello: `r:90 !1.04 g3:2 bb3 d3 c#3:4 d3 r:2 e3:1 f3~ g3:2 f3:1 e3~ f3:2 g3:1 a3~ bb3:2 a3:1/2 g3~/2 !0.82 a3:2 bb3:1 c4~ d4:2 c4:1 bb3~ c4:12 bb3:2 eb4 a3:1 bb3~ a3 bb3~
    c4:2 bb3:1 a3~ bb3:2 c4:1 d4~ eb4:8 d4:4 c4:8 d4:4 r:6 f3:1 eb3~ d3:2 eb3:1 f3~ g3:2 eb3 c3 a3 bb3:10 c4:1 bb3~ a3:2 bb3:1 c4~ d4:2 bb3 g3 e4 f4:3 eb4:1 d4:4
    c4:6 d4:1 c4~ bb3:8 a3:4 r:1 bb3 c4 d4~ eb4:2 f4:1 eb4~ d4:2 g3:4 f3:2 bb3 ab3 g3:4 a3:2 c4 f3 r:160 !1.1 d4:2 eb4 g3 f#3:4 g3 r:2 a3:1 bb3~ c4:2 bb3:1 a3~
    bb3:10 !0.9 b3:1 a3~ g3:2 a3:1 b3~ c4:4 r:30 !1.1 d4:2 eb4 g3 f#3:4 g3 r:2.07 a3:1.088 bb3:1.122~ c4:2.35 bb3:1.227 a3:1.263~ !1.08 b3:15.2`,
  bass: `r:66 !1.04 d3:2 eb3 g2 f#2:4 g2 r:2 a2:1 bb2~ c3:2~ bb2:1 a2~ bb2:4 g2 r:2 !0.82 a2:1 g2~ f2:2~ g2:1 a2~ bb2:2~ g2 e2 c#3 d3:16 e3:2 a3:1 g3~ f#3:2~ g3:1 a3~ bb2:2
    c3:1 d3~ eb3:2~ d3:1 c3~ d3:8 g2:6 a2:2 bb2 f3 g3 d3 eb3 d3:1 eb3~ f3:2~ f2 bb2:4 r:22 !1.04 bb2:2 d3 f2 e2:4 f2 r:2 g2:1 a2~ bb2:2~ a2:1 g2~ a2:4 bb2 r:2 !0.82
    c3:1 bb2~ a2:2~ bb2:1 c3~ d3:2~ bb2 g2 e3 f3:10 !1.04 f3:2 g3 bb2 a2:4 bb2 r:2 c3:1 d3~ eb3:2~ d3:1 c3~ d3:2~ c3:1 bb2~ c3:2~ d3 !0.82 eb3 d3:1 c3~ d3:2~ e3 f3
    f2:1 g2~ ab2:2~ g2:1/2 f2~/2 g2:2 !1.04 g3 ab3 c3 b2:4 c3 r:2 d3:1 eb3~ f3:2~ eb3:1 d3~ eb3:2~ e3 f3 f#3 !0.82 g3:1 ab3~ g3 f3~ eb3:2~ f3:1 g3~ ab3:2~ f3 d3 b3
    c4:5 d4:1 c4 bb3~ a3 d3 c3 d3~ eb3 d3~ c3 bb2~ a2:2~ c3 d3 d2 g2 g3:1 a3~ bb3:2~ a3:1 g3~ d4:2 d3:1 eb3~ f3:2~ eb3:1 d3~ eb2:2 eb3:1 f3~ g3:2~ f3:1 eb3~ bb3:2
    bb2:1 c3~ d3:2~ c3:1 bb2~ c2:2 c3:1 d3~ eb3:2~ d3:1 c3~ g3:2 g2:1 a2~ bb2:2~ a2:1 g2~ eb3:8 !0.9 d3:4 r:14 d3:2 eb3 g2 f#2:4 a2 d2:2 d3:1 c3~ bb2:2~ c3:1 d3~
    eb3:10 eb3:1 d3~ c3:2~ d3:1 eb3~ f#2:2 a2:1 g2~ f#2:2~ g2:1 a2~ d2:2 d3:1 c3~ bb2:2~ c3:1 d3~ eb3:2~ c3 a2 f#3 g3 f3 eb3 d3 c3 bb2 a2 g2 c3:2.07 a2:2.21 d3:2.35
    d2:2.49 !1.08 g2:15.2` };
// The Air of the third Suite, its four parts at the pitch written, once through with the second ending: bars 1 to 5 and 7 to 19. The notes are
// those of the Mutopia Project's arrangement for four trombones (Mutopia-2008/10/28-461, CC0), which has all of Bach's: each part is put
// together again from the players it goes through, with three notes corrected from Mutopia-2008/10/28-1534 (CC0). The trills are left out; the
// dynamics, most of the slurs and the slowing down of the last bar are added, and the violins change their bow in the long notes of the start.
const AIR = {
  violin: `!0.74 f#5:8 !0.86 f#5:10 | b5:1~ g5:0.5~ f#5~ e5:1~ d5~ c#5~ d5~ c#5:3.5 b4:0.5~ a4:4~ | !0.86 a5:9 f#5:1~ c5~ b4~ e5 eb5~ a5~ g5~ | !0.84 g5:9 e5:1~ b4~ a4~ d5 c#5~ g5~ f#5~ |
    !0.82 f#5:6 g#5:1~ a5~ d5:2 d5:0.5 e5~ f#5:2~ e5:1~ e5 d5~ | !0.74 c#5 b4~ b4:0.5 c#5~ d5:3~ c#5:1~ b4~ a4:8 | !0.8 c#5:5 d5:0.5~ c#5~ b4~ c#5~ a4:1~ a5:6 c5:2~
    | !0.84 b4 b5:3~ a5:1~ g5~ f#5~ g5:4.5 f#5:0.5~ e5~ d5~ c#5:1~ b4~ | bb4 b4~ c#5:3~ d5:1~ e5:3~ f#5:1~ g5:4~ f#5:2~ | !0.82 e5:1 d5~ c#5~ b4~ c#5 d5:0.5~ e5~
    d5:2~ b4:8 | !0.86 d5:5 f#5:1~ e5~ d5~ b5:6 a5:1~ g#5:0.5~ f#5~ | !0.78 e5:1~ a5~ a4:2~ b4:3 c#5:0.5~ d5~ c#5:3 b4:1~ a4:4 | !0.82 d5:6 f#5:1~ e5~ e5:6 g5:1~
    f#5~ | !0.88 f#5:6 a5:1~ g5~ g5:8 | !0.92 a4:5 c#5:1~ e5~ g5~ g5 e5~ f#5:5~ g5:0.5~ a5~ | !0.88 d5:5 f#5:1~ a5~ c6~ b5:6 d5:2~ | !0.86 c#5:1 e5~ g5:4~ b4:2~ a4
    e5:1~ f#5:0.5~ g5:1.5~ f#5:2~ e5:1~ | !0.76 d5:0.504 c#5:0.512~ b4:2.125~ c#5:1.109~ d5:2.312 c#5:1.204~ d5:1.234~ d5:17`,
  second: `!0.64 d5:12 d5:8 | b4:4 a4:10 | !0.688 c5:1~ b4~ c5:2 a5:1~ c5~ b4:2 r r:4 | !0.672 b4:2 e5:1~ d5~ e5 f#5~ g5~ e5~ a4:2 r r:4 | !0.656 a4:10 g#4:1~ a4~ b4:2 g#4~ | !0.6
    a4 a4:4 g#4:2~ e4:8 | !0.64 a4:9 b4:1~ c5:3~ b4:1~ a4~ g4~ | !0.672 f#4:6 eb5:2~ e5:17 | d5:1~ c#5~ b4~ bb4 b4~ c#5:2~ | !0.656 b4 b4 b4 bb4~ f#4:8 | !0.688 e4:4
    f#4 b3:2 e4:1~ f#4~ g#4 a4~ b4:4~ | !0.624 a4~ g#4:2~ a4:10 | !0.656 b4:1~ c5~ b4 c#5~ d5:4~ c#5:1~ b4~ c#5 eb5~ e5:4~ | !0.704 eb5:1~ c#5~ eb5 e5~ f#5:3~ eb5:1~
    e5~ b4~ e4:5 | !0.736 c#4:1~ e4~ a4~ c#5:2 a4:4~ c#5:1~ d5~ d4:6 | !0.704 e4:2~ f#4:4 g4:10 | !0.688 b4:2~ e5:5 d5:1~ c#5~ b4~ a4:2 b4~ | !0.608 a4:4.25 g4:1.141
    f#4:1.171~ g4:2.438~ f#4:17`,
  viola: `!0.64 a4:8 b4 | b3:4 e4 e4:10 | !0.688 eb4:4~ e4:2~ f#4 r r:4 | !0.672 e4:2 b3:4~ e4:2~ e4 r r:4 | !0.656 d4:6 e4:2~ f#4 d4~ b3 e4:4~ | !0.6 f#4:2~ b3 e4~ c#4:8 |
    !0.64 e4:10 eb4:1~ e4~ f#4:5 | !0.672 g4:1~ a4~ f#4~ eb4:2 b4~ b4:4 b3 | c#4:1 d4~ e4~ f#4~ g4 f#4~ g4~ e4~ f#4:2 e4:1~ d4~ c#4:2 f#4~ | !0.656 f#4 e4:1~ d4~
    g4:2 f#4:1~ e4~ d4:8 | !0.688 b3:2 b4~ a4:1 g#4~ a4:2~ g#4:3 f#4:1~ e4:6 | !0.624 e4:2 f#4 e4~ e4:3 d4:1~ c#4 d4~ e4~ c#4~ | !0.656 a3:2 d4:4~ b3~ e4~ c#4~ |
    !0.704 f#4~ eb4:2~ b3:5 b4:1~ g4~ e4~ | !0.736 a4:2 g4~ f#4 e4~ d4:4 a4:6 | !0.704 g4:2~ a4:4 d4:8 | !0.688 e4:1 b3~ e4~ g4~ b4 a4~ g4~ f#4~ e4:2 a4:4~ g4:2~ |
    !0.608 f#4:4.25 e4:2.312 a3:2.438~ a3:17`,
  cello: `!0.688 d3:2 d4 c#4 c#3 b2 b3 a3 a2 | g2 g3 g#3 g#2 a2 a3 g3 g2 | !0.74 f#2 f#3 e3 e2 eb2 eb3 b2 b3 | !0.722 e2 e3 d3 d2 c#2 c#3 a2 a3 | !0.705 d3 d4 c#4 c#3 b2 b3
    g#3 e3 | !0.636 a3 d3 e3 e2 a2:8 | !0.688 a2:2 a3 g3 g2 f#2 f#3 e3 e2 | !0.722 eb2 eb3 f#3 b2 e3 e4 d4 d3 | c#3 c#4 b3 b2 bb2 b2 c#3 bb2 | !0.705 b2 g3 e3 f#3 b2
    b3 a3 a2 | !0.74 g#2 g#3 f#3 f#2 e2 e3 d3 d2 | !0.671 c#2 c#3 d3 e3 a2 a3 g3 g2 | !0.705 f#2 f#3 g3 g2 g#2 g#3 a3 a2 | !0.757 bb2 bb3 b3 b2 e3 e4 d4 d3 | !0.791
    c#3 c#4 a3 c#4 d4 d3 c3 c4 | !0.757 b3 b2 a2 a3 g3 g2 f#2 f#3 | !0.74 e3 e2 d2 d3 c#3 a2 d3 g3 | !0.654 a3:2.062 g3:2.188 a3:2.312 a2:2.438 d2:17` };
// The other quartets: notes of the OpenScore String Quartets (CC0), computed from the MusicXML; for the instruments of the
// scores, two violins, viola and cello. The bows are the slurs of the score; its dynamics are the levels, the leading voice above.
// Two voices on one staff are double stops, and the grace notes take their time from the note before.
// Schubert: the 24 bars of the theme without the repeats, the turn before the end in four short notes.
const MAIDEN = {
  violin: `!0.72 g4:8 g4:4 g4 | g4:8 a4:4 bb4 | a4:8 g4:4 f#4 | g4:8 !0.76 g4:4 !0.79 g4 | g4:8 !0.76 g4:4 !0.74 g4 | !0.72 g4:8 a4:4 bb4 | !0.73 g4:8 f#4 | g4 r | !0.74 g4
    !0.8 g4:4 !0.83 g4 | !0.87 bb4:8 !0.93 bb4 | !1.1 g4 g4:4 !1.09 a4 | d4:8 !1.08 d4 | g4 !1.03 g4:4 !1 g4 | !0.97 bb4:8 !0.92 bb4 | !0.82 f4 !0.79 f4:4 !0.78 f4 |
    !0.77 f4:8 r | !0.72 g4 f4:4 eb4 | f4:8 f4:4 g4 | g#4:8 g4:4 f4 | g4:8 g4:4 g4 | g4:8 !0.77 g4:4 !0.79 g4 | !0.81 g4:8 !0.86 g4:4 !0.89 g4 | !0.82 g4:6.525 !0.86
    a4:0.591~ g4:0.599~ f#4:0.605~ !0.87 g4:0.613~ b4:7.925~ !0.8 a4:2.875~ | !0.76 g4:18.667`,
  second: `!0.64 d4:8 eb4:4 c4 | d4:8 d4:4 d4 | d4:8 d4:4 d4 | d4:8 !0.68 bb3:4 !0.71 c4 | d4:8 !0.68 eb4:4 !0.66 c4 | !0.64 d4:8 c4+d4:4 !0.65 bb3+d4 | c4+d4:8 d4 | d4 r |
    !0.66 eb4 !0.72 eb4:4 !0.75 eb4 | !0.79 g4:8 !0.85 g4 | !1.02 eb4 eb4:4 !1.01 eb4 | a3:8 !1 a3 | bb3 !0.95 bb3:4 !0.92 eb4 | !0.89 d4:8 !0.84 c#4 | !0.74 c4
    !0.71 d4:4 !0.7 eb4 | !0.69 d4:8 r | !0.64 eb4 d4:4 eb4 | d4:8 d4:4 eb4 | d4:8 eb4:4 d4 | eb4:8 bb3:4 bb3 | e4:8 !0.69 d4:4 !0.71 d4 | !0.73 c#4:8 !0.78 d4:4
    !0.81 e4 | !0.74 d4:8.933 !0.79 f#4:10.8 | !0.68 g4:18.667`,
  viola: `!0.64 bb3:8 c4:4 a3 | bb3:8 c4:4 d4 | c4:8 bb3:4 a3 | bb3:8 !0.68 g3:4 !0.71 a3 | bb3:8 !0.68 c4:4 !0.66 a3 | !0.64 bb3:8 a3:4 !0.65 g3 | a3:8 a3 | bb3 r | !0.66 bb3
    !0.72 bb3:4 !0.75 bb3 | !0.79 d4:8 !0.85 d4 | !1.02 c4 c4:4 !1.01 c4 | f#3:8 !1 f#3 | g3 !0.95 g3:4 !0.92 g3 | !0.89 g3:8 !0.84 bb3 | !0.74 bb3 !0.71 a3:4 !0.7
    a3 | !0.69 bb3:8 !0.67 bb3:4 !0.65 bb3 | !0.64 bb3:8 bb3:4 bb3 | bb3:8 bb3:4 bb3 | bb3:8 bb3:4 bb3 | bb3:8 bb3:4 bb3 | a3:8 !0.69 a3:4 !0.71 a3 | !0.73 a3:8
    !0.78 a3:4 !0.81 a3 | !0.74 b3:8.933 !0.79 c4+d4:10.8 | !0.68 b3+d4:18.667`,
  cello: `!0.64 g3:8 g3:4 g3 | g3:8 g3:4 g3 | d3:8 d3:4 d3 | g3:8 !0.68 g3:4 !0.71 g3 | g3:8 !0.68 g3:4 !0.66 g3 | !0.64 g3:8 g3:4 !0.65 g3 | d3:8 d3 | g2 r | !0.66 eb3 !0.72
    eb3:4 !0.75 eb3 | !0.79 bb2:8 !0.85 bb2 | !1.02 c3 c3:4 !1.01 c3 | d3:8 !1 d3 | eb3 !0.95 d3:4 !0.92 c3 | !0.89 bb2:8 !0.84 e2 | !0.74 f2 !0.71 f2:4 !0.7 f2 |
    !0.69 bb2:8 r | !0.64 eb3 bb2:4 g2 | bb2:8 bb2:4 eb3 | f3:8 eb3:4 bb2 | eb3:8 eb3:4 d3 | c#3:8 !0.69 d3:4 !0.71 d3 | !0.73 e3:8 !0.78 d3:4 !0.81 c#3 | !0.74
    d3:8.933 !0.79 d3:10.8 | !0.68 g2:18.667` };
// Brahms: bars 1 to 24 of the movement, then its last eleven.
const ROMANZE = {
  violin: `r:4 r r:2 !0.8 eb4 | f4:3~ eb4:1~ eb4:3 c#4:1~ c#4:2 f4 | g#4:3~ g4:1~ g4:3 f4:1~ f4:2 eb4~ | d4:6 !0.88 eb4:2 !0.86 eb4 !0.84 d4~ | !0.82 d4:6 !0.88 g4:2 !0.86 g4
    !0.84 f4~ | !0.82 g4 eb4:4~ !0.81 d4:2~ eb4:7 | !0.72 g4:1~ g4:3 g#4:1~ g#4:4 | !0.73 g#4:3 c5:1~ c5:3 f5:1~ f5:4 | c#5:3 eb5:1~ !0.74 eb5:3 g#5:1~ g#5:2 g#4~ |
    g#4:6 !0.82 g#4:4 !0.78 g#4:2 | !0.76 g#4:6 !0.82 g#4:4 !0.78 g#4:2 | !0.76 g4:4 !0.74 f4~ !0.72 g4~ | !0.78 g4:10 !0.75 c5:2~ | !0.74 g4:10 !0.71 c5:2~ | !0.7
    c#5:6 c5:4~ !0.71 bb4:2~ | c#5:6 c5:4 !0.72 bb4:2~ | g#4~ !0.75 g#4:4 !0.8 g#4 !0.85 bb4:2~ | !0.88 b4 !0.87 g#4~ !0.86 d4~ !0.85 f4 !0.84 eb4~ !0.83 c#4~ |
    !0.82 c4:3 !0.83 eb4:1~ !0.84 eb4:3 !0.85 g#4:1~ g#4:2 !0.86 c#4~ | !0.87 c4:3 !0.88 eb4:1~ !0.89 eb4:3 !0.9 c5:1~ c5:2 !0.91 f4~ | !0.92 g#4 !0.91 eb4:4~ !0.88
    c#4~ !0.85 bb3:2~ | r:4 !0.78 c4:3 !0.79 c#4:1~ !0.8 c#4:2 !0.81 c#5~ | !0.82 c5:3 !0.85 eb5:1~ !0.87 eb5:3 !0.9 c6:1~ !0.91 c6:2 !0.94 f5~ | !0.96 g#5 !0.92
    eb5:4~ !0.83 c#5~ !0.74 bb4:2~ | !0.76 c4:3 !0.77 bb3:1~ bb3:3 c4:1~ c4:2 !0.78 c5:4 | g#4:2~ !0.79 eb4~ c#4~ c4~ !0.8 eb4~ | c#4:3 !0.79 eb4:1~ eb4:3 f4:1~ f4:2
    !0.78 f5 | g#5~ eb5~ !0.77 c#5~ bb4~ c5~ !0.76 g#4:4~ | r:2 r:4 r | !0.87 g#4:3 !0.89 b4:1~ !0.9 b4:3 !0.95 g#4+e5:1 !0.98 e5:2 !1.04 g#5~ | !1.1 c6:1.333 !1.09
    bb5:1.334~ g#5:1.333~ !1.08 g5~ !1.07 f5:1.334~ eb5:1.333~ !1.06 c#5~ !1.05 c5:1.334~ bb4:1.333~ | !1.04 f5 !1.02 eb5:1.334~ !0.99 c#5:1.333~ !0.97 c5~ !0.94
    bb4:1.334~ !0.92 g#4:1.333~ !0.89 g4~ !0.87 f4:1.334~ !0.84 eb4:1.333~ | !0.76 c#4:8.047 !0.73 c4:4.373~ | !0.72 c#4:9.867 !0.69 c4:5.493~ | r:5.867 !0.67
    c4:6.24* r:10.613`,
  second: `!0.72 g#3:3 bb3:1~ bb3:3 c4:1~ c4:8 | c4:3 c#4:1~ c#4:4 | r:2 g#3 c4:3~ c#4:1~ c#4:2 c4~ | bb3:3 !0.76 b3:1~ !0.77 b3:8 | !0.74 bb3:3 !0.77 b3:1~ !0.78 b3:6 !0.76
    bb3:2~ | !0.74 bb3:10 !0.72 c#4:2~ | c4:3 eb4:1~ eb4:3 g#4:1~ g#4:4 | !0.73 g#4:3 g4:1~ c5:3 c#5:1~ c#5:4 | g#4:3 bb4:1~ !0.74 bb4:3 c#5:1~ c#5:2 c5~ | bb4:3
    !0.78 b4:1~ !0.79 b4:8 | !0.76 bb4:3 !0.79 b4:1~ !0.8 b4:6 !0.78 bb4~ | !0.74 g#4:2 !0.73 f4~ !0.72 eb4~ !0.71 c#4~ | !0.7 c4:3 !0.69 d4:1~ d4:3 !0.68 e4:1~
    !0.67 e4:4 | !0.66 c4:3 !0.65 d4:1~ d4:3 !0.64 e4:1~ !0.63 e4:4 | !0.62 eb4:3 f4:1~ f4:3 !0.63 g4:1~ g4:4 | eb4:3 f4:1~ f4:3 !0.64 g4:1~ g4:8 | !0.69 f4:4~ !0.75
    eb4:2~ !0.77 c#4~ | !0.8 b3:6 !0.77 g#3:2 !0.76 g3~ !0.75 bb3~ | !0.74 g#3:3 !0.75 c4:1~ !0.76 c4:3 !0.77 c#4:1~ c#4:4 | !0.79 g#3:3 !0.8 bb3:1~ !0.81 bb3:3
    !0.82 eb4:1~ eb4:2 !0.83 f4~ | !0.84 c4:4 !0.81 bb3~ !0.79 c#4~ | r !0.78 g#4:3 !0.79 g#3:1~ !0.8 g#3:2 !0.81 g#4~ | !0.82 g#3+g#4:3 !0.85 bb3+g4:1 !0.87
    bb3+g4:3 !0.9 g#3+g#4:1 !0.91 g#3+g#4:4 | !0.96 g#4 !0.87 g4~ !0.78 c#4~ | !0.68 c4:3 !0.69 eb4:1~ eb4:3 g#4:1~ g#4:6 | !0.7 c4:2~ !0.71 g3~ bb3~ g#3~ !0.72 f#4~
    | f4:3 !0.71 g#4:1~ g#4:3 c#5:1~ c#5:4 | !0.7 eb4:2 g#4~ !0.69 g4~ c#4~ c4~ !0.68 f#4~ | e4 r r:4 r | !0.79 e4:3 !0.81 eb4+f#4:1 !0.82 eb4+f#4:3 !0.87 c#4+e4:1
    !0.9 c#4+e4:4 | !1.02 c4+eb4:2 !1.01 c5 !1 c#5~ !0.99 g4~ !0.98 bb4~ !0.97 eb4~ | !0.96 g#4 !0.92 eb4~ !0.89 g4~ !0.85 bb3~ !0.81 c#4~ !0.77 g3~ | !0.68
    g3+eb4:8.047 !0.65 g#3+eb4:4.373 | !0.64 g3+eb4:9.867 !0.61 g#3+eb4:5.493 | r:5.867 !0.59 g#3+eb4:6.24* r:10.613`,
  viola: `!0.72 eb3:3 g3:1~ g3:3 g#3:1~ g#3:4 | f3:3 g3:1~ g3:3 g#3:1~ g#3:4 | c#3:3 eb3:1~ eb3:3 f3:1~ f3:2 g#3~ | g#3:6 !0.8 g#3:2 !0.78 g#3 !0.76 g#3 | !0.74 g#3:6 !0.8
    g#3:2 !0.78 g#3 !0.76 g#3 | !0.74 g3:4 !0.73 f3~ g3~ | !0.72 g#4:3 bb4:1~ bb4:3 c5:1~ c5:4 | !0.73 f4:3 g4:1~ g4:3 g#4:1~ g#4:4 | f4:3 g4:1~ !0.74 g4:3 g#4:1~
    g#4:4 | f4:6 !0.82 f4:4 !0.78 f4:2 | !0.76 f4:6 !0.82 eb4:4~ !0.78 d4:2~ | !0.76 eb4 !0.75 g3~ !0.74 bb3:4 !0.72 eb3 | !0.7 e3:3 !0.69 g3:1~ g3:3 !0.68 c4:1~
    !0.67 c4:4 | !0.66 e3:3 !0.65 g3:1~ g3:3 !0.64 c4:1~ !0.63 c4:4 | !0.62 g3:3 bb3:1~ bb3:3 !0.63 eb4:1~ eb4:4 | g3:3 bb3:1~ bb3:3 !0.64 eb4:1~ eb4:8 | !0.69
    c#4:4~ !0.75 c4:2~ !0.77 bb3~ | !0.8 g#3:6 !0.77 b3:2 !0.76 bb3~ !0.75 eb3~ | !0.74 eb3:3 !0.75 g#3:1~ !0.76 g#3:3 !0.77 c#3+g#3:1 c#3+g#3:4 | !0.79 eb3:3 !0.8
    g3:1~ !0.81 g3:3 !0.82 g#3:1~ g#3:4 | !0.84 g#3 !0.81 g3~ !0.79 g3 | !0.76 g#3:3 !0.78 f#3:1~ f#3:3 !0.79 f3:1~ !0.8 f3:2 !0.81 e3~ | !0.82 eb3:3 !0.85 c#3:1~
    !0.87 c#3:3 !0.9 c3:1~ !0.91 c3:2 !0.94 d3~ | !0.96 eb3:4 !0.87 eb3 !0.78 eb3 | !0.68 g#3:3 !0.69 g3:1~ g3:3 f3:1~ f3:4 | !0.7 c3+g#3:3 bb3:1 !0.71 eb3+bb3:3
    c4:1 eb3+c4:4 | !0.72 c#4:3 !0.71 c4:1~ c4:3 bb3:1~ bb3:4 | !0.7 c3+g#3:3 bb3:1 !0.69 eb3+bb3:3 c4:1 eb3+c4:4 | !0.68 e3:3 !0.71 g#3:1~ !0.72 g#3:3 !0.74 c#4:1~
    !0.75 c#4:2 !0.77 e4~ | !0.79 b3+g#4:3 r:1 r:4 r | !1.02 c3+g#3:3 !1 bb3:1 eb3+bb3:4 r | !0.96 c3+g#3:3 !0.9 bb3:1 !0.89 eb3+bb3:4 r | r !0.67 eb3+bb3:3.012
    !0.66 c4:1.035 !0.65 eb3+c4:4.373 | r:4.747 !0.63 eb3+bb3:5.12 !0.61 eb3+c4:5.493 | r:5.867 !0.59 eb3+c4:16.853`,
  cello: `!0.72 c3:3 eb3:1~ eb3:3 g#3:1~ g#3:4 | g#2:3 c3:1~ c3:3 f3:1~ f3:4 | f2:3 g#2:1~ g#2:3 c#3:1~ c#3:2 eb3~ | f3:6 !0.8 eb3:2 !0.78 eb3 !0.76 f3~ | !0.74 f3:6 !0.8
    eb3:2 !0.78 eb3 !0.76 d3~ | !0.74 eb3 g2~ !0.73 bb2:4 eb3 | r r r:2 !0.81 eb4 | f4:3~ eb4:1~ eb4:3 c#4:1~ c#4:2 f4 | g#4:3~ g4:1~ !0.82 g4:3 f4:1~ f4:2 eb4~ |
    d4:6 !0.9 eb4:2 !0.88 eb4 !0.86 d4~ | !0.84 d4:6 !0.9 g4:2 !0.88 g4 !0.86 f4~ | !0.84 g4 !0.83 eb4:4~ !0.81 d4:2~ !0.8 eb4:4~ | r:12 | r | !0.62 eb2 | !0.63
    eb2:8 !0.64 c#2:4 | c2~ !0.69 c#2~ !0.75 eb2~ | !0.8 e2~ !0.78 f2:2~ !0.77 d2 !0.76 eb2~ !0.75 g2~ | !0.74 g#2:3 !0.75 f#2:1~ !0.76 f#2:3 !0.77 f2:1~ f2:4 |
    !0.79 eb2:3 !0.8 c#2:1~ !0.81 c#2:3 !0.82 c2:1~ c2:2 !0.83 d2~ | !0.84 eb2:4 !0.81 eb3 !0.79 eb3 | !0.84 c4:3 !0.85 eb4:1~ !0.86 eb4:3 !0.87 g#4:1~ !0.88 g#4:2
    !0.89 c#4~ | !0.9 c4:3 !0.93 eb4:1~ !0.95 eb4:3 !0.98 c5:1~ !0.99 c5:2 !1.02 c4~ | !1.04 c4:4 !0.95 bb3~ !0.86 g#3~ | r:12 | !0.7 c2+g#2+eb3:4* !0.71 eb2+bb2+g3*
    g#2+eb3+c4* | r:12 | !0.7 c2+g#2+eb3:4* !0.69 eb2+bb2+g3* g#2+eb3+c4* | !0.68 c#3:3 !0.71 b2+eb3:1 !0.72 b2+eb3:3 !0.74 a2+e3:1 !0.75 a2+e3:4 | !0.79 e2:3 r:1
    r:4 r | !1.02 c2+g#2+eb3* !1 eb2+bb2+g3* r | !0.96 c2+g#2+eb3* !0.89 eb2+bb2+g3* r | r !0.67 eb2+bb2+g3:4.047* !0.65 g#2+eb3:4.373* | r:4.747 !0.63
    eb2+bb2+g3:5.12* !0.61 g#2+eb3:5.493* | r:5.867 !0.59 g#2+eb3:16.853` };
// Borodin: bars 1 to 47 of the movement, the theme by the cello, then by the first violin.
const NOCTURNE = {
  violin: `r:12 | r | r | r | r | r | r | r | r | r | r | r | r | r | r | r | r | r | r | r | r | r | r | r:4 !0.8 a6:7 g#6:0.5 a6 | g#6:1.333~ f#6:1.334~ g#6:1.333~ e6:8 |
    d6:1 e6~ d6~ e6~ f#6:8 | e6:4 !0.82 b5:2~ r !0.86 e6:6 | bb5:2 f#6:6~ !0.84 e6:1~ !0.82 d6:0.5 e6 | d6:1.333~ c#6:1.334~ d6:1.333~ b5:8 | r:2 b5 !0.84 c#6~ !0.86
    d6:1~ c#6:0.5 d6 c#6:2~ !0.88 b5~ | !0.86 e6:4 !0.84 b5:2~ r !0.82 e6:6 | r:2 !0.8 a6:7 g#6:0.5 a6 | g#6:1.333~ f#6:1.334~ g#6:1.333~ e6:8 | d6:1 e6~ d6~ e6~
    f#6:8 | e6:4 !0.84 b5:2~ r !0.86 e6:6 | !0.9 bb5:2 !0.88 f#6:6~ !0.84 e6:1~ d6:0.5 e6 | d6:1.333~ c#6:1.334~ d6:1.333~ b5:8 | r:2 g#5 !0.86 a5~ !0.9 b5:1~ !0.92
    a5:0.5 b5 a5:2~ !0.9 g#5~ | c#6:4 !0.88 g#5:8~ | r:2 f#5 g#5~ !0.9 a5:1~ g#5:0.5 a5 g#5:2~ !0.92 f#5~ | !0.9 b5:4 !0.88 f#5:8~ | r:2 !0.84 f5 !0.86 g5~ a5:1~
    g5:0.5 !0.88 a5 g5:2~ f5~ | !0.86 a5:4 !0.84 e5:8~ | !0.8 a5:4 d5:8~ | !0.78 a5:4 !0.76 c#5:8.28~ | r:16.2 | r:10.52`,
  second: `!0.58 c#4+e4:2 c#4+e4:4 c#4+e4 c#4+e4:2 | b3+d4 b3+d4:4 b3+d4 b3+d4:2 | b3+d4 b3+d4:4 b3+d4 b3+d4:2 | b3+d4 !0.6 b3+d4:4 !0.62 b3+d4 !0.64 b3+d4:2 | !0.66 bb3 bb3:4
    !0.64 bb3 !0.62 bb3:2 | !0.6 b3 b3:4 d4 d4:2 | a3 a3:4 !0.64 a3 !0.66 a3:2 | !0.64 b3+d4 !0.62 b3+d4:4 !0.58 b3+d4 b3+d4:2 | c#4 c#4:4 c#4+e4 c#4+e4:2 | b3+d4
    b3+d4:4 b3+d4 b3+d4:2 | b3+d4 b3+d4:4 b3+d4 b3+d4:2 | b3+d4 !0.6 b3+d4:4 !0.64 b3+d4 !0.66 b3+d4:2 | !0.68 bb3 bb3:4 !0.66 bb3 !0.64 bb3:2 | !0.62 b3 b3:4 d4
    d4:2 | d4 d4:4 !0.66 d4 !0.7 d4:2 | !0.68 c#4 c#4:4 !0.66 c#4 !0.64 c#4:2 | c#4 !0.66 c#4:4 !0.68 c#4 !0.7 c#4:2 | !0.68 b3 b3:4 !0.66 b3 !0.64 b3:2 | !0.62 b3
    !0.64 b3:4 !0.66 b3 !0.68 b3:2 | !0.66 a3 a3:4 !0.64 a3 !0.62 a3:2 | !0.6 a3 a3:4 a3 !0.62 a3:2 | g#3+e4 g#3+e4:4 g#3+e4 !0.6 g#3+e4:2 | a3+e4 r r:4 r |
    c#4+e4:12 | d4+b4 | d4+b4 | d4+b4 | !0.68 e4+c#5 | !0.62 f#4+d5 | d4+a4 | !0.66 d4+b4 | !0.6 c#4+a4 | d4+b4 | d4+b4 | d4+b4 | !0.7 e4+c#5 | !0.64 f#4+d5 | d4+b4
    | !0.7 c#4+b4 | !0.66 c#4+a4 | !0.7 b3+a4 | !0.64 b3+a4 | !0.66 a3+a4 | !0.6 b3+a4 | !0.58 c#4+a4:39`,
  viola: `!0.58 a3:2 a3:4 a3 a3:2 | a3 a3:4 a3 a3:2 | a3 a3:4 a3 a3:2 | g#3+e4 !0.6 g#3+e4:4 !0.62 g#3+e4 !0.64 g#3+e4:2 | !0.66 g3+c#4 g3+c#4:4 !0.64 g3+c#4 !0.62 g3+c#4:2 |
    !0.6 f#3 f#3:4 f#3 f#3:2 | f3 f3:4 !0.64 f3 !0.66 f3:2 | !0.64 e3+a3 !0.62 e3+a3:4 !0.58 e3+a3 e3+a3:2 | a3 a3:4 a3 a3:2 | a3 a3:4 a3 a3:2 | a3 a3:4 a3 a3:2 |
    g#3+e4 !0.6 g#3+e4:4 !0.64 g#3+e4 !0.66 g#3+e4:2 | !0.68 g3+c#4 g3+c#4:4 !0.66 g3+c#4 !0.64 g3+c#4:2 | !0.62 f#3 f#3:4 f#3 f#3:2 | f#3 f#3:4 !0.66 f#3 !0.7 f#3:2
    | !0.68 f3+b3 f3+b3:4 !0.66 f3+b3 !0.64 f3+b3:2 | e3 !0.66 e3:4 !0.68 e3 !0.7 e3:2 | !0.68 eb3+a3 eb3+a3:4 !0.66 eb3+a3 !0.64 eb3+a3:2 | !0.62 d3 !0.64 d3:4
    !0.66 d3 !0.68 d3:2 | !0.66 e3+c#4 e3+c#4:4 !0.64 e3+c#4 !0.62 e3+c#4:2 | !0.6 f3+d4 f3+d4:4 d4 !0.62 d4:2 | d4 d4:4 d4 !0.6 d4:2 | c#4 e3 !0.58 f#3~ e3~ !0.56
    f#3~ e3~ | !0.66 a3 e3 f#3~ e3~ f#3~ e3~ | e3 e3 a3~ g#3~ f#3~ e3~ | f#3 f#3 b3~ a3~ g#3~ a3~ | b3 !0.68 b3 e4~ !0.7 f#4~ !0.72 e4~ b3~ | !0.74 bb3 c#4~ !0.72
    bb3~ b3~ !0.7 bb3~ c#4~ | !0.68 b3 b3 d4~ c#4~ b3~ a3~ | a3 b3~ !0.7 a3~ !0.72 b3~ a3~ !0.74 b3~ | !0.72 a3 g#3~ !0.7 a3~ g#3~ !0.68 f#3~ g#3~ | !0.66 a3 e3 f#3~
    e3~ f#3~ e3~ | e3 e3 a3~ g#3~ f#3~ e3~ | f#3 f#3 b3~ a3~ g#3~ a3~ | b3 !0.68 b3 !0.7 e4~ !0.72 f#4~ e4~ !0.74 b3~ | !0.76 bb3 c#4 !0.74 bb3~ b3~ !0.72 bb3~ c#4~
    | !0.7 b3 b3 d4~ c#4~ b3~ a3~ | g#3 b3~ !0.72 f#3~ !0.76 g#3~ !0.78 a3~ b3~ | !0.76 b3 g3~ !0.74 g#3~ a3~ b3~ !0.72 g#3~ | f#3 !0.74 a3~ f3~ !0.76 f#3~ !0.78
    g#3~ a3~ | !0.76 a3 f3~ !0.74 f#3~ g#3~ !0.72 a3~ f#3~ | !0.7 f3 d3~ !0.72 e3~ f3~ !0.74 e3~ d3~ | !0.72 c#3 c3~ !0.7 c#3~ c3~ !0.68 c#3~ e3~ | !0.66 f#3 f3~
    !0.64 f#3~ f3~ f#3~ f3~ | e3 !0.62 eb3~ e3~ eb3~ e3:2.07~ !0.6 eb3:2.21~ | e3:2.35 f3:2.49~ e3:2.63~ f3:2.77~ !0.58 e3:2.91~ f3:3.05~ | e3:3.19 a3:7.33`,
  cello: `r:4 !0.82 a4:7 g#4:0.5 a4 | g#4:1.333~ f#4:1.334~ g#4:1.333~ e4:8 | d4:1 e4~ d4~ e4~ f#4:8 | e4:4 !0.84 b3:2~ r !0.88 e4:6 | !0.9 bb3:2 !0.88 f#4:6~ !0.86 e4:1~
    !0.84 d4:0.5 e4 | d4:1.333~ c#4:1.334~ d4:1.333~ b3:8 | r:2 b3 !0.86 c#4~ !0.88 d4:1~ c#4:0.5 d4 c#4:2~ !0.9 b3~ | !0.88 e4:4 !0.84 b3:2~ r !0.82 e4:6 | r:2 a4:7
    g#4:0.5 a4 | g#4:1.333~ f#4:1.334~ g#4:1.333~ e4:8 | d4:1 e4~ d4~ e4~ f#4:8 | e4:4 !0.86 b3:2~ r !0.88 e4:6 | !0.92 bb3:2 !0.9 f#4:6~ !0.88 e4:1~ !0.86 d4:0.5 e4
    | d4:1.333~ c#4:1.334~ d4:1.333~ b3:8 | r:2 g#3 !0.88 a3~ !0.9 b3:1~ !0.92 a3:0.5 b3 !0.94 a3:2~ g#3~ | !0.92 c#4:4 g#3:8~ | r:2 !0.9 f#3 g#3~ !0.92 a3:1~
    g#3:0.5 a3 !0.94 g#3:2~ f#3~ | !0.92 b3:4 !0.9 f#3:8~ | r:2 !0.88 f3 g3~ !0.9 a3:1~ g3:0.5 a3 !0.92 g3:2~ f3~ | !0.9 a3:4 !0.88 e3:8~ | !0.84 d3:4 f2:8~ | !0.8
    e2:4 b2 e2~ | !0.78 a2:12 | !0.64 a2 | a2 | a2 | g#2 | !0.72 g2 | !0.66 f#2 | f2 | !0.7 e2 | !0.64 a2 | a2 | a2 | g#2 | !0.74 g2 | !0.68 f#2 | f#2 | !0.74 f2 |
    !0.7 e2 | !0.74 eb2 | !0.68 d2 | !0.7 e2 | !0.64 a2 | !0.62 a2:39` };
// Dvořák: bars 1 to 18 of the movement, then its last sixteen, with their chords by turns bowed and plucked.
const LENTO = {
  violin: `r:12 | r:11.5 !0.6 a4:0.5 | !0.8 a5:8~ g5:2 f5:1~ d5~ | d5:7 a4:1 a4 d5~ d5 e5~ | f5:4 !0.78 d5:2~ c5:4 !0.76 a4:1~ c5~ | !0.8 d5:6 r:2 !0.88 d5:0.5 a4~ b4~ !0.9
    c#5~ d5:0.4~ e5~ f5~ !0.92 g5~ g#5:0.2~ a4 | a5:8~ !0.84 g5:2 !0.82 f5:1~ d5~ | d5:7 !0.9 a4:1 !0.92 a4 d5~ !0.94 e5 f5~ | !0.96 g5:4 !0.94 f5:1~ e5~ c5+e5:4
    !0.9 f4+d5:0.667 c5:0.666 a4:0.667~ | e4+c5:6 !0.84 c5:2 r r | !0.58 d5:1 f5:2~ f5 f5:1 d5 f5:2~ f5 f5:1 | d5 f5:2~ f5 f5:1 !0.6 d5 f5:2~ f5 f5:1 | d5 f5:2~ f5
    f5:1 c5 f5:2~ f5 f5:1 | d5 !0.62 f5:2~ !0.64 f5 !0.66 f5:1 !0.68 d5 !0.7 f5:2~ !0.72 f5 !0.74 f5:1 | !0.76 d5 !0.74 f5:2~ !0.72 f5 !0.7 f5:1 d5 !0.68 f5:2~ !0.66
    f5 !0.64 f5:1 | d5 !0.66 f5:2~ !0.68 f5 !0.7 f5:1 !0.72 d5 f5:2~ !0.74 f5:1 !0.76 g5~ a5~ | !0.78 c5 e5:2~ !0.8 e5 !0.82 e5:1 c5 !0.84 e5:2~ !0.8 e5 !0.76 c6:1~
    | !0.74 c5 !0.72 e5:2~ !0.68 e5 !0.62 e5:1 !0.6 c5 e5:2~ !0.62 e5 e5:1 | f4+d5:2 f4+d5 r f4+d5* f4+d5* r | f4+a4 f4+a4 r f4+a4* f4+a4* r | f4+a4 !0.6 f4+a4 r
    f4+a4* f4+a4* r | f4+a4 f4+a4 r f4+a4* f4+a4* r | a3+f4 a3+f4 r !0.62 a3+f4* a3+f4* r | a3+f4 !0.64 a3+f4 r !0.7 a3+f4* !0.72 a3+f4* r | !0.76 b3:12 | !0.62 c4:6
    !0.6 bb3~ | !0.56 f4:2* f4* r !0.58 f4* e4* r | f4* !0.6 f4* r !0.62 f4* e4* r | !0.64 f4* !0.62 f4* r f4* !0.6 f4* r | !0.58 f4* f4* r !0.56 f4* f4* r | !0.54
    f4* f4* r f4* f4* r | f4:4* r:2 !0.52 f4:4* r:2 | f4:4* r:2 f4:4.311* r:2.389 | f4:21.6`,
  second: `!0.62 d4:1 f4:2~ f4 f4:1 d4 f4:2~ f4 f4:1 | d4 f4:2~ f4 f4:1 d4 f4:2~ f4 f4:1 | !0.6 d4 f4:2~ f4 f4:1 d4 f4:2~ f4 f4:1 | d4 f4:2~ f4 f4:1 d4 f4:2~ f4 f4:1 | d4 f4:2~
    !0.58 f4 f4:1 c4 f4:2~ !0.56 f4 f4:1 | !0.6 d4 !0.62 f4:2~ !0.64 f4 !0.66 f4:1 d4 !0.68 f4:2~ !0.7 f4 !0.72 f4:1 | d4 f4:2~ !0.7 f4 !0.68 f4:1 !0.66 d4 f4:2~
    !0.64 f4 !0.62 f4:1 | d4 !0.64 f4:2~ !0.66 f4 !0.68 f4:1 !0.7 d4 f4:2~ !0.72 f4 !0.74 f4:1 | !0.76 c4 e4:2~ !0.74 e4 e4:1 c4 !0.72 e4:2~ e4 !0.7 f4:1 | c4 !0.68
    e4:2~ !0.66 e4 !0.64 e4:1 c4 !0.62 e4:2~ !0.6 e4 !0.58 g4:1 | f4 a4~ a4 d5~ d5 a4~ f4 a4~ a4 d5~ d5 a4~ | f4 a4~ a4 d5~ d5 a4~ !0.6 f4 a4~ a4 d5~ d5 a4~ | f4 a4~
    a4 d5~ d5 a4~ f4 a4~ a4 c5~ c5 a4~ | f4 !0.62 a4~ a4 !0.64 d5~ !0.66 d5 a4~ !0.68 f4 !0.7 a4~ a4 !0.72 d5~ !0.74 d5 a4~ | !0.76 f4 !0.74 a4~ a4 !0.72 d5~ d5 !0.7
    a4~ f4 !0.68 a4~ a4 !0.66 d5~ !0.64 d5 a4~ | f4 !0.66 a4~ a4 !0.68 d5~ d5 !0.7 a4~ !0.72 f4 a4~ !0.74 a4 d5~ !0.76 d5 a4~ | !0.78 e4 g4~ !0.8 g4 c5~ !0.82 c5 g4~
    e4 !0.84 g4~ !0.82 g4 !0.8 c5~ !0.78 c5 !0.76 f4~ | !0.74 e4 !0.72 g4~ !0.7 g4 !0.68 c5~ !0.64 c5 !0.62 g4~ !0.6 e4 g4~ g4 !0.62 c5~ c5 g4~ | a3+f4:2 a3+f4 r
    a3+f4* a3+f4* r | a3+f4 a3+f4 r a3+f4* a3+f4* r | a3+f4 !0.6 a3+f4 r a3+f4* a3+f4* r | a3+f4 a3+f4 r a3+f4* a3+f4* r | a3+d4 a3+d4 r !0.62 a3+d4* a3+d4* r |
    a3+d4 !0.64 a3+d4 r !0.7 a3+d4* !0.72 a3+d4* r | !0.76 g3:6 !0.7 g#3~ | !0.62 a3 !0.6 g3~ | !0.56 a3:2* a3* r !0.58 bb3* bb3* r | a3* !0.6 a3* r !0.62 bb3* bb3*
    r | !0.64 a3* !0.62 a3* r a3* !0.6 a3* r | !0.58 a3* a3* r !0.56 a3* a3* r | !0.54 a3* a3* r a3* a3* r | a3:4* r:2 !0.52 a3:4* r:2 | a3:4* r:2 a3:4.311* r:2.389
    | a3:21.6`,
  viola: `!0.64 f3:1 a3~ a3 d4~ d4 a3~ f3 a3~ a3 d4~ d4 a3~ | f3 a3~ a3 d4~ d4 a3~ f3 a3~ a3 d4~ d4 a3~ | !0.6 f3 a3~ a3 d4~ d4 a3~ f3 a3~ a3 d4~ d4 a3~ | f3 a3~ a3 d4~ d4 a3~
    f3 a3~ a3 d4~ d4 a3~ | f3 a3~ a3 !0.58 d4~ d4 a3~ f3 a3~ a3 !0.56 c4~ c4 a3~ | !0.6 f3 !0.62 a3~ a3 !0.64 d4~ d4 !0.66 a3~ f3 !0.68 a3~ a3 !0.7 d4~ d4 !0.72 a3~
    | f3 a3~ !0.7 a3 d4~ !0.68 d4 a3~ !0.66 f3 a3~ !0.64 a3 d4~ !0.62 d4 a3~ | f3 !0.64 a3~ a3 !0.66 d4~ d4 !0.68 a3~ !0.7 f3 a3~ !0.72 a3 d4~ !0.74 d4 a3~ | !0.76
    e3 g3~ g3 !0.74 c4~ c4 g3~ e3 !0.72 g3~ g3 c4~ c4 !0.7 g3~ | e3 !0.68 g3~ g3 !0.66 e4~ e4 !0.64 g3~ e3 !0.62 g3~ g3 !0.6 e4~ !0.58 g3~ e3~ | !0.64 d3:2 r r d3* r
    r | d3+a3* r r d3* r r | !0.66 d3* r r a3* r r | d3* r r !0.74 d3* r r | !0.82 d3* r r !0.76 d3* r r | !0.7 d3* r r !0.78 d3* r r | !0.84 c3* r r !0.88 c3+g3* r
    r | !0.8 c3+g3* r r !0.66 c3+g3* r r | !0.62 d3 d3 r d3* d3* r | d3 d3 r d3* d3* r | d3 !0.6 d3 r a3* a3* r | d3 d3 r d3* d3* r | d3 d3 r !0.62 d3* d3* r | d3
    !0.64 d3 r !0.7 d3* !0.72 d3* r | !0.76 d3:6 !0.7 c#3~ | !0.62 c3 !0.6 c#3~ | !0.56 d3 !0.58 g3 | !0.6 d3 !0.64 g3 | !0.66 d3:12 | !0.6 d3 | !0.56 d3 | d3:2
    !0.54 c#3~ d3~ c#3~ d3~ c#3~ | d3 c#3~ d3~ c#3:2.078~ d3:2.233~ c#3:2.389~ | d3:21.6`,
  cello: `!0.6 d3:2* r r d3* r r | d3* r r d3* r r | !0.66 d3* r r d3* r r | d3+a3* r r d3* r r | d3+a3* r r !0.64 a2* r r | !0.66 d3+a3* r r !0.72 d3+a3* r r | !0.78 d3* r r
    !0.72 d3* r r | !0.68 d3+a3* r r !0.76 d3* r r | !0.82 c3* r r !0.8 c2+g2* r r | !0.76 c2+g2* r r !0.7 c3* r r | !0.78 a4:8 g4:2 f4:1~ d4~ | d4:7 !0.8 a3:1 a3
    d4~ d4 e4~ | f4:4 d4:2~ c4:4 a3:1 c4~ | d4:6 r:2 !0.9 d4:0.5 !0.92 a3~ bb3~ c4~ !0.94 d4:0.4~ e4~ f4~ g4~ !0.96 g#4~ | a4:8 !0.88 g4:2 !0.84 f4:1~ d4~ | d4:7
    !0.92 a3:1 !0.94 a3 d4~ !0.96 e4 f4~ | !0.98 g4:4 !1.02 f4:1~ e4~ e4:4 !0.98 e4:0.667 !0.96 c4:0.666~ a3:0.667~ | !0.94 c4:8 r:2 r | !0.84 a4:8 g4:2 f4:1~ d4~ |
    d4:7 a3:1 a3 d4~ d4 e4~ | f4:4 !0.82 d4:2~ c4:4 a3:1~ c4~ | d4:8 d4:0.5 a3~ bb3~ c4~ d4:0.4 e4~ f4~ g4~ g#4~ | a4:8 !0.84 g4:2 f4:1~ d4~ | d4:7 !0.92 a3:1 !0.94
    a3 d4~ !0.96 d4 e4~ | !0.98 f4:20 | !0.8 e4:2 eb4~ | !0.78 d4:8 !0.8 c4:2 bb3:1~ c4~ | !0.76 d4:8 !0.8 c4:2 bb3:1~ !0.82 c4~ | d4:8 !0.78 a3:2 g3:1~ !0.76 f3~ |
    d3:8 !0.74 a2:2 !0.72 g2:1~ f2~ | d2:2 a2~ g2:1~ f2~ d2:2 a2~ g2:1~ f2~ | d2:24.7 | | !0.7 d2:21.6` };
// Beethoven: bars 1 to 8 of the movement, then its last ten, which start like the ninth.
const CAVATINA = {
  violin: `r:4 r !0.76 bb3:3 !0.72 g4:1~ | !0.74 g4:6 g#4:2~ bb4~ g#4:1~ g4~ | g4 !0.76 f4:3~ r:4 r | !0.74 f4:6 !0.76 g4:2~ g#4~ g4:1~ f4~ | bb4:4 !0.8 d5~ !0.86 eb5~ | !0.9
    f5~ !0.94 g#4:6~ !0.8 g4:2~ | !0.76 g4 f4~ c5~ !0.78 bb4~ g#4~ g4~ | g4 !0.82 bb4:4~ !0.88 g4:2~ !0.84 f4~ !0.78 g4~ | !0.74 eb4:4 r !0.84 bb4 | !0.74 bb4:6
    !0.88 eb5:2 f5:4~ | !0.78 g5 r:2 !0.94 eb5 !0.92 f5:4 | !0.74 g#4:2 !0.76 g4~ !0.78 f4~ !0.8 c5~ !0.82 bb4~ !0.84 d5~ | !0.86 eb5:6 !0.92 eb5:2 !0.88 d5:4~ |
    !0.78 eb5:6 !0.94 eb5:1 !0.98 f5~ !0.96 f5:4 | !0.82 bb4:6 !0.76 g#4:2 !0.74 g4:1.333 !0.72 g#4:1.334 f4:1.333 | !0.7 f4:2 g4~ !0.72 eb4:4~ r | r:3.131 !0.78
    eb4:1.102 !0.8 eb5:7.225~ !0.76 bb4:2.642~ | !0.74 g#4:1.365 g4:7.26~ r:6.333 r:8.342`,
  second: `!0.74 g4:2 !0.76 bb4~ !0.78 c5~ !0.8 bb4~ !0.78 g#4~ !0.76 f4~ | !0.64 bb3:4 bb3 bb3 | c4:2 !0.66 b4 !0.7 d5~ !0.72 c5~ g#4~ !0.68 g4~ | !0.64 f4:4 eb4~ !0.66 d4~ |
    eb4 !0.7 bb3~ !0.76 bb3 | !0.8 bb3:2 !0.82 f4~ !0.84 d4:4~ !0.74 eb4~ | !0.66 c4:6 !0.68 g4:2~ f4~ eb4~ | eb4:6 !0.78 bb3~ | !0.72 bb3:2 !0.76 bb4:4~ !0.82 g4:2~
    f4~ !0.78 g4~ | !0.66 bb3:8 !0.8 bb3:4 | !0.7 bb3:2 !0.74 g4~ !0.8 g#4~ !0.86 g4~ !0.84 f4~ !0.76 g#3~ | !0.66 eb4 r !0.7 c4 !0.72 g#4~ !0.74 g4~ !0.76 f4~ |
    !0.78 eb4 !0.8 bb5 !0.82 c6~ !0.84 bb5~ !0.8 g#5~ !0.74 f5~ | !0.7 bb4 !0.76 bb4 !0.82 c5~ !0.86 bb4~ !0.88 g#4~ !0.8 f4~ | !0.74 eb4:8 !0.66 d4:4 | !0.62 d4
    !0.64 bb3:2~ g4~ g4 !0.66 g#4:1~ f4~ | f4:2.058 !0.68 g4:2.175~ !0.72 eb4:4.7 bb3:2.525 !0.68 bb3:2.642 | !0.66 bb3:5.633 !0.62 bb3+g4:2.992 !0.6 bb3+g4:3.108
    !0.58 bb3+g4:3.225 !0.56 bb3+g4:8.342`,
  viola: `!0.62 g3:8 !0.66 f3:2~ !0.64 d3~ | !0.6 eb3:4 d3~ eb3~ | c3:2 !0.62 g3~ !0.66 f3:4~ !0.68 c3:2~ !0.64 eb3~ | !0.6 d3 bb3:6~ !0.62 bb3:4 | bb3 !0.66 g#3~ !0.72 g3~ |
    !0.76 f3~ !0.8 f3 !0.7 eb3~ | !0.62 f3 g3:2~ !0.64 c4~ c4 bb3~ | eb3:8 !0.7 f3:4~ | !0.6 g3 !0.66 eb3+bb3 !0.7 f3+bb3 | !0.62 g3:2 !0.66 g3 !0.7 g#3~ !0.76 g3~
    f3~ !0.7 d3~ | !0.66 eb3 !0.7 bb3~ !0.76 c4~ !0.82 bb3~ !0.8 g#3~ !0.72 d3~ | !0.62 eb3 r !0.66 g#3:4 !0.7 bb3:2~ !0.72 g#3~ | !0.74 g3 !0.76 g3 !0.78 g#3~ !0.8
    g3~ !0.76 f3~ !0.7 bb3~ | !0.66 eb3 !0.72 bb3:4 !0.82 bb3:2 !0.84 bb3 !0.76 g#3~ | !0.7 g3:4 !0.66 eb3~ !0.62 f3~ | !0.58 f3 !0.6 g3:2~ eb3~ eb3 !0.62 f3:1~ d3~
    | d3:2.058 !0.64 eb3:2.175~ !0.68 g#3:2.292~ !0.7 bb3:2.408~ !0.68 g3:2.525 !0.64 g3:2.642 | !0.62 g3:5.633 !0.58 eb3+g3:2.992 !0.56 eb3+g3:3.108 !0.54
    eb3+g3:3.225 !0.52 eb3+g3:8.342`,
  cello: `!0.62 eb2:4 !0.66 e2~ f2:2~ !0.64 bb2~ | !0.62 eb3 eb2~ f2:4~ g2~ | g#2:6 !0.7 g#2:2 g#2 !0.66 a2~ | !0.62 bb2:4 eb2+bb2 !0.64 f2+bb2:2 g#2 | g2:4 !0.68 f2~ !0.74
    eb2~ | !0.78 d2~ !0.82 b2~ !0.72 c3~ | !0.64 g#2 e2~ !0.66 f2:2~ g2~ | bb2:4 !0.72 c2+bb2 d2+bb2 | !0.6 eb2+bb2 !0.66 c2+bb2 !0.7 d2+bb2 | !0.64 eb2+bb2:2 !0.68
    bb2 !0.72 c3~ !0.78 bb2~ g#2~ !0.72 f2~ | !0.68 eb2 !0.72 eb3~ !0.78 d3~ !0.84 eb3~ !0.82 bb2:4 | !0.64 c3:2 r !0.68 g#3 r !0.72 bb3:4 | !0.76 bb3:6 !0.82 eb4:2
    !0.78 f4:4~ | !0.68 g4:2 !0.74 g2 !0.8 g#2~ !0.84 g2~ !0.86 f2~ !0.78 d2~ | !0.72 c#2 !0.7 c2:4~ !0.66 b2:2~ !0.64 bb2:4~ | !0.6 bb2 !0.62 eb3~ r:2 !0.64 bb3 |
    g#3:2.058~ !0.66 g3:2.175~ !0.7 f3:2.292~ !0.72 g3:2.408~ !0.7 eb3:2.525 !0.66 eb3:2.642 | !0.64 eb3:5.633 !0.6 eb2+bb2:2.992 !0.58 eb2+bb2:3.108 !0.56
    eb2+bb2:3.225 !0.54 eb2+bb2:8.342` };
// Debussy: bars 1 to 27 of the movement, its first part.
const ANDANTINO = {
  violin: `r:12 | r | r | r | !0.78 f4:2 f#4:3~ f4:1~ f4:2 g#4:3~ f4:1~ | f4 bb4~ g#4:2~ f#4:1~ f4~ f4 eb4~ f4:2~ c#4~ | eb4 f4:3~ eb4:1~ c#4 a3~ b3~ c#4:2~ e4:1~ | !0.8 eb4:2
    !0.82 f4:3 !0.86 eb4:1~ f#4:2 g#4:3 !0.8 bb4:1~ | !0.78 f4:2 f#4:3~ f4:1~ f4:2 g#4:3~ f4:1~ | !0.8 f4 bb4~ g#4:2~ f#4:1~ f4~ f4 eb4~ f4:2~ c#4~ | c5 !0.82 bb4:3
    !0.84 g4:1~ !0.86 g#4 g4~ !0.88 f4~ eb4~ f4~ !0.9 g#4~ | c5:2 !0.92 bb4:3 !0.94 f#4:1~ !0.96 f#5:2 !0.94 eb5:3 !0.84 c5:1~ | !0.66 b4:18 | !0.74 f5:1 bb5~ !0.72
    g#5:2 !0.7 f#5:1 f5~ | !0.8 f5 c#5~ !0.78 c#5:2 bb4:3~ !0.76 f#4:1~ !0.74 f#4:2 c#4~ | r !0.72 f#4 !0.74 c#4~ r f#4 !0.76 c#4~ | !0.64 eb4:8 g#4:2~ f4~ | eb4:8
    !0.66 g#4:2~ c5~ | b4:8 e5:2~ c#5~ | b4:8 !0.76 e5:2~ !0.78 g#5:4~ | !0.94 bb5:3~ !0.98 g#5:1~ f#5 !1 g#5~ bb5~ !1.02 b5~ !1.04 bb5~ f#5~ | g#5:2 bb5:3~ g#5:1~
    !1.02 f#5 !1 g#5~ bb5~ !0.98 c6~ !0.96 bb5~ !0.94 f#5~ | !0.92 eb5 f5~ !0.9 f#5~ !0.88 g#5~ !0.86 f#5~ eb5~ !0.84 bb4 !0.82 c5~ !0.8 c#5~ !0.78 eb5~ c#5~ !0.76
    bb4~ | !0.58 f4:14 | !0.7 f#4:3 f4:1~ f4:2.058 g#4:3.307 f4:1.16~ | f4:1.19 bb4:1.218~ g#4:2.525~ f#4:1.307~ !0.68 f4:1.335~ f4:22.3`,
  second: `!0.76 g3:2 a3:3~ g3:1~ g3:2 b3:3~ g3:1~ | g#3:12 | r | r | !0.6 c#4:24 | | bb3:2 c4~ bb3~ a3:6 | !0.62 bb3:2 !0.64 b3~ !0.66 c4~ !0.68 c#4~ eb4~ !0.64 f#4~ | !0.6
    c#4:24 | | !0.62 e4:4 !0.66 c#4:2~ !0.68 c4 !0.7 c#4~ g#3~ | !0.72 eb4:6 !0.78 bb4:4 !0.68 g#4:2~ | !0.62 g#4:18 | !0.7 b4:6~ | !0.68 bb4:1 a4~ !0.66 f#4:2~ f4~
    !0.64 eb4:1 d4~ !0.62 b3:2~ a3~ | r !0.6 b3 !0.62 a3~ r b3 !0.64 a3~ | !0.76 bb3 c4:3~ bb3:1~ g#3 bb3~ c4~ c#4~ c4~ g#3~ | bb3:2 c4:3~ bb3:1~ !0.78 g#3 bb3~ c4~
    c#4~ eb4~ f4~ | !0.76 f#4:2 g#4:3~ f#4:1~ e4 f#4~ g#4~ a4~ g#4~ e4~ | f#4:2 !0.78 g#4:3~ !0.82 f#4:1~ !0.84 e4 !0.86 f#4~ g#4~ !0.88 a4~ b4~ !0.9 c#5~ | !0.82
    d5:6 !0.88 eb5~ | !0.94 eb5:4 d5:2~ !0.92 c#5:1 !0.9 eb5~ f5~ !0.88 f#5~ !0.86 f5~ !0.84 c#5~ | !0.82 bb4 c5~ !0.8 c#5~ !0.78 eb5~ !0.76 c#5~ bb4~ !0.74 f4:6 |
    !0.58 b3:12 | c#4:12.525~ | !0.56 c#4+f4:29.875`,
  viola: `r:12 | r | !0.74 g3:2 a3:3~ g3:1~ g3:2 b3:3~ g3:1~ | g#3:6 !0.72 a3:12~ | !0.6 bb3:6~ | b3~ bb3~ | f#3:2 g#3~ f#3~ e3:6 | !0.62 f#3:2 !0.64 g#3~ !0.66 a3~ !0.68 bb3~
    c4~ !0.64 eb4~ | !0.6 b3:6 bb3~ | !0.62 b3 bb3~ | g#3:2 !0.64 g3~ !0.66 e3~ !0.68 f3:6 | !0.72 c#4 !0.78 f#4~ | !0.62 eb4 d4~ | eb4 !0.7 c#4~ | !0.64 c#4:2 !0.62
    bb3:4~ !0.6 f#3:2 !0.58 eb3~ e3~ | r !0.56 eb3 !0.58 e3~ r eb3 !0.6 e3~ | !0.7 c#3 eb3:3~ c#3:1~ c3 c#3~ eb3~ f3~ eb3~ c3~ | c#3:2 eb3:3~ c#3:1~ !0.72 c3 c#3~
    eb3~ f3~ f#3~ r | !0.62 d4:22 | !0.74 g#4:2 | !0.78 b4:18 | !0.88 bb4:1 !0.86 c5~ c#5~ !0.84 eb5~ !0.82 c#5~ !0.8 bb4~ | !0.78 f#4 g#4~ !0.76 bb4~ !0.74 c5~
    !0.72 bb4~ f#4~ !0.7 c#4:6 | !0.58 c#4:12 | a3:12.525~ | !0.56 g#3:29.875`,
  cello: `r:12 | r:2 !0.68 e2* b2* g#3* e4* r | r:12 | r | !0.6 c#2:24 | | c#2 | | c#2 | | !0.62 c#3:4 !0.66 bb2:2~ !0.68 f2 !0.7 bb2~ c#3~ | !0.72 g#3 !0.74 f#3~ !0.76 eb3~
    !0.78 c#4 !0.76 c4~ !0.68 eb4~ | !0.82 f4 f#4:3~ f4:1~ f4:2 g#4:3~ f4:1~ | f4 !0.84 bb4~ g#4:2~ !0.88 f#4:1~ f4~ !0.9 f4 !0.88 eb4~ f4:2~ !0.86 c#4~ | !0.64
    f#3:1 f3~ !0.62 eb3:2 c#3~ !0.6 b2:1 bb2~ !0.58 a2:4 | r:2 !0.56 a2:4 r:2 !0.58 a2:4 | !0.6 f#2:20 | r:2 !0.62 f#3:1 g#3~ | !0.74 a3:2 b3:3~ a3:1~ g#3 a3~ b3~
    c#4~ b3~ g#3~ | a3:2 !0.76 b3:3~ !0.8 a3:1~ !0.82 g#3 !0.84 a3~ b3~ !0.86 c#4~ d4~ !0.88 e4~ | !0.78 f4:6 !0.84 f#4~ | !0.9 f4:4 bb3:2~ !0.88 eb4:3 !0.84 f4:1~
    !0.82 f#4:2~ | !0.78 c4:3 !0.74 c#4:1~ !0.72 eb4:2~ !0.7 g#3:6 | !0.76 g#3:2 a3:3~ g#3:1~ g#3:2 b3:3~ g#3:1~ | !0.6 f#3:12.525 | !0.58 c#3:29.875~` };
// Ravel: bars 1 to 23 of the first movement, then its last thirty, with the second theme in octaves of the first violin and the viola.
const ALLEGRO = {
  violin: `!0.8 a4:4 g4:2~ a4~ e4:4 !0.82 d4~ | a4:2 f4~ c5~ e5~ d5:8~ | !0.86 f5:4 !0.88 e5:2~ a5~ !0.9 g5:4 !0.92 f5:2~ !0.94 e5~ | d5 !0.92 a5~ !0.9 c6:12 | !0.76 eb6:4
    bb5:2~ eb6~ f5:4 eb5~ | !0.78 g#5:2 c#5~ c#5 f5~ bb4:4 g#4~ | g#4:2 !0.8 c5~ f4:4 !0.82 g#4:2 !0.84 c5~ f4:6 | d4:2 !0.82 eb4~ !0.8 f4~ !0.78 g4:4~ r | !0.76 d6
    !0.8 a5~ !0.82 g5~ !0.86 f5~ | !0.88 e5 !0.86 d5:2~ !0.84 e5~ f5 !0.82 g5~ a5:4~ | !0.62 a3 !0.64 b3~ !0.68 c4~ !0.7 d4~ | !0.72 c4:8 !0.68 b3:4~ !0.66 f4 |
    !0.82 d6 !0.84 a5~ !0.86 g5~ !0.88 f5~ | !0.7 a3 !0.72 b3~ !0.74 c4~ !0.76 d4~ | !1.06 d6 !1.04 a5~ !1 g5~ !0.98 f5~ | !0.74 a3 !0.72 b3~ !0.68 c4~ !0.66 d4~ |
    !0.78 c6 !0.8 a5~ !0.82 e5 !0.86 d5~ | !0.88 a5:2 f5~ !0.9 c6~ !0.92 e6~ d6:8 | !0.96 f6:4 !0.94 e6:2~ !0.92 a6~ g6:4 !0.9 f6:2~ !0.88 e6~ | d6:4 !0.86 c6:2~
    !0.84 f6~ d6:4 !0.82 c6:2~ !0.8 bb5~ | !0.76 a5:12 !0.74 f5:4 | a5:12 !0.72 f5:4 | a5:12 !0.7 f5:4 | !0.74 a5 e6:8~ d6:1.333 e6:1.334~ f6:1.333~ | e6:4 d6:2~ c6~
    bb5:4 c6:2~ d6~ | e6:12 d6:1.333 e6:1.334~ f6:1.333~ | e6:4 d6:2~ c6~ bb5:4 c6:2~ d6~ | d6:10 bb5:2 c6~ d6~ | d6:4 bb5:2~ a5~ f5:4 g5~ | a5:10 !0.8 f5:2 !0.82
    g5~ !0.84 a5~ | !0.82 a5:12 !0.76 e5:4~ | !0.78 g5:12 f5:4~ | c5~ a4:8 g4:4~ | g5:12 f5:4~ | c5~ a4:8 g4:4~ | g5:12 f5:4~ | g5:8 f5:4~ g5:8 | f4:4~ !0.76 g4:8~ |
    f4:4 g4:8~ !0.74 g#4:12~ | !0.72 a4:8~ | !0.68 bb4:4 g#4:2~ !0.7 a4~ f4:4 g#4~ | bb4:2 !0.72 g#4~ g#4 bb4~ f4:4 g#4~ | !0.74 bb4 g#4:2~ f4~ g#4:4 !0.76 bb4:2~
    c#5~ | !0.78 eb5:12.405 !0.82 c#5:1.428 !0.84 eb5:1.439~ f5:1.448~ | eb5:13.485 !0.9 c#5:1.548 eb5:1.559~ f5:1.568~ | !0.92 eb5:4.765 c#5:2.416~ !0.9 b4:2.439~
    c#5:4.945 eb5:2.506~ f5:2.529~ | f#5:5.125 !0.88 e5:2.596~ c#5:2.619~ e5:5.305 !0.86 f#5:2.686~ a5:2.709~ | c#6:5.485 !0.82 b5:2.776~ !0.8 a5:2.799~ !0.78
    b5:5.665 !0.76 c#6:2.866~ !0.74 f6:2.889~ | !0.72 g6:5.845 !0.76 f6:2.956~ !0.78 g6:2.979~ !0.76 c6:6.025 !0.74 bb5:6.115~ | !0.7 g6:3.091 !0.72 f6:3.114~ !0.74
    f6:3.136 !0.76 g6:3.159~ !0.74 c6:6.385 !0.72 bb5:6.475~ | !0.68 g6:13.22 !0.66 f6:6.745~ a5:6.835~ | b4+a5:13.94 !0.64 b4+g5:7.105 b4+a5:7.195 | !0.62 c6:33.68`,
  second: `!0.64 a3:4 bb3~ c4~ !0.66 d4~ | e4~ f4~ g4~ !0.68 a4~ | !0.7 bb4~ !0.72 c5~ !0.74 d5~ !0.76 e5~ | !0.78 f5~ !0.74 g5~ !0.7 d5:2 !0.68 a5~ !0.66 g5:4 | !0.6 f5 eb5~
    c5~ bb4~ | !0.62 g#4 g4~ f4~ c#4~ | d4 !0.64 c4~ !0.66 eb4 !0.68 c4~ | bb3 !0.66 g#3~ !0.62 bb3:8~ | !0.6 a3:4 !0.64 b3~ !0.66 c4~ !0.7 d4~ | !0.72 c4:8 !0.68
    b3:4~ !0.66 f4 | !0.82 d6 !0.84 a5~ !0.88 g5~ !0.9 f5~ | !0.92 e5 !0.9 d5:2~ !0.88 e5~ f5 !0.86 g5~ a5:4 | !0.62 a3 !0.64 b3~ !0.66 c4~ !0.68 d4~ | !0.9 d6 !0.92
    a5~ !0.94 g5~ !0.96 f5~ | !0.86 a3 !0.84 b3~ !0.8 c4~ !0.78 d4~ | !0.94 d6 !0.92 a5~ !0.88 g5~ !0.86 f5~ | !0.66 c5 !0.68 a4 !0.7 e4+a4 !0.74 d4+a4 | !0.76 e4+a4
    !0.78 f4 !0.8 g4~ !0.82 a4~ | !0.84 bb4 !0.82 c5~ !0.8 d5~ !0.78 e5~ | !0.76 f5 !0.74 g5~ !0.72 a5~ !0.7 e5~ | r b4 !0.68 c#5:8~ | r:4 b4 !0.66 c#5:8~ | r:4 b4
    !0.64 c#5:8~ | !0.56 a4:4 f4~ a4 f4~ | a4:6 f4~ g4:2 e4~ | a4:4 f4~ a4 f4~ | a4:6 f4~ g4:2 e4~ | g4:4 eb4~ g4 eb4~ | g4 eb4~ a4 eb4~ | b3:1 f4~ !0.58 a4~ f5~ f5
    !0.6 a4~ f4~ b3~ !0.62 b3 f4~ a4~ !0.64 f5~ f5 !0.66 a4~ f4~ b3~ | !0.64 bb3 e4~ a4~ e5~ !0.62 e5 a4~ e4~ !0.6 bb3~ bb3 e4~ !0.58 a4~ e5~ e5 !0.56 a4~ e4~ !0.58
    bb3~ | !0.6 a4:4 f4~ a4~ f4~ | a4:6~ f4~ g4:2 eb4~ | a4:4 f4~ a4~ f4~ | a4:6~ f4~ g4:2 eb4~ | a4:4 f4~ a4~ f4~ | a4~ f4~ a4~ f4~ | b3:48 | | | !0.54 b3:40 | |
    !0.6 c#4:4 !0.62 b3~ | !0.64 eb4:4.045 !0.66 c#4:2.056~ eb4:2.079~ !0.68 bb3:4.225 g#3:4.315~ | !0.7 eb4:2.191 !0.72 c#4:2.214~ c#4:2.236 eb4:2.259~ !0.74
    bb3:4.585 !0.76 g#3:4.675~ | !0.78 eb4:9.62 !0.76 c#4:9.98~ | c#4:21.04 | !0.72 b3:22.48 | !0.58 a3+a4:14.781 !0.6 g3+g4:5.052 !0.58 a3+a4:2.039 bb3+bb4:2.048 |
    !0.56 a3+a4:15.681 !0.58 g3+g4:5.352 !0.56 a3+a4:2.159 bb3+bb4:2.168 | !0.54 a3+a4:19.965 r:6.835 | !0.52 d4+f5:28.24 | !0.48 a4+f5:33.68`,
  viola: `!0.62 c3:8 g3:4~ !0.64 f3~ | bb3:16 | !0.68 d4:8 !0.72 f4:4~ !0.74 bb4~ | !0.76 bb4:16 | !0.58 c#5:2 g#4~ g4:4 g#4 g4~ | !0.6 f4 eb4~ c#4~ bb3:8 | !0.62 g#3:4~ !0.64
    f3~ !0.66 eb3~ | d3 !0.64 c3~ !0.6 d3~ !0.58 g3~ | f4:8 !0.64 g#4:16 | !0.66 a4:4 !0.64 c#5~ | !0.62 f4:8 !0.68 g#4:16 | a4:4 !0.66 c#5~ | !0.62 f4:8 !0.66 g#4 |
    !0.7 f4 !0.74 g#4 | !0.86 f4 !0.8 g#4 | !0.74 f4 !0.68 bb3 | !0.66 a3:4 !0.68 g3:2~ !0.7 a3~ g3:4 !0.74 f3~ | !0.76 bb3:16 | r | r:4 !0.74 bb4:12 | !0.62 a4:8
    !0.6 b3+f4:12 | r:4 !0.58 b3+f4:12 | r:4 !0.56 b3+f4:8 | !0.68 a3:4 e4:8~ d4:1.333 e4:1.334~ f4:1.333~ | e4:4 d4:2~ c4~ bb3:4 c4:2~ d4~ | e4:12 d4:1.333
    e4:1.334~ f4:1.333~ | e4:4 d4:2~ c4~ bb3:4 c4:2~ d4~ | d4:10 bb3:2 c4~ d4~ | d4:4 bb3:2~ a3~ f3:4 g3~ | a3:10 !0.74 f3:2 !0.76 g3~ !0.78 a3~ | !0.76 a3:8 r |
    !0.72 a3:4 eb4:8~ d4:1.333 eb4:1.334~ f4:1.333~ | eb4:4 d4:2~ c4~ bb3:4 c4:2~ d4~ | eb4:12 d4:1.333 eb4:1.334~ f4:1.333~ | eb4:4 d4:2~ c4~ bb3:4 c4:2~ d4~ |
    eb4:12 d4:1.333 eb4:1.334~ f4:1.333~ | eb4:12 d4:1.333 eb4:1.334~ f4:1.333~ | eb4:12 !0.7 d4:1.333 eb4:1.334~ f4:1.333~ | eb4:12 !0.68 d4:1.333 eb4:1.334~
    f4:1.333~ | eb4:12 !0.66 d4:1.333 eb4:1.334~ f4:1.333~ | !0.54 eb4:12 !0.56 d4:1.333 eb4:1.334~ f4:1.333~ | eb4:12 !0.58 d4:1.333 !0.6 eb4:1.334~ f4:1.333~ |
    eb4:8 f4:4 !0.62 eb4~ | !0.64 bb4:12.405 !0.68 g#4:4.315 | !0.7 bb4:13.485 !0.76 g#4:4.675 | !0.78 bb4:9.62 !0.76 g#4:9.98~ | f#4:10.34 !0.74 g#4:5.305 !0.72
    f#4:5.395~ | f4:11.06 !0.64 g4:5.665 !0.62 f4:5.755~ | !0.58 b3:2.911 !0.6 c4:8.869~ !0.62 c#4:12.14 | !0.56 c4:12.5 !0.6 c#4:12.86 | !0.54 c4:19.965 r:6.835 |
    r:13.94 !0.5 b3:3.541* f4:3.564* a4:3.586* d5:3.609* | !0.48 f5:7.285* a3+f4:7.375* r:7.465 !0.46 a3+f4:11.555*`,
  cello: `!0.64 f2:4 g2~ a2~ !0.66 bb2~ | c3 d3~ e3~ !0.68 f3~ | !0.7 g3 !0.72 a3~ !0.74 bb3~ !0.76 c4~ | !0.78 d4 !0.74 e4~ !0.7 f4~ !0.66 e4~ | !0.6 eb4:8 c#4~ | !0.62 c4:4
    bb3~ g#3 f3:8 | !0.64 eb3:4~ !0.66 c3~ !0.68 g#2~ | g#2:8 !0.62 g2~ | !0.6 g2+d3 !0.66 bb2+f3 | !0.72 d3:12 !0.66 bb2+f3:4 | !0.62 g2+d3:8 !0.68 bb2+f3 | !0.72
    d3:12 !0.66 bb2+f3:4 | !0.62 g2+d3:8 !0.66 bb2 | !0.7 g2+d3 !0.74 bb2 | !0.86 g2+d3 !0.8 bb2 | !0.74 g2+d3 !0.68 c3 | !0.64 f2 !0.68 a2:4~ !0.72 bb2~ | !0.74 c3
    !0.76 d3~ !0.78 e3~ !0.8 f3~ | !0.82 g3 !0.8 a3~ !0.78 bb3~ !0.76 c4~ | !0.74 d4 !0.72 e4~ !0.7 f4~ !0.68 g4~ | !0.62 a4~ r r:8 | !0.6 g2:4* r r:8 | r !0.56
    g2:4* r | r !0.6 c3* f2* r | r:16 | r:4 c3* f2* r | r:16 | r:4 bb2* eb2* r | r:16 | r:4 !0.62 d3* !0.66 g2* r | r c3* !0.64 c2* r | r c3* f2* r | r:8 g2+d3:4* r
    | r c3* f2* r | r:8 g2+d3:4* r | r c3* f2* r | r:16 | c#3:48 | | | !0.56 c#3 | | | !0.66 b2+f#3:12.405 !0.7 b2+f3:4.315 | !0.72 b2+f#3:13.485 !0.78 b2+f3:4.675 |
    !0.8 b2+f#3:9.62 !0.78 b2+f3:9.98 | a2+e3:21.04 | !0.74 g2+d3:22.48 | !0.6 f2+c3:11.78 !0.64 eb2+bb2:12.14 | !0.58 f2+c3:12.5 !0.62 eb2+bb2:12.86 | !0.56
    f2+c3:19.965 r:6.835 | r:3.451 !0.54 g2:3.474* !0.52 d3:3.496* a3:3.519* r:14.3 | r:7.285 !0.5 f2+c3:7.375* r:7.465 !0.48 f2+c3:11.555*` };
const QUARTETS = [
  { id: 'contrapunctus', title: 'Contrapunctus I', by: 'J. S. Bach', note: 'The Art of Fugue, by violin, viola, cello and bass. Bow and fingers follow a real quartet, measured note by note.', bpm: 116, phrase: 64, vib: .7, parts: FUGUE },
  { id: 'contrapunctus9', title: 'Contrapunctus IX', by: 'J. S. Bach', note: 'The Art of Fugue, a running theme around the one of the first, by violin, viola, cello and bass.', bpm: 184, phrase: 64, vib: .6, parts: FUGUE9 },
  { id: 'fugue2', title: 'Fugue in C minor', by: 'J. S. Bach', note: 'The Well-Tempered Clavier, Book I: three voices for viola, violin and cello, as they come in, and the bass for the last theme.', bpm: 76, phrase: 64, vib: .5, parts: FUGUE2 },
  { id: 'fugue16', title: 'Fugue in G minor', by: 'J. S. Bach', note: 'The Well-Tempered Clavier, Book I: four voices for viola, violin, bass and cello, as they come in.', bpm: 66, phrase: 64, vib: .6, parts: FUGUE16 },
  { id: 'air', title: 'Air', by: 'J. S. Bach', note: 'Orchestral Suite No. 3, by two violins, viola and cello. Its phrasing is that of two real players, its vibratos those of string players.', bpm: 32, phrase: 32, vib: .85, parts: AIR },
  { id: 'maiden', title: 'Death and the Maiden', by: 'F. Schubert', note: 'Quartet D. 810, the theme of the Andante, for two violins, viola and cello.', bpm: 92, phrase: 64, vib: .6, parts: MAIDEN },
  { id: 'romanze', title: 'Romanze', by: 'J. Brahms', note: 'Quartet Op. 51 No. 1, the opening and the close, for two violins, viola and cello.', bpm: 52, phrase: 48, vib: .9, parts: ROMANZE },
  { id: 'cavatina', title: 'Cavatina', by: 'L. van Beethoven', note: 'Quartet Op. 130, the opening and the close, for two violins, viola and cello.', bpm: 46, phrase: 48, vib: .8, parts: CAVATINA },
  { id: 'nocturne', title: 'Notturno', by: 'A. Borodin', note: 'Quartet No. 2, the theme by the cello, then by the first violin.', bpm: 66, phrase: 48, vib: 1, parts: NOCTURNE },
  { id: 'lento', title: 'Lento', by: 'A. Dvořák', note: 'Quartet Op. 96, the “American”, the opening and the close.', bpm: 56, phrase: 48, vib: .9, parts: LENTO },
  { id: 'andantino', title: 'Andantino', by: 'C. Debussy', note: 'Quartet Op. 10, the first part of the slow movement.', bpm: 54, phrase: 48, vib: .7, parts: ANDANTINO },
  { id: 'allegro', title: 'Allegro moderato', by: 'M. Ravel', note: 'Quartet in F, the two themes and the close of the first movement.', bpm: 104, phrase: 64, vib: .7, parts: ALLEGRO },
];
// The voices of an instrument. The second violin has no tab: its voices are in the violin's pieces, for the page to play and the
// checks to cover, in a group that the list does not show.
const voices4 = id => QUARTETS.flatMap(({ parts, ...p }) => [id, ...id === 'violin' ? ['second'] : []].filter(v => parts[v]).map(v => ({ ensemble: true, start: .8, lead: .3, release: .5, ...p,
  score: parts[v], ...v === 'second' ? { id: `${p.id}-2`, group: 'Second violin' } : { group: 'Quartet' } })))
  .map(p => TAKES[`${id} ${p.id}`] ? { ...p, replay: `${id} ${p.id}` } : p); // measured gestures (takes.js)
const FAMILY_PIECES = {
  violin: [...PIECES, ...voices4('violin')],
  viola: [{ ...PRELUDE, shift: 12, note: `${PRELUDE.note} Here an octave higher, as violists play it.` },
    onViola('jupiter', true), onViola('chaconne', 'G minor'), onViola('caprice', 'D minor'), onViola('summer', 'C minor'),
    onViola('open', '', { note: 'C3, G3, D4 and A4, with one bow stroke each.' }), onViola('crescendo', '', { note: 'One D4, from pianissimo to fortissimo and back.' }),
    onViola('legato'), onViola('staccato'), onViola('solo'), ...voices4('viola')],
  cello: [PRELUDE, onCello('jupiter', true), onCello('chaconne', 'G minor'), onCello('caprice', 'D minor'), onCello('summer', 'C minor'),
    onCello('open', '', { note: 'C2, G2, D3 and A3, with one bow stroke each.' }), onCello('crescendo', '', { note: 'One D3, from pianissimo to fortissimo and back.' }),
    onCello('legato'), onCello('staccato'), onCello('solo'), ...voices4('cello')],
  bass: [
    // The theme as the cellos and basses give it alone the first time, with the F# of its twelfth bar before the beat
    { id: 'joy', group: 'Repertoire', title: 'Ode to Joy', by: 'L. van Beethoven', note: 'Symphony No. 9, the theme as the basses first give it.', bpm: 138, phrase: 64, start: .6, lead: .2, vib: .5, release: .3,
      score: `!.7 f#2:4 f#2~ g2 a2~ | a2 g2~ f#2 e2~ | d2 d2~ e2 f#2~ | f#2:6 e2:2~ e2:8 | f#2:4 f#2~ g2 a2~ | a2 g2~ f#2 e2~ | d2 d2~ e2 f#2~ | e2:6 d2:2~ d2:8
        | !.8 e2:4 e2~ f#2 d2~ | e2 f#2:2~ g2~ f#2:4 d2~ | e2 f#2:2~ g2~ f#2:4 e2~ | d2 e2~ a1 !1 f#2:8 !.9 f#2:4~ g2 a2~ | a2 g2~ f#2 e2~ | d2 d2~ e2 f#2~ | !.8 e2:6 d2:2~ !.7 d2:8` },
    onBass('jupiter', true), onBass('caprice', true, { score: score('caprice', ['a3+e4+c5+a5:9>', 'a3:9>']), note: 'Theme, variation 1 and the pizzicato of variation 9. Here two octaves lower.' }),
    onBass('summer', true, { score: score('summer', ['g3+d4+bb4+g5:8>', 'g3:8>']) }),
    { ...onBass('open', ''), shift: 0, note: 'E1, A1, D2 and G2, with one bow stroke each.', score: '!1.1 e1:7.6 a1 d2 g2' },
    onBass('crescendo', '', { shift: -31, note: 'One D2, from pianissimo to fortissimo and back.' }),
    onBass('legato'), onBass('staccato'), onBass('solo', '', { note: 'Long line, fast run and staccato.', score: score('solo', ['a4+e5:4/1', 'a4:4']) }), ...voices4('bass')],
};
