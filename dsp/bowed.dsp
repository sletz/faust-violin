declare name "Cremona";
declare description "The model of Cremona (georgi/violin) in Faust, for the violin and the instruments made from it: four bowed waveguide strings with stick-slip friction, a modal body and a hall";
declare author "Faust port of georgi/violin (reference/index.html)";
declare version "0.1";
declare options "[midi:on]";

// The model of the original lives in reference/index.html, in the element
// <script type="text/plain" id="dsp">: classes BowedString, Body, Hall and Violin.
// Every block below names the method it follows. "fire" are the events the
// page sends to the model; the port derives them from the note controls as the
// page's keyboard handlers do (noteOn, noteOff, the space bar), and the web build
// (dsp/violin_web.dsp) also takes them from its page (Host port, below).
//
// Rates. The control logic runs every CTL = 16 samples (Violin.control), the
// strings OS times per sample (Violin.os = round(180000 / fs)): here an
// `ondemand` with a count clock (faust-rs), whose body runs OS times per sample,
// sees the outer sample rate and reads the same inputs on every run, and does
// not run at all while the original is idle (Violin.render skips the strings,
// the body and the hall then). Needs faust-rs.

import("stdfaust.lib");
// The instrument: what tells the violin of the original (dsp/violin.lib) from the others
// (dsp/viola.lib, dsp/cello.lib, dsp/bass.lib). dsp/cello.dsp is this program with ins = library("cello.lib").
ins = library("violin.lib");
tb = ins.tables;

