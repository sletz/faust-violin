// The double bass of the web page and of the plugin: dsp/bass.dsp with the host
// port and the display outputs of dsp/violin_web.dsp, which lists them.
process = component("bowed.dsp")[web = 1; ins = library("bass.lib");];
