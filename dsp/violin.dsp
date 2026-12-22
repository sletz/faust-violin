declare name "Cremona Violin";
declare description "Faust port of Cremona (georgi/violin), a physically modelled solo violin: four bowed waveguide strings with stick-slip friction, a modal body and a hall";
declare author "Faust port of georgi/violin (reference/index.html)";
declare version "0.1";
declare options "[midi:on]";
// The original's instrument: dsp/bowed.dsp has the model and its controls; the key goes from G3 (55) to E7 (100).
process = component("bowed.dsp")[ins = library("violin.lib");];
