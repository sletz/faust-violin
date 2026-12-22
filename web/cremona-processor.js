// AudioWorklet of the web page: the worklet of the original page
// (reference/index.html, <script id="worklet">) with the Faust engine in place
// of the JavaScript model. The page hands it the compiled dsp/<instrument>_web.dsp.
import { CremonaEngine } from "./cremona-engine.js";

registerProcessor("cremona", class extends AudioWorkletProcessor {
  constructor({ processorOptions: o }) {
    super();
    const v = this.violin = new CremonaEngine({ module: o.module, json: o.json }, sampleRate, 128);
    v.setParams(o.params); if (o.events) v.load(o.events, 0, o.track);
    this.live = !o.events; this.wait = 0; this.period = Math.round(sampleRate / 60);
    this.port.onmessage = ({ data: d }) => {
      if (d.params) v.setParams(d.params);
      if (d.events) v.load(d.events, .06, d.track);
      if (d.stop) v.stop();
      if (d.fire) for (const e of d.fire) v.fire(e[0], e[1] || 0, e[2] || 0, e[3] || 0, e[4] ?? -1, e[5] || 0);
    };
  }
  process(_, [out]) {
    const n = out[0].length, post = this.live && this.wait - n <= 0;
    this.violin.render(out[0], out[1], n, post);
    if (this.live && (this.wait -= n) <= 0) { this.wait += this.period; this.port.postMessage(this.violin.telemetry(1 / 60)); }
    return true;
  }
});
