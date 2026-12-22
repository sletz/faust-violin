// The audio of the page inside the JUCE plugin: the names of Web Audio that the
// page uses, over the model that runs in the plugin (juce/Source). The page posts
// the same messages as to its AudioWorklet. What the plugin plays comes back in
// live.bin, read at every frame of the display: the state, the telemetry, the sound.
const Native = {
  emit: (id, x) => window.__JUCE__.backend.emitEvent(id, x),
  on: (id, f) => window.__JUCE__.backend.addEventListener(id, f),
  sampleRate: 48000, sentAt: -1e9, nodes: [], state: null, ring: new Float32Array(4096), head: 0,
  async poll() {
    try {
      const f = new Float32Array(await (await fetch('live.bin', { cache: 'no-store' })).arrayBuffer()), H = 40, S = TEL.size + 1; // a frame of telemetry and its player
      const frames = f[0], samples = f[1]; Native.sampleRate = f[2] || 48000;
      for (let k = 0; k < samples; k++) { Native.ring[Native.head] = f[H + frames * S + k]; Native.head = (Native.head + 1) & 4095; }
      for (let k = 0; k < frames; k++) Native.nodes[f[H + k * S + S - 1]]?.port.onmessage?.({ data: f.slice(H + k * S, H + (k + 1) * S - 1) });
      Native.state?.(f);
    } catch (e) { console.error(e); }
    requestAnimationFrame(Native.poll);
  },
};
// The page's messages, with plain arrays for JSON
// One node per player, as in the page: the plugin says whose telemetry it sends
class NativeNode {
  constructor(of = instrument) {
    this.port = { onmessage: null, postMessage: m => {
      if (m.params) Native.sentAt = performance.now();
      Native.emit('cremona', m.events ? { events: Array.from(m.events), track: m.track ? Array.from(m.track) : [] } : m);
    } };
    Native.nodes[everyone.indexOf(of)] = this;
  }
  connect(x) { return x; }
  disconnect() {}
}
globalThis.AudioContext = class {
  state = 'running'; destination = {};
  get sampleRate() { return Native.sampleRate; }
  async resume() {}
};
// AnalyserNode as the Web Audio specification computes it: Blackman window, magnitudes smoothed over time, dB
globalThis.AnalyserNode = class {
  constructor(_, { fftSize, smoothingTimeConstant }) {
    const n = this.n = fftSize; this.tau = smoothingTimeConstant; this.smooth = new Float64Array(n / 2);
    this.window = Float64Array.from({ length: n }, (_, i) => .42 - .5 * Math.cos(2 * Math.PI * i / n) + .08 * Math.cos(4 * Math.PI * i / n));
    this.cos = Float64Array.from({ length: n / 2 }, (_, i) => Math.cos(2 * Math.PI * i / n)); this.sin = Float64Array.from({ length: n / 2 }, (_, i) => -Math.sin(2 * Math.PI * i / n));
    this.re = new Float64Array(n); this.im = new Float64Array(n);
  }
  connect(x) { return x; }
  getFloatTimeDomainData(out) { for (let i = 0; i < out.length; i++) out[i] = Native.ring[(Native.head + i) & 4095]; }
  getFloatFrequencyData(out) {
    const { n, re, im, cos, sin } = this;
    for (let i = 0, j = 0; i < n; i++) { re[j] = Native.ring[(Native.head + i) & 4095] * this.window[i]; im[j] = 0; let b = n >> 1; while (j & b) { j ^= b; b >>= 1; } j ^= b; }
    for (let size = 2; size <= n; size *= 2) for (let i = 0, h = size / 2, step = n / size; i < n; i += size) for (let k = 0; k < h; k++) {
      const a = i + k, b = a + h, c = cos[k * step], s = sin[k * step], x = re[b] * c - im[b] * s, y = re[b] * s + im[b] * c;
      re[b] = re[a] - x; im[b] = im[a] - y; re[a] += x; im[a] += y;
    }
    for (let k = 0; k < n / 2; k++) { this.smooth[k] = this.tau * this.smooth[k] + (1 - this.tau) * Math.hypot(re[k], im[k]) / n; out[k] = 20 * Math.log10(this.smooth[k]); }
  }
};
