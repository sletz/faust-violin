#!/usr/bin/env python3
"""Differential test: the Faust port vs the original model.

For every case, the original physical model (the <script id="dsp"> of
reference/index.html, the code the page runs in its AudioWorklet) is rendered
in Node by tests/render_ref.mjs, the note controls turned into the events the
page's keyboard handlers fire; and dsp/violin.dsp is rendered by faustprobe
in double precision with the same knobs (--set) and the same note controls at
the same frames (--at). Both compute in double, as the original does (its
Float64Array state; the worklet's Float32Array output is not part of the
model). --instrument viola, cello or bass runs the same cases on its strings, dsp/viola.dsp,
dsp/cello.dsp or dsp/bass.dsp against the original model as scripts/family.mjs changes it. A case passes when the largest sample difference, on both channels,
stays 60 dB under the reference peak (--tolerance-db). The bound is the test:
it is never moved to make a case pass.

Usage: tests/parity.py [--instrument violin|viola|cello|bass] [-k SUBSTRING] [--keep DIR] [--tolerance-db -60] [--json FILE] [-j N]
Environment: FAUSTPROBE, NODE (default: from PATH).
"""

import argparse
import concurrent.futures
import json
import math
import os
import pathlib
import re
import subprocess
import sys
import tempfile

import numpy as np

ROOT = pathlib.Path(__file__).resolve().parent.parent
FAUSTPROBE = os.environ.get("FAUSTPROBE", "faustprobe")
NODE = os.environ.get("NODE", "node")
DSP = {i: ROOT / "dsp" / f"{i}.dsp" for i in ("violin", "viola", "cello", "bass")}
OPENS = {i: [int(x) for x in re.search(r"OPENS = \(([\d, ]+)\)", (ROOT / "dsp" / f"{i}.lib").read_text())[1].split(",")] for i in DSP}
PRESETS = json.loads((ROOT / "presets" / "presets.json").read_text())

# faustprobe path fragments of the note controls; the knobs are their names with "_"
NOTE_PATHS = {"gate": "Note/gate", "key": "Note/key", "velocity": "Note/velocity",
              "articulation": "Note/Articulation", "bow change": "Note/bow_change"}


def path(name):
    return NOTE_PATHS.get(name, name.replace(" ", "_"))


def case(name, seconds, sr=48000, set=None, at=None):
    return {"name": name, "sr": sr, "frames": int(round(seconds * sr)), "set": dict(set or {}),
            "at": [[int(round(t * sr)), dict(c)] for t, c in (at or [])]}


