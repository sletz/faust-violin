// The web build of the port (web/, make web): the violin of dsp/bowedstrings.lib with the port
// through which the page drives the model as it drives the original's Violin (fire, load, the
// track of the recorded player, telemetry), and with the values the page displays as extra
// outputs. The documentation of bowedInstrumentHost_ui lists both. The plugin uses it too.
bw = library("bowedstrings.lib");
process = bw.bowedInstrumentHost_ui(bw.violin);
