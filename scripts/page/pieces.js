// ── The pieces of the other instruments (scripts/page/pieces.js) ──
// The violin's go down with the open strings, a fifth for the viola and a twelfth for the cello: each string then plays
// what the violin's string plays, chords included.
const lower = (shift, how) => (id, key, more = {}) => { const p = PIECES.find(p => p.id === id); return { ...p, shift, ...(key && { note: `${p.note} Here ${key === true ? how : `in ${key}`}.` }), ...more }; };
const onCello = lower(-19, 'a twelfth lower'), onViola = lower(-7, 'a fifth lower');
// Pitches and slurs of the ten bars checked against the Mutopia Project edition
const PRELUDE = { id: 'prelude', group: 'Repertoire', title: 'Prélude', by: 'J. S. Bach', note: 'Suite No. 1 for cello solo, the first ten bars and a closing chord.', bpm: 66, phrase: 32, start: .8, lead: .2, vib: .35, release: .4,
  score: `${rep('!1 g2:1 !.85 d3~ b3~ a3 b3 d3 b3 d3', 2)} | ${rep('!1 g2 !.87 e3~ c4~ b3 c4 e3 c4 e3', 2)} | ${rep('!1.05 g2 !.9 f#3~ c4~ b3 c4 f#3 c4 f#3', 2)}
    | !1 g2 !.87 g3~ b3~ a3 b3 g3 b3 g3 !1 g2 !.87 g3~ b3~ a3 b3 g3 b3 f#3 | !1 g2 !.87 e3~ b3~ a3 b3 g3 f#3 g3 e3 g3 f#3 g3 b2 d3 c#3 b2
    | ${rep('!1.05 c#3 !.92 g3~ a3~ g3 a3 g3 a3 g3', 2)} | !1.1 f#3 !1 a3~ d4~ c#4 d4 a3 g3 a3 f#3 a3 g3 a3 d3 f#3 e3 d3
    | ${rep('!1.05 e2 !.9 b2~ g3~ f#3 g3 b2 g3 b2', 2)} | !1.05 e2 !.95 c#3~ d3~ e3 d3 c#3 b2 a2 g3 f#3~ e3~ d4 c#4 b3 a3 g3
    | =62 !1.05 f#3 e3~ d3~ d4 a3 d4 f#3 a3 =54 !.95 d3 e3~ f#3~ a3 =46 g3 f#3 e3 d3 | !1.15 g2+b3+g4:12` };
const FAMILY_PIECES = {
  violin: PIECES,
  viola: [{ ...PRELUDE, shift: 12, note: `${PRELUDE.note} Here an octave higher, as violists play it.` },
    onViola('jupiter', true), onViola('chaconne', 'G minor'), onViola('caprice', 'D minor'), onViola('summer', 'C minor'),
    onViola('open', '', { note: 'C3, G3, D4 and A4, with one bow stroke each.' }), onViola('crescendo', '', { note: 'One D4, from pianissimo to fortissimo and back.' }),
    onViola('legato'), onViola('staccato'), onViola('solo')],
  cello: [PRELUDE, onCello('jupiter', true), onCello('chaconne', 'G minor'), onCello('caprice', 'D minor'), onCello('summer', 'C minor'),
    onCello('open', '', { note: 'C2, G2, D3 and A3, with one bow stroke each.' }), onCello('crescendo', '', { note: 'One D3, from pianissimo to fortissimo and back.' }),
    onCello('legato'), onCello('staccato'), onCello('solo')],
};
