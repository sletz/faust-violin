// The viola of the web page and of the plugin: dsp/viola.dsp with the host port
// and the display outputs of dsp/violin_web.dsp, which lists them.
process = component("bowed.dsp")[web = 1; ins = library("viola.lib");];
