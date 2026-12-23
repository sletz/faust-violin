declare name "Cremona Bass";
declare description "A physically modelled double bass: the model of the violin (dsp/bowedstrings.lib) with the strings, the body and the range of a double bass";
declare author "Faust port of georgi/violin (reference/index.html), changed into a double bass";
declare license "AGPL-3.0-only";
declare version "0.6.1";
declare options "[midi:on]";
// Same knobs and note controls as dsp/violin.dsp; the key goes from E1 (28) to C#5 (73).
bw = library("bowedstrings.lib");
process = bw.bass_ui;
