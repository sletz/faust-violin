declare name "Cremona Violin";
declare description "Faust port of Cremona (georgi/violin), a physically modelled solo violin: four bowed waveguide strings with stick-slip friction, a modal body and a hall";
declare author "Faust port of georgi/violin (reference/index.html)";
declare license "AGPL-3.0-only";
declare version "0.6.1";
declare options "[midi:on]";
// The original's instrument: dsp/bowedstrings.lib has the model and its controls; the key goes from G3 (55) to E7 (100).
bw = library("bowedstrings.lib");
process = bw.violin_ui;