def build_cases():
    cases = []
    held = lambda key, **s: {"gate": 1, "key": key, **s}
    # One note per string, open and stopped, across the range of the keyboard (55 to 100)
    for key in (55, 62, 69, 76):
        cases.append(case(f"open-{key}", 1.5, set=held(key), at=[(1.0, {"gate": 0})]))
    for key in (58, 60, 65, 67, 72, 74, 79, 84, 88, 93, 100):
        cases.append(case(f"note-{key}", 1.2, set=held(key), at=[(0.9, {"gate": 0})]))
    # Legato: keys pressed while one is held (slur, glide), on one string and across strings
    cases.append(case("legato-scale", 2.0, set=held(69), at=[(0.4, {"key": 71}), (0.8, {"key": 73}),
                                                                  (1.2, {"key": 74}), (1.7, {"gate": 0})]))
    cases.append(case("legato-leap", 1.6, set=held(62), at=[(0.5, {"key": 81}), (1.0, {"key": 64}), (1.4, {"gate": 0})]))
    cases.append(case("legato-shift", 1.6, set=held(76), at=[(0.5, {"key": 88}), (1.0, {"key": 83}), (1.4, {"gate": 0})]))
    # Detached notes: release, silence, idle, attack again; fast staccato
    cases.append(case("release-idle", 3.0, set=held(67), at=[(0.6, {"gate": 0}), (2.2, {"gate": 1, "key": 72}), (2.7, {"gate": 0})]))
    stacc = []
    for n in range(8):
        stacc += [(0.12 * n, {"gate": 1, "key": (69, 71, 73, 74, 76, 74, 73, 71)[n]}), (0.12 * n + 0.07, {"gate": 0})]
    cases.append(case("staccato", 1.4, at=stacc))
    # A new bow stroke on a held note (the space bar), and a long note: the bow reaches its end
    cases.append(case("bow-change", 1.6, set=held(64), at=[(0.4, {"bow change": 1}), (0.5, {"bow change": 0}),
                                                            (0.9, {"bow change": 1}), (1.0, {"bow change": 0}), (1.4, {"gate": 0})]))
    cases.append(case("long-note", 6.0, set=held(71, **{"Bow velocity": 90}), at=[(5.6, {"gate": 0})]))
    # Tremolo and pizzicato
    cases.append(case("tremolo", 1.5, set=held(74, articulation=1), at=[(1.2, {"gate": 0})]))
    cases.append(case("tremolo-switch", 1.6, set=held(69), at=[(0.5, {"articulation": 1}), (1.0, {"articulation": 0}), (1.4, {"gate": 0})]))
    cases.append(case("pizzicato", 1.5, set=held(67, articulation=2), at=[(0.3, {"gate": 0})]))
    cases.append(case("pizzicato-open", 1.5, set=held(55, articulation=2, velocity=1.45), at=[(0.3, {"gate": 0})]))
    pz = []
    for n, k in enumerate((76, 81, 86, 79, 62, 69)):
        pz += [(0.2 * n, {"gate": 1, "key": k}), (0.2 * n + 0.1, {"gate": 0})]
    cases.append(case("pizzicato-run", 1.8, set={"articulation": 2}, at=pz))
    cases.append(case("pizzicato-then-bow", 1.8, set=held(69, articulation=2), at=[(0.3, {"gate": 0}), (0.6, {"articulation": 0}),
                                                                                    (0.8, {"gate": 1, "key": 72}), (1.5, {"gate": 0})]))
    # A pluck while the violin rests, between two runs of control() (every 16 samples): it waits for the next one
    for off in (1, 7, 15):
        cases.append(case(f"pizzicato-at-rest-{off}", 1.0, set={"articulation": 2, "key": 67}, at=[((4800 + off) / 48000, {"gate": 1})]))
    cases.append(case("pizzicato-at-rest-two-strings", 1.0, set={"articulation": 2, "key": 67},
                      at=[(4803 / 48000, {"gate": 1}), (4805 / 48000, {"key": 76}), (4808 / 48000, {"key": 78})]))
    # Dynamics: the velocity of a note-on, an expression change during a note
    for vel in (0.35, 1.45):
        cases.append(case(f"velocity-{vel}", 1.2, set=held(69, velocity=vel), at=[(0.9, {"gate": 0})]))
    cases.append(case("expression", 2.0, set=held(66), at=[(0.4, {"velocity": 0.3}), (0.9, {"velocity": 1.5}), (1.6, {"gate": 0})]))
    # The playing styles of the page
    for name, values in PRESETS["presets"].items():
        cases.append(case(f"preset-{name}", 1.5, set={**values, **held(70)}, at=[(1.1, {"gate": 0})]))
    # Every knob at its bounds (the others at their defaults), on one note
    for c in PRESETS["controls"]:
        for v in (c["min"], c["max"]):
            if v == c["init"]:
                continue
            key = 64 if c["name"] != "Reverb" else 72
            secs = 2.5 if c["name"] == "Reverb" else 1.2
            cases.append(case(f"knob-{c['name'].replace(' ', '-')}-{v:g}", secs, set=held(key, **{c["name"]: v}), at=[(0.9, {"gate": 0})]))
    # Knobs moved during a note (the 20 ms smoothing of Violin.control)
    cases.append(case("knob-moves", 2.0, set=held(73), at=[(0.4, {"Bow pressure": 90}), (0.7, {"Bow position": 3}),
                                                           (1.0, {"Bow velocity": 20}), (1.2, {"Vibrato depth": 70}),
                                                           (1.4, {"Damping": 80, "Resonance": 20}), (1.7, {"gate": 0})]))
    cases.append(case("reverb-on", 2.5, set=held(69), at=[(0.3, {"Reverb": 25}), (0.8, {"gate": 0}), (1.6, {"Reverb": 0}), (2.0, {"Reverb": 30})]))
    # Other sample rates: the strings run 4 times per sample at 44.1 kHz, twice at 96 kHz, once at 192 kHz
    for sr in (44100, 96000, 192000):
        cases.append(case(f"sr{sr // 1000}-legato", 1.5, sr=sr, set=held(67), at=[(0.5, {"key": 74}), (1.1, {"gate": 0})]))
        cases.append(case(f"sr{sr // 1000}-pizzicato", 1.0, sr=sr, set=held(79, articulation=2), at=[(0.2, {"gate": 0})]))
    return cases


def on(instrument, c):
    """The case on that instrument: its keys follow the lowest string, and the cases of the open strings each of them."""
    first, opens = OPENS["violin"], OPENS[instrument]
    shift = opens[0] - first[0] if not c["name"].startswith("open-") else opens[first.index(c["set"]["key"])] - c["set"]["key"]
    move = lambda d: {k: v + shift if k == "key" else v for k, v in d.items()}
    return {**c, "instrument": instrument, "set": move(c["set"]), "at": [[t, move(d)] for t, d in c["at"]]}