//============================ Constants (top of the dsp script) =============
TAU = 2 * ma.PI;
CTL = 16;
SIZE = ins.SIZE;                     // delay buffers of a string, in string steps
OPEN(i) = nth(ins.OPENS, i);          // the open strings: G3 D4 A4 E5
LOW = ins.LOW; HIGH = ins.HIGH;       // the range of the keyboard
MU_S = 0.8; MU_D = 0.3; V0 = 0.1;    // rosin friction: static, dynamic, Stribeck speed
TORS = 0.3; TSPEED = 5.2;            // torsional admittance ratio, torsional / transverse speed
hz(m) = 440 * pow(2, (m - 69) / 12);
clamp(lo, hi, x) = min(hi, max(lo, x));
ite(c, t, e) = select2(c, e, t);     // c ? t : e
// Faust turns a division by a constant into a product by its inverse; opaque()
// keeps the division where the original's exact quotient matters (fs / 48000 = 1
// in the hall, whose delays are truncated to integers).
opaque(x) = x <: ite(1 - 1', _, mem);
not(c) = c == 0;
// over the four strings: f at a run-time index, and "is it true of one of them?"
stringAt(s, f) = par(i, 4, f(i)) : ba.selectn(4, s);
anyString(f) = f(0) | f(1) | f(2) | f(3);

// Records. named(n, f) is a block of n inputs that hands them to f as one list;
// nth(l, k) is its k-th value. A record (evState, ctlOut, ...) names the fields
// of such a list, or of the outputs of a block: r = evState(nth(l)); r.gate, r.want(i).
named(1, f) = f;
named(n, f) = \(x).(named(n - 1, \(l).(f((x, l)))));
nth(l, k) = ba.take(k + 1, l);
outOf(block, k) = block : ba.selector(k, outputs(block));

FS = ma.SR;
OS = int(max(1, floor(180000 / FS + 0.5)));  // Violin constructor: Math.round(180000 / fs)
FSI = FS * OS;                               // rate of the strings
H = CTL / FS;                                // Violin.control: h
first = ba.time == 0;
// One-pole smoothing towards x, from v0 (0 when not given). In an ondemand, this
// and every other recursion advances once per run of the block, whose outputs hold
// in between: the state of control() lives in its block, next to what computes it.
lagFrom(v0, k, x) = (\(q).(y + k * (x - y) with { y = ite(first, v0, q); })) ~ _;
lag(k, x) = (\(y).(y + k * (x - y))) ~ _;
tick = (ba.time % CTL) == 0;                 // Violin.render: control() every CTL samples, from sample 0

// xorshift of BowedString.rnd on int32: s ^= s << 13; s ^= s >>> 17; s ^= s << 5
xs(s) = c with { a = s xor (s << 13); b = a xor ((a >> 17) & 32767); c = b xor (b << 5); };
rnd(s) = s * 4.656612873e-10;

//============================ Controls ======================================
// The ten knobs of the page (CONTROLS of the user interface script): same
// names, ranges, defaults and units. setParams scales them by 0.01 except the
// vibrato rate and depth.
knob(i) = ba.take(i + 1, (
  hslider("h:Cremona/v:[1]Bow/[0]Bow pressure[unit:%]", 50, 0, 100, 0.1) * 0.01,
  hslider("h:Cremona/v:[1]Bow/[1]Bow velocity[unit:%]", 55, 0, 100, 0.1) * 0.01,
  hslider("h:Cremona/v:[1]Bow/[2]Bow position[unit:%]", 11, 2, 25, 0.1) * 0.01,
  hslider("h:Cremona/v:[2]Left hand/[0]Vibrato rate[unit:Hz]", 5.6, 0, 10, 0.01),
  hslider("h:Cremona/v:[2]Left hand/[1]Vibrato depth[unit:ct]", 20, 0, 100, 0.1),
  hslider("h:Cremona/v:[3]Instrument/[0]Resonance[unit:%]", 85, 0, 100, 0.1) * 0.01,
  hslider("h:Cremona/v:[1]Bow/[3]Bow noise[unit:%]", 25, 0, 100, 0.1) * 0.01,
  hslider("h:Cremona/v:[3]Instrument/[1]Damping[unit:%]", 30, 0, 100, 0.1) * 0.01,
  hslider("h:Cremona/v:[3]Instrument/[2]Reverb[unit:%]", 0, 0, 30, 0.1) * 0.01,
  hslider("h:Cremona/v:[3]Instrument/[3]Volume[unit:%]", 75, 0, 100, 0.1) * 0.01));

// The note: the key and the gate of the page's keyboard (MIDI 55 to 100 for the violin, the
// range of noteOn), the dynamic level of a note-on (1 for the computer keys,
// 0.35 + v / 127 * 1.1 for a MIDI velocity v; a change during a held note is
// the DYN of the expression controller, ramp 30 ms), the articulation buttons,
// and the space bar (a new bow stroke on the held note).
keyUI = hslider("h:Cremona/v:[0]Note/[0]key[midi:key]", ins.KEY, LOW, HIGH, 1);
gateUI = button("h:Cremona/v:[0]Note/[1]gate");
velUI = hslider("h:Cremona/v:[0]Note/[2]velocity", 1, 0.1, 1.5, 0.01);
articUI = nentry("h:Cremona/v:[0]Note/[3]Articulation[style:radio{'Bowed':0;'Tremolo':1;'Pizzicato':2}]", 0, 0, 2, 1);
rebowUI = button("h:Cremona/v:[0]Note/[4]bow change");

//============================ Body (class Body) ==============================
// Body constructor: the resonators of the modes (dsp/violin_tables.lib, made
// by the original's own code), one output per microphone, the low-mode bridge
// mobility v (Body.run: the sum of the first four), the dry path and the
// high-pass below the air mode. Then, when tel is set (web build), the energy
// of the modes in twelve bands, as Violin.telemetry adds it to t[22 + k].
body(x, amount, tel) = hp(lsum * amount + dry), hp(rsum * amount + dry), v,
                       ((tel, par(i, N, (y(i), y(i)'))) : ondemand(bands))
with {
  N = tb.nModes;
  d = x - x'';                                   // Body.run: d = x - x2
  freq(i) = nth(tb.modeFreq, i);
  // y = b d + a1 y1 + a2 y2 with a1 = 2 + c1, a2 = -1 + e2: the small c1 and e2
  // keep the poles where they are in single precision (a1 is close to 2)
  resonator(i) = environment {
    w = TAU * freq(i) / FS;
    al = sin(w) / 2 / nth(tb.modeQ, i);
    a0 = 1 + al;
    sw = sin(w / 2);
    b = keep(i) * al / a0; a1 = 2 * cos(w) / a0; a2 = (al - 1) / a0;
    c1 = (-4 * sw * sw - 2 * al) / a0; e2 = 2 * al / a0;
  };
  // Below 27.8 kHz the original list stops at 0.45 fs (the same random draws, a
  // shorter list): the modes above are not excited (they would be unstable above
  // the Nyquist frequency), and stay at 0.
  keep(i) = freq(i) < FS * 0.45;
  y(i) = (step ~ (_, _)) : (_, !)
  with {
    r = resonator(i);
    step(y1, y2) = r.b * d + (2 * y1 - y2) + (r.c1 * y1 + r.e2 * y2), y1;
  };
  lsum = sum(i, N, nth(tb.modeGL, i) * y(i));
  rsum = sum(i, N, nth(tb.modeGR, i) * y(i));
  v = sum(i, 4, y(i));
  // Violin.telemetry: k = i < 4 ? i : min(11, 4 + log2(f / 600) * 2.1 | 0),
  // c = a1 / (1 - a2), q = (y1 c - y2) / sqrt(max(.0004, 1 - c c)),
  // t[22 + k] += .45 sqrt(y1 y1 + q q) |gl|
  band(i) = ite(i < 4, i, min(11, int(4 + log(freq(i) / ins.BANDF) / log(2) * 2.1)));
  energy(i, y1, y2) = 0.45 * sqrt(y1 * y1 + q * q) * abs(nth(tb.modeGL, i))
  with {
    c = r.a1 / (1 - r.a2); r = resonator(i);
    q = (y1 * c - y2) / sqrt(max(0.0004, 1 - c * c));
  };
  bands = par(i, N, energy(i)) <: par(kb, 12, (par(i, N, *(band(i) == kb)) :> _));
  k = 1 - exp(-TAU * ins.DRYF / FS);
  dry = lag(k, x) * 0.4 * (1 - amount);
  // "Below the air mode the f-holes and the plates cancel": high-pass (330 Hz), transposed direct form II
  hw = TAU * ins.HPF / FS; hal = sin(hw) / 1.9; ha0 = 1 + hal;
  hb = (1 + cos(hw)) / 2 / ha0; h1 = 2 * cos(hw) / ha0; h2 = (hal - 1) / ha0;
  hp = fi.tf22t(hb, -2 * hb, hb, 0 - h1, 0 - h2);
};

//============================ Hall (class Hall) ==============================
// Early reflections and an eight-line feedback delay network with a Householder matrix.
hall(l, r) = el + (o(0) - o(2) + o(4) - o(6)) * 0.8, er + (o(1) - o(3) + o(5) - o(7)) * 0.8
with {
  k = FS / opaque(48000);
  // (delay at 48 kHz, gain left, gain right) of the six early reflections, flat
  ER = (521, 0.5, 0, 877, 0, 0.46, 1307, 0.36, 0.1, 1733, 0.1, 0.34, 2311, 0.26, 0.08, 2903, 0.06, 0.25);
  erLen(j) = int(nth(ER, 3 * j) * k); erL(j) = nth(ER, 3 * j + 1); erR(j) = nth(ER, 3 * j + 2);
  len(j) = int(nth((1559, 1867, 2131, 2477, 2791, 3109, 3491, 3917), j) * k);
  g(j) = pow(10, -3 * len(j) / FS / 2.1);
  m = (l + r) * 0.5;
  pre = m - lag(0.012, m);
  tapE(j) = pre @ min(16383, erLen(j));
  el = sum(j, 6, tapE(j) * erL(j));
  er = sum(j, 6, tapE(j) * erR(j));
  xin = pre @ 960;
  lfo = (\(p).(ite(p + dl > TAU, p + dl - TAU, p + dl))) ~ _ with { dl = TAU * 0.37 / FS; };
  mod = 14 + 12 * sin(lfo);
  // The network: W(j), the values written in the lines; inside the recursion
  // they arrive one sample late, so a read q samples back is W @ (q - 1).
  net = loop ~ si.bus(8) : (si.block(8), si.bus(8))
  with {
    loop = named(8, lines);
    lines(l) = par(j, 8, wN(j)), par(j, 8, oN(j))
    with {
      W(j) = nth(l, j);
      y(j) = ite(j < 2, yMod, W(j) @ min(16000, len(j) - 1))
      with {
        yMod = W(j) : de.fdelay(16383, len(j) + ite(j == 1, 28 - mod, mod) - 1);
      };
      oN(j) = lag(0.52, y(j)) * g(j);
      total = sum(j, 8, oN(j)) * 0.25;
      wN(j) = xin * ite(j % 2, -0.5, 0.5) + oN(j) - total;
    };
  };
  o(j) = outOf(net, j);
};

// tanh only above the threshold: a select would compute it in every sample
limit(x) = ite(over, ma.signum(x) * (0.7 + 0.28 * th), x)
with { over = abs(x) >= 0.7; th = (over, (abs(x) - 0.7) / 0.28) : ondemand(ma.tanh); };

//============================ Strings (class BowedString) ===================
// One run of this block is one step of the four strings (Violin.render, the
// loop over os). Inputs, the same on the OS runs of a sample:
//   ctl, mob, seedIn, vbT, noise, then for each string: dbT, dnT, dbF, dnF,
//   lossP, gLoss, NT, gain, pluckEv, iext
// Outputs: the decimated sum x (after the fourth-order filter of the
// constructor), the random state of string 0 (shared with Violin.rnd), the
// wave arriving at the bridge of each string (BowedString.f) and the remaining
// steps of each pluck (BowedString.extN); then, for the display of the web
// build (BowedString.shape and the stroboscope of Violin.render), the delays
// db and dn of each string, whether it slipped during this sample
// (BowedString.slipped), and the last HIST values written in its bridge-side
// and nut-side lines, from which the page rebuilds the lines.
strings = named(5 + 10 * 4, stringsOn);
stringsOn(l)
  = x, seed(0), par(i, 4, coreF(i)), par(i, 4, extN(i)),
    par(i, 4, db(i)), par(i, 4, dn(i)), par(i, 4, slipped(i)),
    par(i, 4, par(j, HIST, coreW(i, 6) @ j)), par(i, 4, par(j, HIST, coreW(i, 7) @ j))
with {
  ctl = nth(l, 0); mob = nth(l, 1); seedIn = nth(l, 2); vbT = nth(l, 3); noise = nth(l, 4);
  in(i, k) = nth(l, 5 + 10 * i + k);
  dbT(i) = in(i, 0); dnT(i) = in(i, 1); dbF(i) = in(i, 2); dnF(i) = in(i, 3);
  NT(i) = in(i, 6); plk(i) = in(i, 8); iextIn(i) = in(i, 9);

  kk = ba.time;                       // runs since the start
  sub0 = (kk % OS) == 0;              // the first run of a sample
  ctlNow = sub0 & ctl;                // control() ran before this sample
  firstRun = kk == 0;
  steps = CTL * OS;                   // BowedString constructor: steps
  pB = exp(-TAU * ins.BRIDGEF / FSI);
  extN0 = int(0.007 * FSI);           // fire(PLUCK): s.extN = .007 * s.fs | 0

  // Values that control() sets on the string (tune: p, g; Violin.control: noise, gain), held to the next control.
  lossP(i) = ba.sAndH(ctlNow, in(i, 4));
  gLoss(i) = ba.sAndH(ctlNow, in(i, 5));
  gain(i) = ba.sAndH(ctlNow, in(i, 7));
  noiseL = ba.sAndH(ctlNow, noise);
  ap(i) = -0.8 + 0.09 * i;            // Violin.control: tune(..., -.8 + .09 * i)

  // BowedString.tune and .bow set an increment that incoming() and advance()
  // add on every step. The first tune of the string sets the delays directly.
  ramp(start, target, useStart) = (st ~ (_, _)) : (_, !)
  with {
    st(vp, ip) = base + inc, inc
    with {
      base = ite(useStart, start, vp);
      inc = ite(ctlNow, (target - base) / steps, ip);
    };
  };
  db(i) = ramp(dbF(i), dbT(i), firstRun);
  dn(i) = ramp(dnF(i), dnT(i), firstRun);
  vb(i) = ramp(0, vbT, 0);
  N(i) = ramp(0, NT(i), 0);
  bowing(i) = N(i) > 1e-7;            // advance: if (this.N > 1e-7)

  // BowedString.rnd. String 0's state is the one of Violin.rnd: it comes in
  // at the first run of each sample, after control() drew from it.
  seed(i) = (\(sp).(nxt(base(sp)))) ~ _
  with {
    base(sp) = ite(i == 0, ite(sub0, seedIn, sp), ite(firstRun, 48271 + i * 7919, sp));
    nxt(s) = ite(bowing(i), xs(s), s);
  };
  // advance: this.nz += .35 * (this.rnd() - this.nz), while bowing
  nz(i) = (\(p).(ite(bowing(i), p + 0.35 * (rnd(seed(i)) - p), p))) ~ _;
  nzv(i) = nz(i) * noiseL;

  // fire(PLUCK) then advance: a slow pull of 7 ms, then the release.
  pluck(i) = (st ~ (_, _)) : (!, !, _, _)
  with {
    ev = sub0 & plk(i);
    iext = ba.sAndH(ev, iextIn(i));
    st(np, ep) = nN, eN, add, nN
    with {
      n0 = ite(ev, extN0, np); e0 = ite(ev, 0, ep);
      on = n0 > 0;
      nN = ite(on, n0 - 1, n0);
      add = ite(on, e0 + iext, 0);
      eN = ite(on, ite(nN == 0, 0, e0 + iext), e0);
    };
  };
  extAdd(i) = pluck(i) : (_, !);
  extN(i) = pluck(i) : (!, _);

  // Third-order Lagrange fractional delay (tap) and the linear one (tapLin),
  // on a line read inside the recursion: W holds the value written one step
  // ago, so b[w - j] (written j steps ago) is W @ (j - 1). Written out rather
  // than de.fdelaylti to keep the taps and the order of the products of tap().
  // The mask is the original's (& MASK), and much cheaper than min and max.
  tapL(W, d) = -f * q * r / 6 * rd(i - 2) + p * q * r / 2 * rd(i - 1) - p * f * r / 2 * rd(i) + p * f * q / 6 * rd(i + 1)
  with {
    i = int(d); f = d - i; p = f + 1; q = f - 1; r = f - 2;
    rd(j) = W @ (j & (SIZE - 1));
  };
  tapLin(W, d) = W @ ((i - 1) & (SIZE - 1)) * (1 - f) + W @ (i & (SIZE - 1)) * f
  with { i = int(d); f = d - i; };

  // The four strings, coupled at the bridge: incoming() on each, then advance(vBridge).
  core = named(40, step) ~ si.bus(40)
  with {
    step(w) = par(i, 4, next(i)), par(i, 4, f(i)), par(i, 4, slipping(i))
    with {
      S(i, k) = nth(w, 10 * i + k);
      lb(i) = S(i, 0); ln(i) = S(i, 1); x1(i) = S(i, 2); y1(i) = S(i, 3); y2(i) = S(i, 4);
      stick(i) = 1 - S(i, 5);         // stored inverted: the state starts at 0, a string starts stuck
      bri(i) = S(i, 6); nut(i) = S(i, 7); tbw(i) = S(i, 8); tnw(i) = S(i, 9);

      f(i) = tapL(bri(i), db(i));     // incoming()
      vBridge = 0.0021 * sum(i, 4, f(i)) + mob;   // render: vb

      next(i) = junction(i) : (si.bus(10), !);
      junction(i) = lbN, xN, xN, a, b, 1 - stickN, vN + u, vB + u, tN + TORS * u, tB + TORS * u,
                    bowing(i) & stick(i) & not(stuck)
      with {
        lbN = lb(i) + (1 - pB) * (f(i) - lb(i));
        vB = vBridge - 0.9985 * lbN;
        // Finger or nut: frequency-dependent damping, then an all-pass pair for string stiffness
        xN = ln(i) + (1 - lossP(i)) * (tapL(nut(i), dn(i)) - ln(i));
        a = ap(i) * xN + x1(i) - ap(i) * y1(i);
        b = ap(i) * a + y1(i) - ap(i) * y2(i);
        vN = 0 - gLoss(i) * b;
        tB = ite(bowing(i), -0.65 * tapLin(tbw(i), max(1, db(i) / TSPEED)), 0);
        tN = ite(bowing(i), -0.8 * tapLin(tnw(i), max(1, dn(i) / TSPEED)), 0);
        // Bow-hair junction. e: bow speed minus the string surface speed that would exist without friction
        e = vb(i) * (1 + 0.05 * nzv(i)) - (vB + vN + tB + tN);
        m = abs(e);
        Nf = max(0, N(i) * ite(stick(i), 1, 1 + nzv(i)));
        NTt = Nf * (1 + TORS);
        // Friedlander intersection. The outer root gives the hysteresis.
        test = (stick(i) == 0) | (m > NTt * MU_S);
        c = m - NTt * MU_D;
        D = (V0 + c) * (V0 + c) - 4 * V0 * NTt * (MU_S - MU_D);
        slip = ite(test, ite(D < 0, 0, (c - V0 + sqrt(max(0, D))) / 2), 0);
        stuck = slip <= 0;
        uSlip = Nf * (MU_D + (MU_S - MU_D) * V0 / (V0 + slip));
        u0 = ite(stuck, e / (1 + TORS), ite(e < 0, -uSlip, uSlip));
        u = ite(bowing(i), u0, 0) + extAdd(i);
        stickN = ite(bowing(i), stuck, 1);
      };
      // advance: if (this.stick && !stick) this.slipped = true
      slipping(i) = junction(i) : (si.block(10), _);
    };
  };
  coreF(i) = outOf(core, 40 + i);
  coreW(i, k) = outOf(core, 10 * i + k);   // 6: the value written in bri, 7: in nut
  // render: s.slipped is read and cleared once per sample, after the os steps
  slipped(i) = (\(p).(ite(sub0, 0, p) | outOf(core, 44 + i))) ~ _;

  // render: the weighted sum at the bridge and the fourth-order decimation filter
  fsum = sum(i, 4, coreF(i) * gain(i)) + 1e-15;
  aaw = TAU * 0.39 / OS;
  aa(Q) = fi.tf22t(b, 2 * b, b, -2 * c / a0, (1 - al) / a0)
  with { c = cos(aaw); al = sin(aaw) / 2 / Q; a0 = 1 + al; b = (1 - c) / 2 / a0; };
  x = fsum : aa(0.5412) : aa(1.3066);
};

//============================ Host port (web build) =========================
// The page drives the model through Violin.fire, Violin.load and the gestures
// of a recorded player (the track). The web build (dsp/violin_web.dsp sets
// web = 1) has the controls through which its host passes them; this build
// has none of them and is played with the note controls above.
//   ev<k> n, type, a..e, neg   K event slots, applied in the order of k in the
//                              sample where the counter n changes: Violin.fire
//                              (type, a, b, c, d, e); neg is 1 when the
//                              original's time is negative during this event
//                              (no score playing). type 9 is Violin.load:
//                              fire(END), dyn = dynT, start = clock + a * fs,
//                              even0 = b (mean bow speed of the track), c
//                              track frames (0: no track).
//   playing                    1 while a score plays (Violin.time >= 0).
//   tr<j> <c>                  the track: column c of the frames f with f % 8 == j,
//                              which the host keeps around the frame being read.
//   tel                        a counter: a change asks for Violin.telemetry.
//   human                      p[10], the share of the recorded gestures,
//                              taken at the first sample as the original does.
web = 0;
K = 8;
webOr(widget, other) = case { (0) => other; (w) => widget; }(web);
portUI(k, j) = webOr(ba.take(j + 1, (
  nentry("h:Cremona/v:[9]Port/ev%k n", 0, 0, 1e9, 1),
  nentry("h:Cremona/v:[9]Port/ev%k type", 4, 0, 9, 1),
  nentry("h:Cremona/v:[9]Port/ev%k a", 0, -1000, 1000, 0.0001),
  nentry("h:Cremona/v:[9]Port/ev%k b", 0, -1000, 1000, 0.0001),
  nentry("h:Cremona/v:[9]Port/ev%k c", 0, -1000, 1000, 0.0001),
  nentry("h:Cremona/v:[9]Port/ev%k d", -1, -1, 3, 1),
  nentry("h:Cremona/v:[9]Port/ev%k e", 0, 0, 127, 0.0001),
  nentry("h:Cremona/v:[9]Port/ev%k neg", 1, 0, 1, 1))), ba.take(j + 1, (0, 4, 0, 0, 0, -1, 0, 1)));
ringUI(j, c) = webOr(nentry("h:Cremona/v:[9]Port/tr%j %c", 0, -1000, 1000, 0.0001), 0);
playingUI = webOr(nentry("h:Cremona/v:[9]Port/playing", 0, 0, 1, 1), 0);
telUI = webOr(nentry("h:Cremona/v:[9]Port/tel", 0, 0, 1e9, 1), 0);
humanUI = webOr(hslider("h:Cremona/v:[9]Port/human", 100, 0, 100, 0.1), 100);
playing = playingUI > 0;             // Violin.time >= 0
neg = not(playing);
HIST = 8;  // string steps per sample the display can follow: os <= 8, rates from 22.05 kHz

//============================ Violin.fire ====================================
// What the events change (fire()), of the violin, then of each string; then for
// each string plk, a pluck that the strings have not taken yet (at rest they run
// again only after the next control()), and iext, its strength (s.iext).
NEVK = 26 + 4 * 10;
NEV = NEVK + 4 * 2;
evState(at) = environment {
  gate = at(0); lead = at(1); dir = at(2); strokes = at(3); soft = at(4); atk = at(5); rel = at(6);
  dyn = at(7); dynT = at(8); dynI = at(9); vs = at(10); vr = at(11); trem = at(12); hand = at(13);
  hv = at(14); hb = at(15); hp = at(16); idleHand = at(17); fe = at(18); ve = at(19); age = at(20);
  knock = at(21); slide = at(22); start = at(23); even0 = at(24); nfr = at(25);
  from(i) = str(i, 0); to(i) = str(i, 1); gl(i) = str(i, 2); gi(i) = str(i, 3); held(i) = str(i, 4);
  want(i) = str(i, 5); acc(i) = str(i, 6); cat(i) = str(i, 7); sage(i) = str(i, 8); pluck(i) = str(i, 9);
  str(i, k) = at(26 + 10 * i + k);
  plk(i) = at(NEVK + i); iext(i) = at(NEVK + 4 + i);
};

// flip(): the direction of the bow after a change (no score playing: free, it
// also turns back near an end of the bow), and the softness of the new stroke
turned(free, bowPos, dir) = ite(free & (bowPos > 0.85), -1, ite(free & (bowPos < 0.15), 1, 0 - dir));
softness(attack) = clamp(0, 1, (attack - 0.05) / 0.05);

// One event on that state. Inputs: the slot (F: fired; T, A..E: type and
// arguments; NEG: time < 0), what fire() only reads (the bow position, the sample
// count, the energy, wt and pitch of the strings), the state; output: the state.
NSLOT = 8; NREAD = 2 + 4 * 3;
fire = named(NSLOT + NREAD + NEV, fireOn);
fireOn(l)
  = gateN, leadN, dirN, strokesN, softN, atkN, relN, dynN, dynTN, dynIN, vsN, vrN, tremN,
    handN, hvN, hbN, hpN, idleHandN, feN, veN, ageN, knockN, slideN, startN, even0N, nfrN,
    par(i, 4, strN(i)), par(i, 4, plkN(i)), par(i, 4, iextN(i))
with {
  F = nth(l, 0); T = nth(l, 1); A = nth(l, 2); B = nth(l, 3);
  C = nth(l, 4); D = nth(l, 5); E = nth(l, 6); NEG = nth(l, 7);
  bowPos = nth(l, 8); clk = nth(l, 9); en(i) = nth(l, 10 + i); wt(i) = nth(l, 14 + i); pit(i) = nth(l, 18 + i);
  s = evState(\(k).(nth(l, NSLOT + NREAD + k)));

  on(t) = (F > 0) & (T == t);
  isNote = on(0); isLift = on(1); isDyn = on(2); isVib = on(3); isPluck = on(5);
  isTrem = on(6); isHand = on(7); isFinger = on(8); isLoad = on(9);
  // the last branch of fire(): END and any other type
  isEnd = (F > 0) & not((T == 0) | (T == 1) | (T == 2) | (T == 3) | (T == 5) | (T == 6) | (T == 7) | (T == 8) | (T == 9));
  endLike = isEnd | isLoad;           // load() fires END first

  // chooseString: keep a slurred melody on one string when the hand can reach it
  autoString(n) = (n >= OPEN(1)) + (n >= OPEN(2)) + (n >= OPEN(3));
  choose(m, sl) = ite(keep, s.lead, autoString(m))
  with {
    up = m - stringAt(s.lead, OPEN);
    keep = (sl > 0) & (up >= 0) & (up < 13) & (abs(m - stringAt(s.lead, s.to)) < 6) & not((up > 6) & (s.lead < 3));
  };
  // NOTE: a midi (LOW..HIGH), b mode (0 new bow, 1 slur, 2 chord roll), c time, d string, e second note on d + 1
  am = clamp(LOW, HIGH, A);
  slurN = (B > 0) & (s.gate > 0);
  siN = ite(D >= 0, int(D), choose(am, slurN));
  onN(i) = (i == siN) | ((E > 0) & (i == siN + 1));
  // PLUCK: a midi, b strength, d string
  siP = ite(D >= 0, int(D), autoString(A));
  // FINGER: a midi (0: open string), c glide time
  aF = clamp(LOW, HIGH, A);
  siF = ite(A != 0, choose(aF, 1), s.lead);
  moveF = siF != s.lead;

  // finger(s, m, glide) on the strings that the event fingers
  fing(i) = (isNote & onN(i)) | (isPluck & (siP == i)) | (isFinger & (siF == i));
  mF(i) = ite(isNote, ite(i == siN, am, E), ite(isPluck, A, ite(A != 0, aF, OPEN(i))));
  glideF(i) = ite(isNote, ite(slurN & (s.want(i) > 0), C, 0.012), ite(isPluck, 0.008, C));
  quiet(i) = (en(i) < 1e-5) & (wt(i) < 0.01);
  knockOn = anyString(\(i).(fing(i) & (mF(i) != OPEN(i))));
  knockN = ite(knockOn, max(s.knock, 0.012), s.knock);
  slideOn(i) = fing(i) & not(quiet(i)) & (glideF(i) > 0.02);
  slideV(i) = min(0.004, 0.0011 * abs(mF(i) - pit(i)) * (4 - i) / 4 / max(0.03, glideF(i)) * 0.1);
  // the strings are fingered in their order: the last one sets the slide
  slideN = ite(slideOn(3), slideV(3), ite(slideOn(2), slideV(2), ite(slideOn(1), slideV(1), ite(slideOn(0), slideV(0), s.slide))));

  // flip(attack), after a NOTE that is not slurred
  flipN = isNote & not(slurN);
  attackN = max(0.004, ite(s.gate > 0, C * 0.5, C));
  dirN = ite(flipN, turned(NEG > 0, bowPos, s.dir), s.dir);
  strokesN = s.strokes + flipN;
  softN = ite(flipN, softness(attackN), s.soft);
  atkN = ite(flipN, attackN, s.atk);

  handStart = isHand & (D != 0) & (s.hand == 0);
  gateN = ite(isNote, 1, ite(isLift | isPluck | endLike | (isHand & (D == 0)), 0, s.gate));
  leadN = ite(isNote, ite((E > 0) & (B != 0), min(3, siN + 1), siN), ite(isPluck, siP, ite(isFinger, siF, s.lead)));
  relN = ite(isLift, max(0.01, A), ite(isPluck, 0.02, ite(isHand & (D == 0), 0.07, ite(endLike, 0.09, s.rel))));
  dynN = ite(isLoad, 1, s.dyn);
  dynTN = ite(isDyn, A, ite(endLike, 1, s.dynT));
  dynIN = ite(isDyn, (A - s.dyn) * CTL / FS / max(0.004, B), ite(endLike, (1 - s.dyn) * 0.002, s.dynI));
  vsN = ite(isVib, A, ite(endLike, 1, s.vs));
  vrN = ite(isVib, ite(B != 0, B, 1), ite(endLike, 1, s.vr));
  tremN = ite(isTrem, A, ite(endLike, 0, s.trem));
  handN = ite(isHand, D, s.hand); hvN = ite(isHand, A, s.hv); hbN = ite(isHand, B, s.hb); hpN = ite(isHand, C, s.hp);
  idleHandN = ite(isHand, 0, s.idleHand);
  feN = ite(handStart, 0, s.fe);
  veN = ite(isNote, s.ve * ite(slurN, 0.7, 0.3), ite(isPluck, s.ve * 0.3, s.ve));
  ageN = ite(isNote, ite(slurN, 0.08, 0), ite(isPluck, 0, ite(isFinger, 0.05, s.age)));
  startN = ite(isLoad, clk + A * FS, s.start);
  even0N = ite(isLoad, B, s.even0);
  nfrN = ite(isLoad, C, s.nfr);

  strN(i) = fromN, toN, glN, giN, heldN, wantN, accN, catN, sageN, pluckN
  with {
    f = fing(i);
    fromN = ite(f, ite(quiet(i), mF(i), pit(i)), s.from(i));
    toN = ite(f, mF(i), s.to(i));
    glN = ite(f, ite(quiet(i), 1, 0), s.gl(i));
    giN = ite(f, CTL / FS / max(0.008, glideF(i)), s.gi(i));
    heldN = ite(f, 1, ite((isNote & (B != 2)) | (isFinger & moveF), 0, s.held(i)));
    wantN = ite(isNote, onN(i), ite(isPluck, 0,
            ite(isFinger, ite((s.hand != 0) & (i == siF), 1, ite(moveF, 0, s.want(i))),
            ite(handStart & (i == s.lead), 1, s.want(i)))));
    newS = isNote & onN(i) & (s.want(i) == 0);     // if (!was) { s.acc = s.cat = 1; s.age = 0; s.pluck = 0; }
    bowS = newS | (flipN & (wantN > 0));              // and flip(): if (s.want) { s.acc = s.cat = 1; s.age = 0; }
    hs = handStart & (i == s.lead);                // fire(HAND): s.acc = 0; s.cat = 0
    accN = ite(bowS, 1, ite(hs, 0, s.acc(i)));
    catN = ite(bowS, 1, ite(hs, 0, s.cat(i)));
    sageN = ite(bowS, 0, s.sage(i));
    pluckN = ite(newS, 0, ite(plucked(i), 1, s.pluck(i)));
  };
  plucked(i) = isPluck & (siP == i);
  plkN(i) = ite(plucked(i), 1, s.plk(i));
  iextN(i) = ite(plucked(i), 1.25 * B / int(0.007 * FSI), s.iext(i));
};

// The events of a sample, in order: each stage applies the event of its slot.
// Inputs: the K slots, what fire() reads, the state.
fireAll = seq(k, K, stage(k)) : (si.block(NSLOT * K + NREAD), si.bus(NEV))
with {
  stage(k) = si.bus(NSLOT * K + NREAD + NEV)
    <: (si.bus(NSLOT * K + NREAD), si.block(NEV)),
       ((si.bus(NSLOT * K) <: par(m, NSLOT, ba.selector(NSLOT * k + m, NSLOT * K))), si.bus(NREAD + NEV) : fire);
};

//============================ Violin.control =================================
// control(), which Violin.render runs every CTL samples: the step calls it in an
// ondemand on tick. Inputs: the random state, the bow position, the level, the
// human amount and Violin.time, for each string its wave f and the steps left of
// its pluck, and the state after the events of the sample. Outputs: ctlOut, in
// the order of its last definition, ctlVals.
ctlOut(at) = environment {
  knob(i) = at(i);
  dir = at(10); soft = at(11); atk = at(12); strokes = at(13); v2 = at(14); fe = at(15); dyn = at(16);
  idleHand = at(17); swc = at(18); sws = at(19); ve = at(20); age = at(21); bowPos = at(22); lastN = at(23);
  lastBeta = at(24); crG = at(25); seed = at(26); idle = at(27); noise = at(28);
  pressure = at(29); speed = at(30); depth = at(31); vib = at(32);   // for the display
  f0(i) = str(i, 0); wt(i) = str(i, 1); pitch(i) = str(i, 2); energy(i) = str(i, 3); cat(i) = str(i, 4);
  acc(i) = str(i, 5); sage(i) = str(i, 6); rest(i) = str(i, 7); gl(i) = str(i, 8);
  db(i) = str(i, 9); dn(i) = str(i, 10); lp(i) = str(i, 11); g(i) = str(i, 12); N(i) = str(i, 13); gain(i) = str(i, 14);
  str(i, k) = at(33 + 15 * i + k);
};
violinControl = named(5 + 4 * 2 + NEV, controlOn);
controlOn(l) = ctlVals
with {
  seed = nth(l, 0); bowPos = nth(l, 1); level = nth(l, 2); hum = nth(l, 3); now = nth(l, 4);
  sf(i) = nth(l, 5 + i); sext(i) = nth(l, 9 + i);
  e = evState(\(k).(nth(l, 13 + k)));

  //---------------- Violin.control ----------------
  pC(i) = lagFrom(knob(i), min(1, H / 0.02), knob(i));
  // Human variation: slow random walks d1..d4, the sway of the violin, a faster one d5
  kw = H * 9; A = sqrt(6 / kw); k5 = H * 60;
  s1 = xs(seed); s2 = xs(s1); s3 = xs(s2); s4 = xs(s3); s5 = xs(s4); s6 = xs(s5);
  d1C = lag(kw, rnd(s1) * A);
  d2C = lag(kw, rnd(s2) * A);
  d3C = lag(kw, rnd(s3) * A);
  d4C = lag(kw, rnd(s4) * A);
  swayC = lag(H * 2, rnd(s5) * sqrt(3 / H));
  swaySC = lag(H * 3, swayC);
  swcC = cos(0.24 * swaySC); swsC = sin(0.24 * swaySC);
  d5C = lag(k5, rnd(s6) * sqrt(6 / k5));
  dynC = ite(abs(e.dynT - e.dyn) <= abs(e.dynI), e.dynT, e.dyn + e.dynI);
  // tremolo strokes, and a bow change at either end of the bow when no score plays
  tremOn = (e.gate > 0) & (e.trem > 0);
  tremTC = (\(r).(ite(tremOn, ite(r - H <= 0, (1 + 0.09 * d1C) / e.trem, r - H), r))) ~ _;   // time to the next stroke
  tremFire = tremOn & (tremTC' - H <= 0);
  autoFire = (e.gate > 0) & neg & (e.trem == 0) & (((bowPos > 0.97) & (e.dir > 0)) | ((bowPos < 0.03) & (e.dir < 0)));
  ctlFlip = tremFire | autoFire;
  ctlAttack = ite(tremFire, 0.012, 0.03);
  dirC = ite(ctlFlip, turned(neg, bowPos, e.dir), e.dir);
  softC = ite(ctlFlip, softness(ctlAttack), e.soft);
  atkC = ite(ctlFlip, ctlAttack, e.atk);
  strokesC = e.strokes + ctlFlip;
  flipped(i) = ctlFlip & (e.want(i) > 0);
  accF(i) = ite(flipped(i), 1, e.acc(i));
  catF(i) = ite(flipped(i), 1, e.cat(i));
  sageF(i) = ite(flipped(i), 0, e.sage(i));
  // Vibrato: late onset, uneven rate and depth, centre slightly below the note
  handOn = e.hand != 0;
  ageC = e.age + H;
  veC = e.ve + H / 0.34 * (ite(((e.gate > 0) | handOn) & (ageC > 0.1), 1, 0) - e.ve);
  vpC = (\(vp).(ite(vp1 > TAU, vp1 - TAU, vp1) with { vp1 = vp + TAU * pC(3) * e.vr * (1 + 0.035 * d3C) * H; })) ~ _;
  wave = (sin(vpC) - 0.2 + 0.08 * sin(2 * vpC)) * veC * e.vs * (1 + 0.1 * d4C);
  cents = wave * pC(4) + 1.6 * d3C;
  // Gestures of a human player: they replace the synthetic vibrato and shape the bow
  tr = playing & (e.nfr > 0);
  human = ite(tr, hum, 0);
  q = clamp(1, e.nfr - 4, now * 100);
  fi = int(q); ff = q - fi;
  T(fr, c) = ba.selectn(8, fr % 8, par(j, 8, ringUI(j, c)));   // tr[fr * TRACK + c]
  mix(o) = T(fi, o) + (T(fi + 1, o) - T(fi, o)) * ff;
  ta = T(fi - 1, 1); tb_ = T(fi, 1); tc = T(fi + 1, 1); td = T(fi + 2, 1);
  own = min(1, abs(pC(3) - 5.6));   // another vibrato rate keeps the measured extent
  tp = ite(abs(T(fi + 1, 0) - T(fi, 0)) > 0.8, ite(ff < 0.5, T(fi, 0), T(fi + 1, 0)), mix(0));  // a finger change stays a step
  tv = tb_ + 0.5 * ff * (tc - ta + ff * (2 * ta - 5 * tb_ + 4 * tc - td + ff * (3 * (tb_ - tc) + td - ta)));
  swayL = ite(tr, cents + human * ((tv + own * (mix(2) * min(1, pC(3)) * sin(vpC) - tv)) * pC(4) / 20 - cents), cents);
  flow = ite(tr, dynC * (e.even0 + human * (mix(3) - e.even0)), dynC);
  contact = ite(tr, 1 + human * (mix(4) - 1), 1);
  force = ite(tr, human * mix(5), 0);
  // Bow arm. The speed passes through zero at each bow change while the hair keeps contact.
  vmaxB = 0.85 * pow(max(0, pC(1)), 1.4) * flow * (1 + 0.09 * d1C + 0.04 * d5C);
  // by hand (fire(HAND)): the bow follows the mouse
  idleHandC = ite(handOn, e.idleHand + H, e.idleHand);
  vh = ite(idleHandC > 0.06, 0, clamp(-1.6, 1.6, e.hv));
  kh = min(1, H / 0.009);
  vmaxH = max(0.03, abs(v2C));
  ampH(amp) = amp + min(1, H / ite(vmaxH > amp, 0.008, 0.09)) * (vmaxH - amp);
  feH = e.fe + min(1, H / 0.012) * (1 - e.fe);
  // or as the player of the scores and of the keys
  onB = e.gate > 0;
  kv = min(1, H / (ite(onB, atkC, e.rel) * 0.5));
  feB = e.fe + min(1, H / ite(onB, atkC * 0.3, e.rel)) * (onB - e.fe);
  ampB(amp) = amp + min(1, H / 0.02) * (vmaxB - amp);
  on = handOn | onB;
  k12 = ite(handOn, kh, kv);
  v1C = lag(k12, ite(handOn, vh, ite(onB, dirC * vmaxB, 0)));
  v2C = lag(k12, v1C);
  feC = ite(handOn, feH, feB);
  ampC = (\(amp).(ite(handOn, ampH(amp), ampB(amp)))) ~ _;
  press = ite(handOn, e.hp, pC(0) + 0.16 * (flow - 1) + force);
  place = ite(handOn, e.hb, pC(2) * contact);
  // Corner rounding (Cremer)
  crT = pow(10, clamp(-10, 8, 22 * (press - 0.5) - 7 * log(max(0.02, place) / 0.11)) / 20);
  crGC = lagFrom(1, min(1, H / 0.015), crT);
  bowPosC = clamp(0.01, 0.99, bowPos + v2C * H / ite(handOn, 0.65, 1.7));
  dm = pC(7);
  pr = clamp(0, 1, press);
  // Violin.evened: the evenness table of the nearest rate
  rateRow = sum(j, 6, FS > (nth(tb.evenRates, j) + nth(tb.evenRates, j + 1)) / 2);
  even(j) = rdtable(tb.evenTable, int(rateRow * 47 + j));
  evened(ptc, amount) = 1 + amount * (even(i) + (even(i + 1) - even(i)) * (x - i) - 1)
  with { x = clamp(0, 45.99, ptc - LOW); i = int(x); };

  // The strings in control()
  glN(i) = min(1, e.gl(i) + e.gi(i));
  pitchG(i) = e.from(i) + (e.to(i) - e.from(i)) * glN(i) * glN(i) * (3 - 2 * glN(i));
  // the recorded finger: the pitch centre of the track, or an offset when it is small
  pitchN(i) = ite(tr & (e.held(i) > 0) & ((e.lead == i) | (e.want(i) > 0)),
                  ite(tp > 12, pitchG(i) + human * (clamp(pLo(i), pHi(i), tp) - pitchG(i)),
                      ite(e.to(i) != OPEN(i), pitchG(i) + human * tp, pitchG(i))),
                  pitchG(i));
  pLo(i) = ite(glN(i) < 1, min(e.from(i), e.to(i)) - 0.6, e.to(i) - 0.6);
  pHi(i) = ite(glN(i) < 1, max(e.from(i), e.to(i)) + 0.6, e.to(i) + 0.6);
  isOpen(i) = e.to(i) == OPEN(i);
  still(i) = (isOpen(i) & ite(tr, tp <= 12, pC(4) * e.vs < 1)) | (e.held(i) == 0);   // no finger to shake
  vib(i) = ite(still(i), 0, swayL);
  sf0(i) = hz(pitchN(i) + (vib(i) + ite((e.held(i) > 0) & not(tr), 1.2 * d3C, 0) + 9 * accF(i)) / 100);
  wtC(i) = lag(min(1, H / 0.007), ite((e.want(i) > 0) & (on | (feC > 0.02)), 1, 0));
  sageC(i) = sageF(i) + H;
  accC(i) = accF(i) * (1 - min(1, H / (0.035 * ins.CATCH)));
  catC(i) = ite(sageC(i) > 0.06 * ins.CATCH, catF(i) * (1 - H / (0.05 * ins.CATCH)), catF(i));
  calm(i) = 1 - 0.8 * accC(i);
  betaT(i) = ite(e.pluck(i) > 0, 0.23, ite((b0 > 0.07) & not(handOn), b0 + (0.07 - b0) * catC(i), b0))
  with { b0 = clamp(0.02, 0.25, place * (1 + (0.09 * d4C + 0.02 * d5C) * calm(i))); };
  betaC(i) = lagFrom(0.11, min(1, H / 0.004), betaT(i));
  // Pressure selects a point between the Schelleng minimum and maximum bow force
  NC(i) = ite(n < 1e-6, 0, n)
  with {
    hi = 0.72 * pow(min(1, betaC(i) / 0.08), 0.7);
    lo = min(0.26, hi * 0.75);
    n = wtC(i) * lo * pow(hi / lo, pr) * (ampC * (1 - softC) + softC * min(ampC, abs(v2C) + 0.15 * ampC) + 0.004)
        / ((MU_S - MU_D) * betaC(i)) * feC
        * max(0.4, 1 + 0.8 * accC(i) + 0.13 * d2C * calm(i) + 0.07 * d5C * calm(i) + 0.08 * wave);
  };
  lastNC = stringAt(e.lead, NC);
  lastBetaC = stringAt(e.lead, betaC);
  // Display: what the player makes of the knobs. The extent of the vibrato, in cents: the synthetic
  // one, or the measured one as swayL scales it; then the vibrato itself, on the string that leads
  depthL = (1 - human) * veC * e.vs * (1 + 0.1 * d4C) * pC(4) + human * extent * pC(4) / 20;
  extent = ite(tr, mix(2) * (1 - own + own * min(1, pC(3))), 0);
  depthC = ite(stringAt(e.lead, still), 0, depthL);
  vibC = stringAt(e.lead, vib);
  // Ringing time: open strings ring long, a held finger absorbs more, a finger that leaves absorbs most
  T60(i) = ite(isOpen(i), nth(ins.RING, 0), ite(e.held(i) > 0, nth(ins.RING, 1), nth(ins.RING, 2))) * pow(2, 1.6 - 5 * dm) * pow(ins.RINGF / sf0(i), 0.4);
  fc(i) = (ins.LOSSF + ins.LOSSD * i) * pow(2, 0.6 - 2 * dm);
  // BowedString.tune: loop losses, stiffness, and the delays without the phase delays of the loop filters
  tune(i) = db, dn, lp, g
  with {
    f0 = sf0(i);
    w = TAU * f0 / FSI; P = FSI / f0; s = sin(w); c = cos(w);
    q = exp(-TAU * ins.BRIDGEF / FSI);
    lp = exp(-TAU * fc(i) / FSI);
    ap = -0.8 + 0.09 * i;
    g = pow(10, -3 / (f0 * T60(i)));
    tbd = atan(q * s / (1 - q * c)) / w;
    tnd = atan(lp * s / (1 - lp * c)) / w + 2 - 4 * atan(ap * s / (1 + ap * c)) / w;
    db = max(2, betaC(i) * P - tbd);
    dn = clamp(2, SIZE - 8, P - db - tbd - tnd);
  };
  gainC(i) = 0.2 * pow(betaC(i) / 0.1, 0.5) * ite(e.pluck(i) > 0, 1.5, 1) * evened(pitchN(i), pC(5));
  energyC(i) = lag(min(1, H / 0.03), sf(i) * sf(i));
  // a string that nobody plays goes back to its open pitch
  rest(i) = (e.want(i) == 0) & (e.held(i) == 0) & (energyC(i) < 2e-5) & not(isOpen(i));
  // a pluck fired in this sample counts at once (fire(PLUCK) sets s.extN before control())
  plucking = anyString(\(i).((sext(i) > 0) | (e.plk(i) > 0)));
  idleC = not(on) & (level < 2e-6) & not(plucking);

  ctlVals = par(i, 10, pC(i)), dirC, softC, atkC, strokesC, v2C, feC, dynC, idleHandC, swcC, swsC, veC, ageC,
            bowPosC, lastNC, lastBetaC, crGC, s6, idleC, 0.5 * pC(6),
            pr, ampC, depthC, vibC,
            par(i, 4, (sf0(i), wtC(i), pitchN(i), energyC(i), catC(i), accC(i), sageC(i), rest(i), glN(i),
                       tune(i), NC(i), gainC(i)));
};

//============================ Violin ========================================
// The Violin object, once per sample: the events of the sample (fire), control()
// every CTL samples, then the strings, the body and the hall (render).
// What goes from one sample to the next here: the state of the events, and what
// the step computes from the outputs of the blocks. The rest lives in the blocks.
// Keep it so: with a recursion of its own in the step, a value that reads a block
// (cr, thud, band) makes faust-rs emit that block, the strings included, once more.
NS = NEV + 6 + 12 + 4 * 5;
stState(at) = environment {
  bowPos = at(NEV); level = at(NEV + 1); seed = at(NEV + 2); bodyV = at(NEV + 3);
  cr = at(NEV + 4); thud = at(NEV + 5); band(kb) = at(NEV + 6 + kb);
  pitch(i) = str(i, 0); wt(i) = str(i, 1); energy(i) = str(i, 2); f(i) = str(i, 3); ext(i) = str(i, 4);
  str(i, k) = at(NEV + 18 + 5 * i + k);
};
// its first values, in the order of evState and stState
INIT = (_, from(2), from(-1), _, _, from(0.04), from(0.08),        // gate lead dir strokes soft atk rel
        from(1), from(1), _, from(1), from(1), _,                  // dyn dynT dynI vs vr trem
        _, _, from(0.11), from(0.5), _,                            // hand hv hb hp idleHand
        _, _, _, _, _, _, from(1), _,                              // fe ve age knock slide start even0 nfr
        par(i, 4, (from(OPEN(i)), from(OPEN(i)), from(1), from(1), _, _, _, _, _, _)),   // from to gl gi held want acc cat sage pluck
        par(i, 8, _),                                              // plk iext
        from(0.3), _, from(48271), _, _, _, par(kb, 12, _),        // bowPos level seed bodyV cr thud band
        par(i, 4, (from(OPEN(i)), _, _, _, _)))                    // pitch wt energy f ext
with { from(v) = select2(first, _, v); };   // the other state variables start at 0, as every recursion does

// web = 0: the two outputs. web = 1: then the display values (the end of a
// block gives the state that Violin.telemetry reads) and, for each sample, the
// strings for the stroboscope (dsp/violin_web.dsp lists them).
NWEB = 35 + 1 + 4 * 4 + 2 * 4 * HIST + 4;
violinAll = (INIT : step) ~ si.bus(NS) : (si.block(NS), si.bus(2 + NWEB));
violin = violinAll : (_, _, si.block(NWEB));

step = named(NS, stepOn);
stepOn(l)
  = // next state, in the order of evState and stState
    e.gate, e.lead, atTick(c.dir, e.dir), strokesN, atTick(c.soft, e.soft), atTick(c.atk, e.atk), e.rel,
    atTick(c.dyn, e.dyn), e.dynT, e.dynI, e.vs, e.vr, e.trem,
    e.hand, e.hv, e.hb, e.hp, atTick(c.idleHand, e.idleHand),
    feN, atTick(c.ve, e.ve), atTick(c.age, e.age), knockN, slideN, e.start, e.even0, e.nfr,
    par(i, 4, (atRest(i, OPEN(i), e.from(i)), atRest(i, OPEN(i), e.to(i)), atTick(ite(c.rest(i), 1, c.gl(i)), e.gl(i)), e.gi(i),
               e.held(i), e.want(i), atTick(c.acc(i), e.acc(i)), atTick(c.cat(i), e.cat(i)), atTick(c.sage(i), e.sage(i)),
               atRest(i, 0, e.pluck(i)))),
    par(i, 4, ite(run, 0, e.plk(i))), par(i, 4, e.iext(i)),
    c.bowPos, levelN, seedN, bodyOut(2), cr, thud, par(kb, 12, band(kb)),
    par(i, 4, (c.pitch(i), c.wt(i), c.energy(i), ite(run, strOut(2 + i), s.f(i)), ite(run, strOut(6 + i), s.ext(i)))),
    // the outputs
    ite(run, limit(l1 * vol), 0), ite(run, limit(r1 * vol), 0),
    // display: the state that Violin.telemetry reads, at the end of a block
    e.lead, c.v2, c.lastN, c.lastBeta, c.bowPos, e.gate, e.hand, levelN, strokesN, feN,
    par(i, 4, c.wt(i)), par(i, 4, c.pitch(i)), par(i, 4, c.energy(i)), c.idle, par(kb, 12, band(kb)),
    // and for each sample: did the strings run, f0, db, dn, slipped, the lines
    run, par(i, 4, c.f0(i)), par(k, 12 + 2 * 4 * HIST, strOut(10 + k)),
    // and what the player makes of the knobs, at the end of a block too
    c.pressure, c.speed, c.depth, c.vib
with {
  s = stState(nth(l));                           // the state at the start of the sample
  e = evState(evOut);                            // after its events
  c = ctlOut(outOf((tick, ctlIn) : ondemand(violinControl)));   // what the last control() set
  // what the events and control() both write; a string that nobody plays goes back to its open pitch
  atTick(new, old) = ite(tick, new, old);
  atRest(i, new, old) = atTick(ite(c.rest(i), new, old), old);
  strokesN = atTick(c.strokes, e.strokes); feN = atTick(c.fe, e.fe);

  //---------------- Events: the note controls (the page's keyboard handlers) ----------------
  m = keyUI;
  pizz = articUI == 2;
  onE = (gateUI > 0) & (gateUI' == 0);
  offE = (gateUI == 0) & (gateUI' > 0);
  kchg = (gateUI > 0) & (gateUI' > 0) & (keyUI != keyUI');
  play = onE | kchg;                                   // noteOn
  rebow = (rebowUI > 0) & (rebowUI' == 0) & (gateUI > 0) & not(play);   // the space bar
  // noteOn: fire DYN(velocity, .02), TREM, NOTE(m, prev ? 1 : 0, prev ? glide : .04); pizzicato: PLUCK only
  noteEv = (play & not(pizz)) | rebow;
  noteB = kchg & not(rebow);
  noteC = ite(kchg & not(rebow), 0.025 + 0.004 * abs(keyUI - keyUI'), 0.04);
  pluckEv = play & pizz;
  dynEv = (play & not(pizz)) | ((gateUI > 0) & (gateUI' > 0) & (velUI != velUI') & not(play));
  tremEv = (play & not(pizz)) | (articUI != articUI');
  liftEv = offE & not(pizz);                           // noteOff: fire LIFT(.07)
  // the three events of a key, in the first three slots
  kbd(0) = dynEv, 2, velUI, ite(play, 0.02, 0.03), 0, -1, 0, neg;
  kbd(1) = tremEv, 6, (articUI == 1) * 11, 0, 0, -1, 0, neg;
  kbd(2) = noteEv | pluckEv | liftEv, ite(noteEv, 0, ite(pluckEv, 5, 1)), ite(liftEv, 0.07, m),
           ite(noteEv, noteB, velUI), noteC, -1, 0, neg;
  // then the K slots of the host port; a key takes the first three
  slotV(k, j) = ite((k < 3) & kfire, nth(kbd(min(k, 2)), j), portV)
  with {
    kfire = nth(kbd(min(k, 2)), 0) > 0;
    n = portUI(k, 0);
    portV = ite(j == 0, n != n', portUI(k, max(1, j)));
  };
  fired(k) = ((k < 3) & (nth(kbd(min(k, 2)), 0) > 0)) | (portUI(k, 0) != portUI(k, 0)');
  slot(k) = fired(k), par(j, 7, slotV(k, j + 1));
  anyFire = sum(k, K, fired(k)) > 0;

  //---------------- Violin.fire on the events of the sample ----------------
  evIn = par(k, K, slot(k)), s.bowPos, ba.time, par(i, 4, s.energy(i)), par(i, 4, s.wt(i)), par(i, 4, s.pitch(i)),
         par(k, NEV, nth(l, k));
  evOut(k) = ite(anyFire, outOf((anyFire, evIn) : ondemand(fireAll), k), nth(l, k));

  //---------------- Violin.control ----------------
  ctlIn = s.seed, s.bowPos, s.level, hum, now, par(i, 4, s.f(i)), par(i, 4, s.ext(i)), par(k, NEV, evOut(k));
  hum = ba.sAndH(first, humanUI) * 0.01;   // p[10]: setParams(p, true) only
  // Violin.time while a score plays; the exact quotient: q = 120.5 must not read as 120.49999
  now = max(0, (ba.time - e.start) / opaque(FS));

  //---------------- Violin.render ----------------
  run = not(c.idle);
  strOut = outOf((ite(run, OS, 0), tick, 0.0022 * s.bodyV, seedC, c.v2, c.noise,
                  par(i, 4, (c.db(i), c.dn(i), ba.sAndH(first, c.db(i)), ba.sAndH(first, c.dn(i)),
                             c.lp(i), c.g(i), c.N(i), c.gain(i), e.plk(i), e.iext(i)))) : ondemand(strings));
  bridge = strOut(0);
  // the random state: control() draws, then string 0, then the sliding finger
  seedC = atTick(c.seed, s.seed);
  seedS = ite(run, strOut(1), seedC);
  sK = xs(seedS); qn = rnd(sK);
  seedN = ite(knocking, sK, seedS);
  // corner rounding: this.cr += this.crK * (x - this.cr); x = this.cr + (x - this.cr) * this.crG
  cr = ite(run, s.cr + (1 - exp(-TAU * ins.CORNERF / FS)) * (bridge - s.cr), s.cr);
  xr = cr + (bridge - cr) * c.crG;
  // the knock of a finger on the fingerboard and the noise of a sliding finger
  knocking = run & (e.knock + e.slide > 1e-5);
  thud = ite(knocking, s.thud + 0.12 * (qn - s.thud), s.thud);
  knockN = ite(knocking, e.knock * exp(-1 / (0.0022 * FS)), e.knock);
  slideN = ite(knocking, e.slide * exp(-1 / (0.05 * FS)), e.slide);
  xk = ite(knocking, xr + (thud * 2.5 * e.knock + (qn - thud) * e.slide) * c.knob(6) * 4, xr);
  // body, then the player turns the violin a little in front of the microphones
  bodyOut = outOf((run, xk * (1 + 0.35 * c.knob(5)), c.knob(5), telReq) : ondemand(body));
  l0 = bodyOut(0) * c.swc - bodyOut(1) * c.sws;
  r0 = bodyOut(1) * c.swc + bodyOut(0) * c.sws;
  // Violin.telemetry: t[22 + k] *= .55, then the energy of the modes unless idle
  telReq = telUI != telUI';
  band(kb) = ite(telReq, s.band(kb) * 0.55 + ite(run, bodyOut(3 + kb), 0), s.band(kb));
  reverb = c.knob(8); wet = reverb > 1e-4;
  hallOut = outOf((run & wet, l0, r0) : ondemand(hall));
  l1 = ite(wet, l0 + hallOut(0) * reverb * 1.6, l0);
  r1 = ite(wet, r0 + hallOut(1) * reverb * 1.6, r0);
  levelN = ite(run, ite(abs(l1) > s.level, abs(l1), s.level * 0.9997), s.level);
  vol = c.knob(9) * c.knob(9) * 2;
};

process = case { (0) => violin; (w) => violinAll; }(web);
