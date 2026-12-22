declare name "Cremona Cello";
declare description "A physically modelled cello: the model of the violin (dsp/cremona.dsp) with the strings, the body and the range of a cello";
declare author "Faust port of georgi/violin (reference/index.html), changed into a cello";
declare version "0.1";
declare options "[midi:on]";
// Same knobs and note controls as dsp/cremona.dsp; the key goes from C2 (36) to A5 (81).
process = component("cremona.dsp")[ins = library("cello.lib");];
