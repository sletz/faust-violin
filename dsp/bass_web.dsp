// The double bass of the web page and of the plugin: dsp/bass.dsp with the host
// port and the display outputs of dsp/violin_web.dsp, which lists them.
bw = library("bowedstrings.lib");
process = bw.bowedInstrumentHost_ui(bw.bass);