def render_ref(c, tmp):
    spec = tmp / f"{c['name']}.json"
    out = tmp / f"{c['name']}.ref.f64"
    spec.write_text(json.dumps(c))
    r = subprocess.run([NODE, str(ROOT / "tests" / "render_ref.mjs"), str(spec), str(out)], capture_output=True, text=True)
    if r.returncode:
        raise RuntimeError(f"render_ref.mjs failed on {c['name']}:\n{r.stderr}")
    return np.fromfile(out, dtype="<f8").reshape(-1, 2)


def render_faust(c, tmp):
    out = tmp / f"{c['name']}.faust.npy"
    cmd = [FAUSTPROBE, "--double", "-I", str(ROOT / "dsp"), "--sr", str(c["sr"]), "-n", str(c["frames"]),
           "--in", "zero", "--quiet", "--out", str(out)]
    for k, v in c["set"].items():
        cmd += ["--set", f"{path(k)}={v}"]
    for frame, changes in c["at"]:
        for k, v in changes.items():
            if frame == 0:
                cmd += ["--set", f"{path(k)}={v}"]
            else:
                cmd += ["--at", str(frame), f"{path(k)}={v}"]
    cmd.append(str(DSP[c["instrument"]]))
    r = subprocess.run(cmd, capture_output=True, text=True)
    if r.returncode:
        raise RuntimeError(f"faustprobe failed on {c['name']}:\n{r.stderr}")
    return np.load(out)


def compare(c, tmp, tol_db):
    ref = render_ref(c, tmp)
    fst = render_faust(c, tmp)
    peak = float(np.abs(ref).max())
    diff = np.abs(ref - fst)
    worst = float(diff.max())
    db = 20 * math.log10(worst / peak) if worst > 0 and peak > 0 else -math.inf
    at = int(np.unravel_index(diff.argmax(), diff.shape)[0])
    # exact silence of the idle model: both engines output 0 at the same frames
    zeros_ref = np.all(ref == 0, axis=1)
    zeros_fst = np.all(fst == 0, axis=1)
    silent_ok = bool(np.array_equal(zeros_ref, zeros_fst))
    return {"name": c["name"], "sr": c["sr"], "seconds": c["frames"] / c["sr"], "peak": peak, "max_diff": worst,
            "diff_db": db, "worst_frame": at, "idle_frames": int(zeros_ref.sum()), "idle_match": silent_ok,
            # a silent reference (volume 0) passes when the port is silent too
            "pass": silent_ok and (db <= tol_db if peak > 0 else worst == 0)}


def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--instrument", choices=list(DSP), default="violin")
    ap.add_argument("-k", help="only the cases whose name contains this")
    ap.add_argument("--keep", help="keep the renders in this directory")
    ap.add_argument("--tolerance-db", type=float, default=-60.0)
    ap.add_argument("--json", help="write the results to this file")
    ap.add_argument("-j", type=int, default=os.cpu_count() or 4)
    args = ap.parse_args()
    cases = [on(args.instrument, c) for c in build_cases() if not args.k or args.k in c["name"]]
    tmp_ctx = tempfile.TemporaryDirectory() if not args.keep else None
    tmp = pathlib.Path(args.keep or tmp_ctx.name)
    tmp.mkdir(parents=True, exist_ok=True)
    with concurrent.futures.ThreadPoolExecutor(args.j) as pool:
        results = list(pool.map(lambda c: compare(c, tmp, args.tolerance_db), cases))
    for r in results:
        print(f"{'ok  ' if r['pass'] else 'FAIL'} {r['name']:34s} {r['sr']:6d} Hz {r['seconds']:4.1f} s  "
              f"peak {r['peak']:.3f}  max diff {r['diff_db']:7.1f} dB  idle frames {r['idle_frames']}"
              f"{'' if r['idle_match'] else '  IDLE MISMATCH'}")
    passed = sum(r["pass"] for r in results)
    finite = [r["diff_db"] for r in results if r["diff_db"] > -math.inf]
    print(f"{passed} / {len(results)} cases within {args.tolerance_db:g} dB of the reference peak; "
          f"worst {max(finite) if finite else -math.inf:.1f} dB, median {float(np.median(finite)) if finite else -math.inf:.1f} dB, "
          f"{len(results) - len(finite)} identical")
    if args.json:
        pathlib.Path(args.json).parent.mkdir(parents=True, exist_ok=True)
        pathlib.Path(args.json).write_text(json.dumps({"tolerance_db": args.tolerance_db, "results": results}, indent=1) + "\n")
    if tmp_ctx:
        tmp_ctx.cleanup()
    sys.exit(0 if passed == len(results) else 1)


if __name__ == "__main__":
    main()
