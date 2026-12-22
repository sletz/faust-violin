// The engine of the JUCE plugin (juce/Source/CremonaEngine.h, C++) behind the
// interface of web/cremona-engine.js, for make juce-check: it runs in
// generated/engine-render, through two named pipes read and written synchronously.
import { spawn, execFileSync } from "node:child_process";
import { mkdtempSync, openSync, readSync, writeSync, closeSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { INSTRUMENTS } from "./cremona.mjs";
const TEL_SIZE = 40 + 4 * 48;

export class NativeEngine {
  constructor(program, fs, instrument) {
    const dir = mkdtempSync(join(tmpdir(), "cremona-")), a = join(dir, "in"), b = join(dir, "out");
    execFileSync("mkfifo", [a, b]);
    spawn(program, [a, b], { stdio: "inherit" }).unref();
    this.in = openSync(a, "w"); this.out = openSync(b, "r"); rmSync(dir, { recursive: true });
    this.send(0, fs, INSTRUMENTS[instrument].index);
  }
  send(...v) { const b = Buffer.from(Float64Array.from(v).buffer); for (let i = 0; i < b.length;) i += writeSync(this.in, b, i); }
  read(n, Type = Float32Array) {
    const b = Buffer.alloc(Type.BYTES_PER_ELEMENT * n);
    for (let i = 0; i < b.length;) { const k = readSync(this.out, b, i, b.length - i); if (!k) throw new Error("engine-render stopped"); i += k; }
    return new Type(b.buffer, b.byteOffset, n);
  }
  setParams(p) { this.send(1, ...Array.from({ length: 11 }, (_, i) => p[i] ?? 100)); }
  fire(type, a = 0, b = 0, c = 0, d = -1, e = 0) { this.send(2, type, a, b, c, d, e); }
  load(events, delay = .06, track = null) { this.send(3, delay, events.length, track?.length ?? 0); this.send(...events); if (track) this.send(...track); }
  stop() { this.send(4); }
  render(L, R, n, tel = false) { this.send(5, n, tel ? 1 : 0); const x = this.read(2 * n); L.set(x.subarray(0, n)); R.set(x.subarray(n)); }
  telemetry(dt) { this.send(6, dt); return this.read(TEL_SIZE, Float64Array); } // CREMONA_TEL=double
  close() { this.send(7); this.overflow = this.read(1)[0]; closeSync(this.in); closeSync(this.out); }
}
