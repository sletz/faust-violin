declare name "Cremona Cello";
declare description "A physically modelled cello: the model of the violin (dsp/bowedstrings.lib) with the strings, the body and the range of a cello";
declare author "Faust port of georgi/violin (reference/index.html), changed into a cello";
declare license "AGPL-3.0-only";
declare version "0.6.1";
declare options "[midi:on]";
// Same knobs and note controls as dsp/violin.dsp; the key goes from C2 (36) to A5 (81).
bw = library("bowedstrings.lib");
process = bw.cello_ui;
