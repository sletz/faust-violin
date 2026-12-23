declare name "Cremona Viola";
declare description "A physically modelled viola: the model of the violin (dsp/bowedstrings.lib) with the strings, the body and the range of a viola";
declare author "Faust port of georgi/violin (reference/index.html), changed into a viola";
declare license "AGPL-3.0-only";
declare version "0.6.1";
declare options "[midi:on]";
// Same knobs and note controls as dsp/violin.dsp; the key goes from C3 (48) to A6 (93).
bw = library("bowedstrings.lib");
process = bw.viola_ui;
