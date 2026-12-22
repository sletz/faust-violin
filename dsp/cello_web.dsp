// The cello of the web page and of the plugin: dsp/cello.dsp with the host port
// and the display outputs of dsp/cremona_web.dsp, which lists them.
process = component("cremona.dsp")[web = 1; ins = library("cello.lib");];
