declare name "Cremona";
declare description "Faust port of Cremona (georgi/violin), a physically modelled solo violin: four bowed waveguide strings with stick-slip friction, a modal body and a hall";
declare author "Faust port of georgi/violin (reference/index.html)";
declare version "0.1";
declare options "[midi:on]";

// The model of the original lives in reference/index.html, in the element
// <script type="text/plain" id="dsp">: classes BowedString, Body, Hall and Violin.
// Every block below names the method it follows. "fire" are the events the
// page sends to the model; the port derives them from the note controls as the
// page's keyboard handlers do (noteOn, noteOff, the space bar), and the web build
// (dsp/cremona_web.dsp) also takes them from its page (Host port, below).
//
// Rates. The control logic runs every CTL = 16 samples (Violin.control), the
// strings OS times per sample (Violin.os = round(180000 / fs)): here an
// `ondemand` with a count clock (faust-rs), whose body runs OS times per sample,
// sees the outer sample rate and reads the same inputs on every run, and does
// not run at all while the original is idle (Violin.render skips the strings,
// the body and the hall then). Needs faust-rs.

import("stdfaust.lib");
tb = library("cremona_tables.lib");

//============================ Constants (top of the dsp script) =============
TAU = 2 * ma.PI;
CTL = 16;
SIZE = 2048;                         // delay buffers of a string, in string steps
OPEN(i) = ba.take(i + 1, (55, 62, 69, 76));   // G3 D4 A4 E5
openAt(s) = ba.selectn(4, s, 55, 62, 69, 76);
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

FS = ma.SR;
OS = int(max(1, floor(180000 / FS + 0.5)));  // Violin constructor: Math.round(180000 / fs)
FSI = FS * OS;                               // rate of the strings
H = CTL / FS;                                // Violin.control: h
first = ba.time == 0;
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

// The note: the key and the gate of the page's keyboard (MIDI 55 to 100, the
// range of noteOn), the dynamic level of a note-on (1 for the computer keys,
// 0.35 + v / 127 * 1.1 for a MIDI velocity v; a change during a held note is
// the DYN of the expression controller, ramp 30 ms), the articulation buttons,
// and the space bar (a new bow stroke on the held note).
keyUI = hslider("h:Cremona/v:[0]Note/[0]key[midi:key]", 69, 55, 100, 1);
gateUI = button("h:Cremona/v:[0]Note/[1]gate");
velUI = hslider("h:Cremona/v:[0]Note/[2]velocity", 1, 0.1, 1.5, 0.01);
articUI = nentry("h:Cremona/v:[0]Note/[3]Articulation[style:radio{'Bowed':0;'Tremolo':1;'Pizzicato':2}]", 0, 0, 2, 1);
rebowUI = button("h:Cremona/v:[0]Note/[4]bow change");

//============================ Body (class Body) ==============================
// Body constructor: the resonators of the modes (dsp/cremona_tables.lib, made
// by the original's own code), one output per microphone, the low-mode bridge
// mobility v (Body.run: the sum of the first four), the dry path and the
// high-pass below the air mode. Then, when tel is set (web build), the energy
// of the modes in twelve bands, as Violin.telemetry adds it to t[22 + k].
body(x, amount, tel) = hp(lsum * amount + dry), hp(rsum * amount + dry), v,
                       ((tel, par(i, N, (y(i), y(i)'))) : ondemand(bands))
with {
  N = tb.nModes;
  d = x - x'';                                   // Body.run: d = x - x2
  coef(i) = b, a1, a2 with {
    w = TAU * ba.take(i + 1, tb.modeFreq) / FS;
    al = sin(w) / 2 / ba.take(i + 1, tb.modeQ);
    a0 = 1 + al;
    b = al / a0; a1 = 2 * cos(w) / a0; a2 = (al - 1) / a0;
  };
  // Below 27.8 kHz the original list stops at 0.45 fs (the same random draws, a shorter list).
  keep(i) = ba.take(i + 1, tb.modeFreq) < FS * 0.45;
  mode(i) = (step ~ (_, _)) : (_, !)
  with {
    b = coef(i) : (_, !, !);
    // y = b d + a1 y1 + a2 y2 with a1 = 2 + c1, a2 = -1 + e2: the small c1 and e2
    // keep the poles where they are in single precision (a1 is close to 2)
    w = TAU * ba.take(i + 1, tb.modeFreq) / FS;
    al = sin(w) / 2 / ba.take(i + 1, tb.modeQ);
    a0 = 1 + al;
    sw = sin(w / 2);
    c1 = (-4 * sw * sw - 2 * al) / a0;
    e2 = 2 * al / a0;
    step(y1, y2) = b * d + (2 * y1 - y2) + (c1 * y1 + e2 * y2), y1;
  };
  y(i) = mode(i) * keep(i);
  lsum = sum(i, N, ba.take(i + 1, tb.modeGL) * y(i));
  rsum = sum(i, N, ba.take(i + 1, tb.modeGR) * y(i));
  v = y(0) + y(1) + y(2) + y(3);
  // Violin.telemetry: k = i < 4 ? i : min(11, 4 + log2(f / 600) * 2.1 | 0),
  // c = a1 / (1 - a2), q = (y1 c - y2) / sqrt(max(.0004, 1 - c c)),
  // t[22 + k] += .45 sqrt(y1 y1 + q q) |gl|
  band(i) = ite(i < 4, i, min(11, int(4 + log(ba.take(i + 1, tb.modeFreq) / 600) / log(2) * 2.1)));
  energy(i, y1, y2) = 0.45 * sqrt(y1 * y1 + q * q) * abs(ba.take(i + 1, tb.modeGL))
  with {
    c = (coef(i) : (!, _, !)) / (1 - (coef(i) : (!, !, _)));
    q = (y1 * c - y2) / sqrt(max(0.0004, 1 - c * c));
  };
  bands = par(i, N, energy(i)) <: par(kb, 12, (par(i, N, *(band(i) == kb)) :> _));
  k = 1 - exp(-TAU * 2600 / FS);
  lp = (\(p).(p + k * (x - p))) ~ _;
  dry = lp * 0.4 * (1 - amount);
  // "Below the air mode the f-holes and the plates cancel": high-pass at 330 Hz, transposed direct form II
  hw = TAU * 330 / FS; hal = sin(hw) / 1.9; ha0 = 1 + hal;
  hb = (1 + cos(hw)) / 2 / ha0; h1 = 2 * cos(hw) / ha0; h2 = (hal - 1) / ha0;
  hp(u) = (st ~ (_, _)) : (!, !, _)
  with { st(z1, z2) = -2 * hb * u + h1 * p + z2, hb * u + h2 * p, p with { p = hb * u + z1; }; };
};

//============================ Hall (class Hall) ==============================
// Early reflections and an eight-line feedback delay network with a Householder matrix.
hall(l, r) = el + (o(0) - o(2) + o(4) - o(6)) * 0.8, er + (o(1) - o(3) + o(5) - o(7)) * 0.8
with {
  k = FS / opaque(48000);
  // (delay at 48 kHz, gain left, gain right) of the six early reflections, flat
  ER = (521, 0.5, 0, 877, 0, 0.46, 1307, 0.36, 0.1, 1733, 0.1, 0.34, 2311, 0.26, 0.08, 2903, 0.06, 0.25);
  erLen(j) = int(ba.take(3 * j + 1, ER) * k);
  erL(j) = ba.take(3 * j + 2, ER);
  erR(j) = ba.take(3 * j + 3, ER);
  len(j) = int(ba.take(j + 1, (1559, 1867, 2131, 2477, 2791, 3109, 3491, 3917)) * k);
  g(j) = pow(10, -3 * len(j) / FS / 2.1);
  m = (l + r) * 0.5;
  hpf = (\(h).(h + 0.012 * (m - h))) ~ _;
  pre = m - hpf;
  tapE(j) = pre @ min(16383, erLen(j));
  el = sum(j, 6, tapE(j) * erL(j));
  er = sum(j, 6, tapE(j) * erR(j));
  xin = pre @ 960;
  lfo = (\(p).(ite(p + dl > TAU, p + dl - TAU, p + dl))) ~ _ with { dl = TAU * 0.37 / FS; };
  mod = 14 + 12 * sin(lfo);
  // The network: W(j), the values written in the lines; inside the recursion
  // they arrive one sample late, so a read q samples back is W @ (q - 1).
  net = loop ~ si.bus(16) : (si.block(16), si.bus(8))
  with {
    loop(w0, w1, w2, w3, w4, w5, w6, w7, p0, p1, p2, p3, p4, p5, p6, p7) =
      par(j, 8, wN(j)), par(j, 8, lpN(j)), par(j, 8, oN(j))
    with {
      W(j) = ba.take(j + 1, (w0, w1, w2, w3, w4, w5, w6, w7));
      LP(j) = ba.take(j + 1, (p0, p1, p2, p3, p4, p5, p6, p7));
      y(j) = ite(j < 2, yMod, W(j) @ min(16000, len(j) - 1))
      with {
        dd = len(j) + ite(j == 1, 28 - mod, mod);
        q = int(dd); f = dd - q;
        yMod = W(j) @ min(16100, max(0, q - 1)) * (1 - f) + W(j) @ min(16100, max(0, q)) * f;
      };
      lpN(j) = LP(j) + 0.52 * (y(j) - LP(j));
      oN(j) = lpN(j) * g(j);
      total = sum(j, 8, oN(j)) * 0.25;
      wN(j) = xin * ite(j % 2, -0.5, 0.5) + oN(j) - total;
    };
  };
  o(j) = net : ba.selector(j, 8);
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
strings(ctl, mob, seedIn, vbT, noise,
        dbT0, dnT0, dbF0, dnF0, lossP0, gLoss0, NT0, gain0, plk0, iext0,
        dbT1, dnT1, dbF1, dnF1, lossP1, gLoss1, NT1, gain1, plk1, iext1,
        dbT2, dnT2, dbF2, dnF2, lossP2, gLoss2, NT2, gain2, plk2, iext2,
        dbT3, dnT3, dbF3, dnF3, lossP3, gLoss3, NT3, gain3, plk3, iext3)
  = x, seed(0), coreF(0), coreF(1), coreF(2), coreF(3), extN(0), extN(1), extN(2), extN(3),
    par(i, 4, db(i)), par(i, 4, dn(i)), par(i, 4, slipped(i)),
    par(i, 4, par(j, HIST, coreW(i, 6) @ j)), par(i, 4, par(j, HIST, coreW(i, 7) @ j))
with {
  pick(i, a, b, c, d) = ba.take(i + 1, (a, b, c, d));
  dbT(i) = pick(i, dbT0, dbT1, dbT2, dbT3);   dnT(i) = pick(i, dnT0, dnT1, dnT2, dnT3);
  dbF(i) = pick(i, dbF0, dbF1, dbF2, dbF3);   dnF(i) = pick(i, dnF0, dnF1, dnF2, dnF3);
  NT(i) = pick(i, NT0, NT1, NT2, NT3);        plk(i) = pick(i, plk0, plk1, plk2, plk3);
  iextIn(i) = pick(i, iext0, iext1, iext2, iext3);

  kk = ba.time;                       // runs since the start
  sub0 = (kk % OS) == 0;              // the first run of a sample
  ctlNow = sub0 & ctl;                // control() ran before this sample
  firstRun = kk == 0;
  steps = CTL * OS;                   // BowedString constructor: steps
  pB = exp(-TAU * 13000 / FSI);
  extN0 = int(0.007 * FSI);           // fire(PLUCK): s.extN = .007 * s.fs | 0

  // Values that control() sets on the string (tune: p, g; Violin.control: noise, gain), held to the next control.
  lossP(i) = ba.sAndH(ctlNow, pick(i, lossP0, lossP1, lossP2, lossP3));
  gLoss(i) = ba.sAndH(ctlNow, pick(i, gLoss0, gLoss1, gLoss2, gLoss3));
  gain(i) = ba.sAndH(ctlNow, pick(i, gain0, gain1, gain2, gain3));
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
  core = step ~ si.bus(40)
  with {
    step(lb0, ln0, x10, y10, y20, sk0, bri0, nut0, tb0, tn0,
         lb1, ln1, x11, y11, y21, sk1, bri1, nut1, tb1, tn1,
         lb2, ln2, x12, y12, y22, sk2, bri2, nut2, tb2, tn2,
         lb3, ln3, x13, y13, y23, sk3, bri3, nut3, tb3, tn3)
      = par(i, 4, next(i)), par(i, 4, f(i)), par(i, 4, slipping(i))
    with {
      S(i, k) = ba.take(10 * i + k + 1, (
        lb0, ln0, x10, y10, y20, sk0, bri0, nut0, tb0, tn0,
        lb1, ln1, x11, y11, y21, sk1, bri1, nut1, tb1, tn1,
        lb2, ln2, x12, y12, y22, sk2, bri2, nut2, tb2, tn2,
        lb3, ln3, x13, y13, y23, sk3, bri3, nut3, tb3, tn3));
      lb(i) = S(i, 0); ln(i) = S(i, 1); x1(i) = S(i, 2); y1(i) = S(i, 3); y2(i) = S(i, 4);
      stick(i) = 1 - S(i, 5);         // stored inverted: the state starts at 0, a string starts stuck
      bri(i) = S(i, 6); nut(i) = S(i, 7); tbw(i) = S(i, 8); tnw(i) = S(i, 9);

      f(i) = tapL(bri(i), db(i));     // incoming()
      vBridge = 0.0021 * (f(0) + f(1) + f(2) + f(3)) + mob;   // render: vb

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
  coreF(i) = core : ba.selector(40 + i, 48);
  coreW(i, k) = core : ba.selector(10 * i + k, 48);   // 6: the value written in bri, 7: in nut
  // render: s.slipped is read and cleared once per sample, after the os steps
  slipped(i) = (\(p).(ite(sub0, 0, p) | (core : ba.selector(44 + i, 48)))) ~ _;

  // render: the weighted sum at the bridge and the fourth-order decimation filter
  fsum = coreF(0) * gain(0) + coreF(1) * gain(1) + coreF(2) * gain(2) + coreF(3) * gain(3) + 1e-15;
  aaw = TAU * 0.39 / OS;
  aa(Q, u) = (st ~ (_, _)) : (!, !, _)
  with {
    c = cos(aaw); al = sin(aaw) / 2 / Q; a0 = 1 + al;
    b = (1 - c) / 2 / a0; a1 = 2 * c / a0; a2 = (al - 1) / a0;
    st(z1, z2) = 2 * b * u + a1 * y + z2, b * u + a2 * y, y with { y = b * u + z1; };
  };
  x = aa(1.3066, aa(0.5412, fsum));
};

//============================ Host port (web build) =========================
// The page drives the model through Violin.fire, Violin.load and the gestures
// of a recorded player (the track). The web build (dsp/cremona_web.dsp sets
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
HIST = 8;  // string steps per sample the display can follow: os <= 8, rates from 22.05 kHz

//============================ Violin.fire ====================================
// One event on the part of the state that fire() changes. F: the event is
// fired; T, A..E: type and arguments; NEG: time < 0. Then, read only: the bow
// position, the sample count, and for each string energy, wt and pitch. Then
// the state (CHAIN values, the same in and out): the violin's, then for each
// string from to gl gi held want acc cat age pluck, and plk, iext: a pluck
// fired in this sample and its strength (fire(PLUCK): s.iext).
NCHAIN = 26 + 4 * 12;
fire(F, T, A, B, C, D, E, NEG,
     bowPos, clk, en0, en1, en2, en3, wt0, wt1, wt2, wt3, pi0, pi1, pi2, pi3,
     gate, lead, dir, strokes, soft, atk, rel, dyn, dynT, dynI, vs, vr, trem,
     hand, hv, hb, hp, idleHand, fe, ve, age, knock, slide, start, even0, nfr,
     from0, to0, gl0, gi0, held0, want0, acc0, cat0, sage0, pluck0, plk0, iext0,
     from1, to1, gl1, gi1, held1, want1, acc1, cat1, sage1, pluck1, plk1, iext1,
     from2, to2, gl2, gi2, held2, want2, acc2, cat2, sage2, pluck2, plk2, iext2,
     from3, to3, gl3, gi3, held3, want3, acc3, cat3, sage3, pluck3, plk3, iext3)
  = gateN, leadN, dirN, strokesN, softN, atkN, relN, dynN, dynTN, dynIN, vsN, vrN, tremN,
    handN, hvN, hbN, hpN, idleHandN, feN, veN, ageN, knockN, slideN, startN, even0N, nfrN,
    par(i, 4, strN(i))
with {
  pick(i, a, b, c, d) = ba.take(i + 1, (a, b, c, d));
  en(i) = pick(i, en0, en1, en2, en3);  wt(i) = pick(i, wt0, wt1, wt2, wt3);  pit(i) = pick(i, pi0, pi1, pi2, pi3);
  from(i) = pick(i, from0, from1, from2, from3);  to(i) = pick(i, to0, to1, to2, to3);
  gl(i) = pick(i, gl0, gl1, gl2, gl3);  gi(i) = pick(i, gi0, gi1, gi2, gi3);
  held(i) = pick(i, held0, held1, held2, held3);  want(i) = pick(i, want0, want1, want2, want3);
  acc(i) = pick(i, acc0, acc1, acc2, acc3);  cat(i) = pick(i, cat0, cat1, cat2, cat3);
  sage(i) = pick(i, sage0, sage1, sage2, sage3);  pluck(i) = pick(i, pluck0, pluck1, pluck2, pluck3);
  plk(i) = pick(i, plk0, plk1, plk2, plk3);  iext(i) = pick(i, iext0, iext1, iext2, iext3);

  on(t) = (F > 0) & (T == t);
  isNote = on(0); isLift = on(1); isDyn = on(2); isVib = on(3); isPluck = on(5);
  isTrem = on(6); isHand = on(7); isFinger = on(8); isLoad = on(9);
  // the last branch of fire(): END and any other type
  isEnd = (F > 0) & not((T == 0) | (T == 1) | (T == 2) | (T == 3) | (T == 5) | (T == 6) | (T == 7) | (T == 8) | (T == 9));
  endLike = isEnd | isLoad;           // load() fires END first

  // chooseString: keep a slurred melody on one string when the hand can reach it
  autoString(n) = (n >= 62) + (n >= 69) + (n >= 76);
  choose(m, sl) = ite(keep, lead, autoString(m))
  with {
    up = m - openAt(lead);
    keep = (sl > 0) & (up >= 0) & (up < 13) & (abs(m - ba.selectn(4, lead, to0, to1, to2, to3)) < 6) & not((up > 6) & (lead < 3));
  };
  // NOTE: a midi (55..100), b mode (0 new bow, 1 slur, 2 chord roll), c time, d string, e second note on d + 1
  am = clamp(55, 100, A);
  slurN = (B > 0) & (gate > 0);
  siN = ite(D >= 0, int(D), choose(am, slurN));
  onN(i) = (i == siN) | ((E > 0) & (i == siN + 1));
  // PLUCK: a midi, b strength, d string
  siP = ite(D >= 0, int(D), autoString(A));
  // FINGER: a midi (0: open string), c glide time
  aF = clamp(55, 100, A);
  siF = ite(A != 0, choose(aF, 1), lead);
  moveF = siF != lead;

  // finger(s, m, glide) on the strings that the event fingers
  fing(i) = (isNote & onN(i)) | (isPluck & (siP == i)) | (isFinger & (siF == i));
  mF(i) = ite(isNote, ite(i == siN, am, E), ite(isPluck, A, ite(A != 0, aF, OPEN(i))));
  glideF(i) = ite(isNote, ite(slurN & (want(i) > 0), C, 0.012), ite(isPluck, 0.008, C));
  quiet(i) = (en(i) < 1e-5) & (wt(i) < 0.01);
  knockOn = (fing(0) & (mF(0) != OPEN(0))) | (fing(1) & (mF(1) != OPEN(1)))
          | (fing(2) & (mF(2) != OPEN(2))) | (fing(3) & (mF(3) != OPEN(3)));
  knockN = ite(knockOn, max(knock, 0.012), knock);
  slideOn(i) = fing(i) & not(quiet(i)) & (glideF(i) > 0.02);
  slideV(i) = min(0.004, 0.0011 * abs(mF(i) - pit(i)) * (4 - i) / 4 / max(0.03, glideF(i)) * 0.1);
  // the strings are fingered in their order: the last one sets the slide
  slideN = ite(slideOn(3), slideV(3), ite(slideOn(2), slideV(2), ite(slideOn(1), slideV(1), ite(slideOn(0), slideV(0), slide))));

  // flip(attack), after a NOTE that is not slurred
  flipN = isNote & not(slurN);
  attackN = max(0.004, ite(gate > 0, C * 0.5, C));
  dirN = ite(flipN, ite((NEG > 0) & (bowPos > 0.85), -1, ite((NEG > 0) & (bowPos < 0.15), 1, 0 - dir)), dir);
  strokesN = strokes + flipN;
  softN = ite(flipN, clamp(0, 1, (attackN - 0.05) / 0.05), soft);
  atkN = ite(flipN, attackN, atk);

  handStart = isHand & (D != 0) & (hand == 0);
  gateN = ite(isNote, 1, ite(isLift | isPluck | endLike | (isHand & (D == 0)), 0, gate));
  leadN = ite(isNote, ite((E > 0) & (B != 0), min(3, siN + 1), siN), ite(isPluck, siP, ite(isFinger, siF, lead)));
  relN = ite(isLift, max(0.01, A), ite(isPluck, 0.02, ite(isHand & (D == 0), 0.07, ite(endLike, 0.09, rel))));
  dynN = ite(isLoad, 1, dyn);
  dynTN = ite(isDyn, A, ite(endLike, 1, dynT));
  dynIN = ite(isDyn, (A - dyn) * CTL / FS / max(0.004, B), ite(endLike, (1 - dyn) * 0.002, dynI));
  vsN = ite(isVib, A, ite(endLike, 1, vs));
  vrN = ite(isVib, ite(B != 0, B, 1), ite(endLike, 1, vr));
  tremN = ite(isTrem, A, ite(endLike, 0, trem));
  handN = ite(isHand, D, hand); hvN = ite(isHand, A, hv); hbN = ite(isHand, B, hb); hpN = ite(isHand, C, hp);
  idleHandN = ite(isHand, 0, idleHand);
  feN = ite(handStart, 0, fe);
  veN = ite(isNote, ve * ite(slurN, 0.7, 0.3), ite(isPluck, ve * 0.3, ve));
  ageN = ite(isNote, ite(slurN, 0.08, 0), ite(isPluck, 0, ite(isFinger, 0.05, age)));
  startN = ite(isLoad, clk + A * FS, start);
  even0N = ite(isLoad, B, even0);
  nfrN = ite(isLoad, C, nfr);

  strN(i) = fromN, toN, glN, giN, heldN, wantN, accN, catN, sageN, pluckN, plkN, iextN
  with {
    f = fing(i);
    fromN = ite(f, ite(quiet(i), mF(i), pit(i)), from(i));
    toN = ite(f, mF(i), to(i));
    glN = ite(f, ite(quiet(i), 1, 0), gl(i));
    giN = ite(f, CTL / FS / max(0.008, glideF(i)), gi(i));
    heldN = ite(f, 1, ite((isNote & (B != 2)) | (isFinger & moveF), 0, held(i)));
    wantN = ite(isNote, onN(i), ite(isPluck, 0,
            ite(isFinger, ite((hand != 0) & (i == siF), 1, ite(moveF, 0, want(i))),
            ite(handStart & (i == lead), 1, want(i)))));
    newS = isNote & onN(i) & (want(i) == 0);       // if (!was) { s.acc = s.cat = 1; s.age = 0; s.pluck = 0; }
    bowS = newS | (flipN & (wantN > 0));          // and flip(): if (s.want) { s.acc = s.cat = 1; s.age = 0; }
    hs = handStart & (i == lead);                  // fire(HAND): s.acc = 0; s.cat = 0
    accN = ite(bowS, 1, ite(hs, 0, acc(i)));
    catN = ite(bowS, 1, ite(hs, 0, cat(i)));
    sageN = ite(bowS, 0, sage(i));
    pl = isPluck & (siP == i);
    pluckN = ite(newS, 0, ite(pl, 1, pluck(i)));
    plkN = ite(pl, 1, plk(i));
    iextN = ite(pl, 1.25 * B / int(0.007 * FSI), iext(i));
  };
};

// The events of a sample, in order: each stage takes the K slots (8 values
// each), the read-only values and the state, and applies its slot's event.
NSLOT = 8 * K; NRO = 14;
fireAll = seq(k, K, stage(k)) : (si.block(NSLOT + NRO), si.bus(NCHAIN))
with {
  stage(k) = si.bus(NSLOT + NRO + NCHAIN)
    <: (si.bus(NSLOT + NRO), si.block(NCHAIN)),
       ((si.bus(NSLOT) <: par(m, 8, ba.selector(8 * k + m, NSLOT))), si.bus(NRO + NCHAIN) : fire);
};

//============================ Violin.control =================================
// violinControl is control(), which Violin.render runs every CTL samples: the
// step calls it in an ondemand on tick, so it is computed once every CTL samples.
// Inputs: the knobs' values smoothed at the last tick, the state it reads (after
// the events of the sample), the human amount and Violin.time; for each string,
// its state. Outputs: the values it sets, in the order of ctlVals (at the end).
violinControl(p0, p1, p2, p3, p4, p5, p6, p7, p8, p9, seed, d1, d2, d3, d4, d5, sway, swayS, tremT, vp,
        v1, v2, amp, crG, bowPos, level, hum, now, gateE, leadE, dirE, strokesE, softE, atkE, relE,
        dynE, dynTE, dynIE, vsE, vrE, tremE, handE, hvE, hbE, hpE, idleHandE, feE, veE, ageE, nfrE,
        even0E, fromE0, toE0, glE0, giE0, heldE0, wantE0, accE0, catE0, sageE0, pluckE0, plkEv0,
        wt0, beta0, energy0, sfv0, extN0, fromE1, toE1, glE1, giE1, heldE1, wantE1, accE1, catE1,
        sageE1, pluckE1, plkEv1, wt1, beta1, energy1, sfv1, extN1, fromE2, toE2, glE2, giE2,
        heldE2, wantE2, accE2, catE2, sageE2, pluckE2, plkEv2, wt2, beta2, energy2, sfv2, extN2,
        fromE3, toE3, glE3, giE3, heldE3, wantE3, accE3, catE3, sageE3, pluckE3, plkEv3, wt3,
        beta3, energy3, sfv3, extN3)
  = ctlVals
with {
  pick(i, a, b, c, d) = ba.take(i + 1, (a, b, c, d));
  sel(i, a, b, c, d) = ba.selectn(4, i, a, b, c, d);   // a run-time index
  p(i) = ba.take(i + 1, (p0, p1, p2, p3, p4, p5, p6, p7, p8, p9));
  fromE(i) = pick(i, fromE0, fromE1, fromE2, fromE3);
  toE(i) = pick(i, toE0, toE1, toE2, toE3);
  glE(i) = pick(i, glE0, glE1, glE2, glE3);
  giE(i) = pick(i, giE0, giE1, giE2, giE3);
  heldE(i) = pick(i, heldE0, heldE1, heldE2, heldE3);
  wantE(i) = pick(i, wantE0, wantE1, wantE2, wantE3);
  accE(i) = pick(i, accE0, accE1, accE2, accE3);
  catE(i) = pick(i, catE0, catE1, catE2, catE3);
  sageE(i) = pick(i, sageE0, sageE1, sageE2, sageE3);
  pluckE(i) = pick(i, pluckE0, pluckE1, pluckE2, pluckE3);
  plkEv(i) = pick(i, plkEv0, plkEv1, plkEv2, plkEv3);
  wt(i) = pick(i, wt0, wt1, wt2, wt3);
  beta(i) = pick(i, beta0, beta1, beta2, beta3);
  energy(i) = pick(i, energy0, energy1, energy2, energy3);
  sf(i) = pick(i, sfv0, sfv1, sfv2, sfv3);
  playing = playingUI > 0;
  neg = not(playing);

  // flip(attack) in control(): the bow changes direction
  flip(d, attack) = dF, clamp(0, 1, (attack - 0.05) / 0.05), attack
  with { dF = ite(neg & (bowPos > 0.85), -1, ite(neg & (bowPos < 0.15), 1, 0 - d)); };

  //---------------- Violin.control ----------------
  pC(i) = p(i) + (knob(i) - p(i)) * min(1, H / 0.02);
  // Human variation: slow random walks d1..d4, the sway of the violin, a faster one d5
  kw = H * 9; A = sqrt(6 / kw); k5 = H * 60;
  s1 = xs(seed); s2 = xs(s1); s3 = xs(s2); s4 = xs(s3); s5 = xs(s4); s6 = xs(s5);
  d1C = d1 + kw * (rnd(s1) * A - d1);
  d2C = d2 + kw * (rnd(s2) * A - d2);
  d3C = d3 + kw * (rnd(s3) * A - d3);
  d4C = d4 + kw * (rnd(s4) * A - d4);
  swayC = sway + H * 2 * (rnd(s5) * sqrt(3 / H) - sway);
  swaySC = swayS + H * 3 * (swayC - swayS);
  swcC = cos(0.24 * swaySC); swsC = sin(0.24 * swaySC);
  d5C = d5 + k5 * (rnd(s6) * sqrt(6 / k5) - d5);
  dynC = ite(abs(dynTE - dynE) <= abs(dynIE), dynTE, dynE + dynIE);
  // tremolo strokes, and a bow change at either end of the bow when no score plays
  tremOn = (gateE > 0) & (tremE > 0);
  tremFire = tremOn & (tremT - H <= 0);
  tremTC = ite(tremOn, ite(tremFire, (1 + 0.09 * d1C) / tremE, tremT - H), tremT);
  autoFire = (gateE > 0) & neg & (tremE == 0) & (((bowPos > 0.97) & (dirE > 0)) | ((bowPos < 0.03) & (dirE < 0)));
  ctlFlip = tremFire | autoFire;
  ctlAttack = ite(tremFire, 0.012, 0.03);
  dirC = ite(ctlFlip, flip(dirE, ctlAttack) : (_, !, !), dirE);
  softC = ite(ctlFlip, flip(dirE, ctlAttack) : (!, _, !), softE);
  atkC = ite(ctlFlip, flip(dirE, ctlAttack) : (!, !, _), atkE);
  strokesC = strokesE + ctlFlip;
  flipped(i) = ctlFlip & (wantE(i) > 0);
  accF(i) = ite(flipped(i), 1, accE(i));
  catF(i) = ite(flipped(i), 1, catE(i));
  sageF(i) = ite(flipped(i), 0, sageE(i));
  // Vibrato: late onset, uneven rate and depth, centre slightly below the note
  handOn = handE != 0;
  ageC = ageE + H;
  veC = veE + H / 0.34 * (ite(((gateE > 0) | handOn) & (ageC > 0.1), 1, 0) - veE);
  vpC = ite(vp1 > TAU, vp1 - TAU, vp1) with { vp1 = vp + TAU * pC(3) * vrE * (1 + 0.035 * d3C) * H; };
  wave = (sin(vpC) - 0.2 + 0.08 * sin(2 * vpC)) * veC * vsE * (1 + 0.1 * d4C);
  cents = wave * pC(4) + 1.6 * d3C;
  // Gestures of a human player: they replace the synthetic vibrato and shape the bow
  tr = playing & (nfrE > 0);
  human = ite(tr, hum, 0);
  q = clamp(1, nfrE - 4, now * 100);
  fi = int(q); ff = q - fi;
  T(fr, c) = ba.selectn(8, fr % 8, par(j, 8, ringUI(j, c)));   // tr[fr * TRACK + c]
  mix(o) = T(fi, o) + (T(fi + 1, o) - T(fi, o)) * ff;
  ta = T(fi - 1, 1); tb_ = T(fi, 1); tc = T(fi + 1, 1); td = T(fi + 2, 1);
  own = min(1, abs(pC(3) - 5.6));   // another vibrato rate keeps the measured extent
  tp = ite(abs(T(fi + 1, 0) - T(fi, 0)) > 0.8, ite(ff < 0.5, T(fi, 0), T(fi + 1, 0)), mix(0));  // a finger change stays a step
  tv = tb_ + 0.5 * ff * (tc - ta + ff * (2 * ta - 5 * tb_ + 4 * tc - td + ff * (3 * (tb_ - tc) + td - ta)));
  swayL = ite(tr, cents + human * ((tv + own * (mix(2) * min(1, pC(3)) * sin(vpC) - tv)) * pC(4) / 20 - cents), cents);
  flow = ite(tr, dynC * (even0E + human * (mix(3) - even0E)), dynC);
  contact = ite(tr, 1 + human * (mix(4) - 1), 1);
  force = ite(tr, human * mix(5), 0);
  // Bow arm. The speed passes through zero at each bow change while the hair keeps contact.
  vmaxB = 0.85 * pow(max(0, pC(1)), 1.4) * flow * (1 + 0.09 * d1C + 0.04 * d5C);
  // by hand (fire(HAND)): the bow follows the mouse
  idleHandC = ite(handOn, idleHandE + H, idleHandE);
  vh = ite(idleHandC > 0.06, 0, clamp(-1.6, 1.6, hvE));
  kh = min(1, H / 0.009);
  v1H = v1 + kh * (vh - v1); v2H = v2 + kh * (v1H - v2);
  vmaxH = max(0.03, abs(v2H));
  ampH = amp + min(1, H / ite(vmaxH > amp, 0.008, 0.09)) * (vmaxH - amp);
  feH = feE + min(1, H / 0.012) * (1 - feE);
  // or as the player of the scores and of the keys
  onB = gateE > 0;
  kv = min(1, H / (ite(onB, atkC, relE) * 0.5));
  v1B = v1 + kv * (ite(onB, dirC * vmaxB, 0) - v1);
  v2B = v2 + kv * (v1B - v2);
  feB = feE + min(1, H / ite(onB, atkC * 0.3, relE)) * (onB - feE);
  ampB = amp + min(1, H / 0.02) * (vmaxB - amp);
  on = handOn | onB;
  v1C = ite(handOn, v1H, v1B); v2C = ite(handOn, v2H, v2B);
  feC = ite(handOn, feH, feB); ampC = ite(handOn, ampH, ampB);
  press = ite(handOn, hpE, pC(0) + 0.16 * (flow - 1) + force);
  place = ite(handOn, hbE, pC(2) * contact);
  // Corner rounding (Cremer)
  crT = pow(10, clamp(-10, 8, 22 * (press - 0.5) - 7 * log(max(0.02, place) / 0.11)) / 20);
  crGC = crG + min(1, H / 0.015) * (crT - crG);
  bowPosC = clamp(0.01, 0.99, bowPos + v2C * H / ite(handOn, 0.65, 1.7));
  dm = pC(7);
  pr = clamp(0, 1, press);
  // Violin.evened: the evenness table of the nearest rate
  rateRow = sum(j, 6, FS > (ba.take(j + 1, tb.evenRates) + ba.take(j + 2, tb.evenRates)) / 2);
  even(j) = rdtable(tb.evenTable, int(rateRow * 47 + j));
  evened(ptc, amount) = 1 + amount * (even(i) + (even(i + 1) - even(i)) * (x - i) - 1)
  with { x = clamp(0, 45.99, ptc - 55); i = int(x); };

  // The strings in control()
  glN(i) = min(1, glE(i) + giE(i));
  pitchG(i) = fromE(i) + (toE(i) - fromE(i)) * glN(i) * glN(i) * (3 - 2 * glN(i));
  // the recorded finger: the pitch centre of the track, or an offset when it is small
  pitchN(i) = ite(tr & (heldE(i) > 0) & ((leadE == i) | (wantE(i) > 0)),
                  ite(tp > 12, pitchG(i) + human * (clamp(pLo(i), pHi(i), tp) - pitchG(i)),
                      ite(toE(i) != OPEN(i), pitchG(i) + human * tp, pitchG(i))),
                  pitchG(i));
  pLo(i) = ite(glN(i) < 1, min(fromE(i), toE(i)) - 0.6, toE(i) - 0.6);
  pHi(i) = ite(glN(i) < 1, max(fromE(i), toE(i)) + 0.6, toE(i) + 0.6);
  isOpen(i) = toE(i) == OPEN(i);
  vib(i) = ite(isOpen(i) & ite(tr, tp <= 12, pC(4) * vsE < 1), 0, ite(heldE(i) > 0, swayL, 0));
  sf0(i) = hz(pitchN(i) + (vib(i) + ite((heldE(i) > 0) & not(tr), 1.2 * d3C, 0) + 9 * accF(i)) / 100);
  wtC(i) = wt(i) + min(1, H / 0.007) * (ite((wantE(i) > 0) & (on | (feC > 0.02)), 1, 0) - wt(i));
  sageC(i) = sageF(i) + H;
  accC(i) = accF(i) * (1 - min(1, H / 0.035));
  catC(i) = ite(sageC(i) > 0.06, catF(i) * (1 - H / 0.05), catF(i));
  calm(i) = 1 - 0.8 * accC(i);
  betaT(i) = ite(pluckE(i) > 0, 0.23, ite((b0 > 0.07) & not(handOn), b0 + (0.07 - b0) * catC(i), b0))
  with { b0 = clamp(0.02, 0.25, place * (1 + (0.09 * d4C + 0.02 * d5C) * calm(i))); };
  betaC(i) = beta(i) + min(1, H / 0.004) * (betaT(i) - beta(i));
  // Pressure selects a point between the Schelleng minimum and maximum bow force
  NC(i) = ite(n < 1e-6, 0, n)
  with {
    hi = 0.72 * pow(min(1, betaC(i) / 0.08), 0.7);
    lo = min(0.26, hi * 0.75);
    n = wtC(i) * lo * pow(hi / lo, pr) * (ampC * (1 - softC) + softC * min(ampC, abs(v2C) + 0.15 * ampC) + 0.004)
        / ((MU_S - MU_D) * betaC(i)) * feC
        * max(0.4, 1 + 0.8 * accC(i) + 0.13 * d2C * calm(i) + 0.07 * d5C * calm(i) + 0.08 * wave);
  };
  lastNC = sel(leadE, NC(0), NC(1), NC(2), NC(3));
  lastBetaC = sel(leadE, betaC(0), betaC(1), betaC(2), betaC(3));
  // Ringing time: open strings ring long, a held finger absorbs more, a finger that leaves absorbs most
  T60(i) = ite(isOpen(i), 1.9, ite(heldE(i) > 0, 0.8, 0.3)) * pow(2, 1.6 - 5 * dm) * pow(440 / sf0(i), 0.4);
  fc(i) = (6200 + 2300 * i) * pow(2, 0.6 - 2 * dm);
  // BowedString.tune: loop losses, stiffness, and the delays without the phase delays of the loop filters
  tune(i) = db, dn, lp, g
  with {
    f0 = sf0(i);
    w = TAU * f0 / FSI; P = FSI / f0; s = sin(w); c = cos(w);
    q = exp(-TAU * 13000 / FSI);
    lp = exp(-TAU * fc(i) / FSI);
    ap = -0.8 + 0.09 * i;
    g = pow(10, -3 / (f0 * T60(i)));
    tbd = atan(q * s / (1 - q * c)) / w;
    tnd = atan(lp * s / (1 - lp * c)) / w + 2 - 4 * atan(ap * s / (1 + ap * c)) / w;
    db = max(2, betaC(i) * P - tbd);
    dn = clamp(2, SIZE - 8, P - db - tbd - tnd);
  };
  gainC(i) = 0.2 * pow(betaC(i) / 0.1, 0.5) * ite(pluckE(i) > 0, 1.5, 1) * evened(pitchN(i), pC(5));
  energyC(i) = energy(i) + min(1, H / 0.03) * (sf(i) * sf(i) - energy(i));
  // a string that nobody plays goes back to its open pitch
  rest(i) = (wantE(i) == 0) & (heldE(i) == 0) & (energyC(i) < 2e-5) & not(isOpen(i));
  // a pluck fired in this sample counts at once (fire(PLUCK) sets s.extN before control())
  plucking = (extN0 > 0) | (extN1 > 0) | (extN2 > 0) | (extN3 > 0)
           | (plkEv(0) > 0) | (plkEv(1) > 0) | (plkEv(2) > 0) | (plkEv(3) > 0);
  idleC = not(on) & (level < 2e-6) & not(plucking);

  ctlVals = par(i, 10, pC(i)), dirC, softC, atkC, strokesC, v1C, v2C, feC, ampC, dynC, tremTC, idleHandC, swayC, swaySC, swcC, swsC, veC, vpC, ageC, d1C, d2C, d3C, d4C, d5C, bowPosC, lastNC, lastBetaC, crGC, s6, idleC, 0.5 * pC(6),
            par(i, 4, (sf0(i), wtC(i), pitchN(i), energyC(i), catC(i), accC(i), sageC(i), betaC(i), rest(i), glN(i),
                       tune(i), NC(i), gainC(i)));
};

//============================ Violin ========================================
// The state of the Violin object and of the control part of its strings,
// updated once per sample: the events of the sample (fire), then control()
// every CTL samples, then the strings, the body and the hall (render).
NG = 72;   // violin state
NSV = 17;  // per string
NS = NG + 4 * NSV;

INIT = (par(i, 10, from(knob(i))),
        _, from(2), from(-1), _, _, from(0.04), from(0.08),        // gate lead dir strokes soft atk rel
        _, _, _, _, from(1), from(1), _,                           // v1 v2 fe amp dyn dynT dynI
        from(1), from(1), _, _,                                    // vs vr trem tremT
        _, _, from(0.11), from(0.5), _,                            // hand hv hb hp idleHand
        _, _, from(1), _,                                          // sway swayS swc sws
        _, _, _,                                                   // ve vp age
        _, _, _, _, _,                                             // d1..d5
        from(0.3), _, _, _, _, from(1),                            // bowPos knock slide thud cr crG
        _, from(1), from(48271), _,                                // level idle seed bodyV
        _, from(1), _, _, _,                                       // start even0 nfr lastN lastBeta
        si.bus(12),                                                // the mode bands of the display (t[22 + k])
        par(i, 4, (from(OPEN(i)), from(OPEN(i)), from(1), from(1), _, from(OPEN(i)), _, _, _, _, _, from(0.11), _, _, _, _, from(hz(OPEN(i))))))
with { from(v) = select2(first, _, v); };   // the other state variables start at 0, as every recursion does

// web = 0: the two outputs. web = 1: then the display values (the end of a
// block gives the state that Violin.telemetry reads) and, for each sample, the
// strings for the stroboscope (dsp/cremona_web.dsp lists them).
NWEB = 35 + 1 + 4 * 4 + 2 * 4 * HIST;
violinAll = (INIT : step) ~ si.bus(NS) : (si.block(NS), si.bus(2 + NWEB));
violin = violinAll : (_, _, si.block(NWEB));

step(p0, p1, p2, p3, p4, p5, p6, p7, p8, p9,
     gate, lead, dir, strokes, soft, atk, rel,
     v1, v2, fe, amp, dyn, dynT, dynI,
     vs, vr, trem, tremT,
     hand, hv, hb, hp, idleHand,
     sway, swayS, swc, sws,
     ve, vp, age,
     d1, d2, d3, d4, d5,
     bowPos, knock, slide, thud, cr, crG,
     level, idle, seed, bodyV,
     start, even0, nfr, lastN, lastBeta,
     bd0, bd1, bd2, bd3, bd4, bd5, bd6, bd7, bd8, bd9, bd10, bd11,
     from0, to0, gl0, gi0, held0, pitch0, want0, wt0, cat0, acc0, sage0, beta0, pluck0, energy0, f0, extN0, hz0,
     from1, to1, gl1, gi1, held1, pitch1, want1, wt1, cat1, acc1, sage1, beta1, pluck1, energy1, f1, extN1, hz1,
     from2, to2, gl2, gi2, held2, pitch2, want2, wt2, cat2, acc2, sage2, beta2, pluck2, energy2, f2, extN2, hz2,
     from3, to3, gl3, gi3, held3, pitch3, want3, wt3, cat3, acc3, sage3, beta3, pluck3, energy3, f3, extN3, hz3)
  = // next state (same order as the arguments), then the outputs
    par(i, 10, ite(tick, pT(i), p(i))),
    gateE, leadE, ite(tick, dirCT, dirE), ite(tick, strokesCT, strokesE), ite(tick, softCT, softE), ite(tick, atkCT, atkE), relE,
    ite(tick, v1CT, v1), ite(tick, v2CT, v2), ite(tick, feCT, feE), ite(tick, ampCT, amp), ite(tick, dynCT, dynE), dynTE, dynIE,
    vsE, vrE, tremE, ite(tick, tremTCT, tremT),
    handE, hvE, hbE, hpE, ite(tick, idleHandCT, idleHandE),
    ite(tick, swayCT, sway), ite(tick, swaySCT, swayS), ite(tick, swcCT, swc), ite(tick, swsCT, sws),
    ite(tick, veCT, veE), ite(tick, vpCT, vp), ite(tick, ageCT, ageE),
    ite(tick, d1CT, d1), ite(tick, d2CT, d2), ite(tick, d3CT, d3), ite(tick, d4CT, d4), ite(tick, d5CT, d5),
    ite(tick, bowPosCT, bowPos), knockO, slideO, thudO, crO, crGN,
    levelO, idleN, seedO, bodyVO,
    startE, even0E, nfrE, ite(tick, lastNCT, lastN), ite(tick, lastBetaCT, lastBeta),
    par(kb, 12, bandN(kb)),
    par(i, 4, stringNext(i)),
    outL, outR,
    // display: the state that Violin.telemetry reads, at the end of a block
    leadE, ite(tick, v2CT, v2), ite(tick, lastNCT, lastN), ite(tick, lastBetaCT, lastBeta), ite(tick, bowPosCT, bowPos),
    gateE, handE, levelO, ite(tick, strokesCT, strokesE), ite(tick, feCT, feE),
    par(i, 4, ite(tick, wtCT(i), wt(i))), par(i, 4, ite(tick, pitchNT(i), pitch(i))), par(i, 4, ite(tick, energyCT(i), energy(i))),
    idleN, par(kb, 12, bandN(kb)),
    // and for each sample: did the strings run, f0, db, dn, slipped, the lines
    run, par(i, 4, hzN(i)), (strOut : (si.block(10), si.bus(12 + 2 * 4 * HIST)))
with {
  pick(i, a, b, c, d) = ba.take(i + 1, (a, b, c, d));
  sel(i, a, b, c, d) = ba.selectn(4, i, a, b, c, d);   // a run-time index
  p(i) = ba.take(i + 1, (p0, p1, p2, p3, p4, p5, p6, p7, p8, p9));
  bd(kb) = ba.take(kb + 1, (bd0, bd1, bd2, bd3, bd4, bd5, bd6, bd7, bd8, bd9, bd10, bd11));
  from(i) = pick(i, from0, from1, from2, from3);   to(i) = pick(i, to0, to1, to2, to3);
  gl(i) = pick(i, gl0, gl1, gl2, gl3);             gi(i) = pick(i, gi0, gi1, gi2, gi3);
  held(i) = pick(i, held0, held1, held2, held3);   pitch(i) = pick(i, pitch0, pitch1, pitch2, pitch3);
  want(i) = pick(i, want0, want1, want2, want3);   wt(i) = pick(i, wt0, wt1, wt2, wt3);
  cat(i) = pick(i, cat0, cat1, cat2, cat3);        acc(i) = pick(i, acc0, acc1, acc2, acc3);
  sage(i) = pick(i, sage0, sage1, sage2, sage3);   beta(i) = pick(i, beta0, beta1, beta2, beta3);
  pluck(i) = pick(i, pluck0, pluck1, pluck2, pluck3);
  energy(i) = pick(i, energy0, energy1, energy2, energy3);
  sf(i) = pick(i, f0, f1, f2, f3);                 sext(i) = pick(i, extN0, extN1, extN2, extN3);
  shz(i) = pick(i, hz0, hz1, hz2, hz3);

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
  playing = playingUI > 0;
  neg = not(playing);
  // the three events of a key, in the first three slots
  kbd(0) = dynEv, 2, velUI, ite(play, 0.02, 0.03), 0, -1, 0, neg;
  kbd(1) = tremEv, 6, (articUI == 1) * 11, 0, 0, -1, 0, neg;
  kbd(2) = noteEv | pluckEv | liftEv, ite(noteEv, 0, ite(pluckEv, 5, 1)), ite(liftEv, 0.07, m),
           ite(noteEv, noteB, velUI), noteC, -1, 0, neg;
  // then the K slots of the host port; a key takes the first three
  slotV(k, j) = ite((k < 3) & kfire, ba.take(j + 1, kbd(min(k, 2))), portV)
  with {
    kfire = ba.take(1, kbd(min(k, 2))) > 0;
    n = portUI(k, 0);
    portV = ite(j == 0, n != n', portUI(k, max(1, j)));
  };
  fired(k) = ((k < 3) & (ba.take(1, kbd(min(k, 2))) > 0)) | (portUI(k, 0) != portUI(k, 0)');
  slot(k) = fired(k), par(j, 7, slotV(k, j + 1));
  anyFire = sum(k, K, fired(k)) > 0;

  //---------------- Violin.fire on the events of the sample ----------------
  chainState = gate, lead, dir, strokes, soft, atk, rel, dyn, dynT, dynI, vs, vr, trem,
               hand, hv, hb, hp, idleHand, fe, ve, age, knock, slide, start, even0, nfr,
               par(i, 4, (from(i), to(i), gl(i), gi(i), held(i), want(i), acc(i), cat(i), sage(i), pluck(i), 0, 0));
  chainOut = (anyFire, par(k, K, slot(k)), bowPos, ba.time, par(i, 4, energy(i)), par(i, 4, wt(i)), par(i, 4, pitch(i)), chainState)
          : ondemand(fireAll);
  cv(j) = ite(anyFire, chainOut : ba.selector(j, NCHAIN), chainState : ba.selector(j, NCHAIN));
  gateE = cv(0); leadE = cv(1); dirE = cv(2); strokesE = cv(3); softE = cv(4); atkE = cv(5); relE = cv(6);
  dynE = cv(7); dynTE = cv(8); dynIE = cv(9); vsE = cv(10); vrE = cv(11); tremE = cv(12);
  handE = cv(13); hvE = cv(14); hbE = cv(15); hpE = cv(16); idleHandE = cv(17); feE = cv(18);
  veE = cv(19); ageE = cv(20); knockE = cv(21); slideE = cv(22); startE = cv(23); even0E = cv(24); nfrE = cv(25);
  sv(i, k) = cv(26 + 12 * i + k);
  fromE(i) = sv(i, 0); toE(i) = sv(i, 1); glE(i) = sv(i, 2); giE(i) = sv(i, 3); heldE(i) = sv(i, 4);
  wantE(i) = sv(i, 5); accE(i) = sv(i, 6); catE(i) = sv(i, 7); sageE(i) = sv(i, 8); pluckE(i) = sv(i, 9);
  plkEv(i) = sv(i, 10); iextE(i) = sv(i, 11);

  hum = ba.sAndH(first, humanUI) * 0.01;   // p[10]: setParams(p, true) only
  seedC = ite(tick, s6T, seed);
  // Violin.time while a score plays; the exact quotient: q = 120.5 must not read as 120.49999
  now = max(0, (ba.time - startE) / opaque(FS));
  hzN(i) = ite(tick, sf0T(i), shz(i));

  idleN = ite(tick, idleCT, idle);

  // the next state of a string: from to gl gi held pitch want wt cat acc age beta pluck energy f extN f0
  stringNext(i) =
    ite(tick, ite(restT(i), OPEN(i), fromE(i)), fromE(i)),
    ite(tick, ite(restT(i), OPEN(i), toE(i)), toE(i)),
    ite(tick, ite(restT(i), 1, glNT(i)), glE(i)),
    giE(i), heldE(i),
    ite(tick, pitchNT(i), pitch(i)),
    wantE(i),
    ite(tick, wtCT(i), wt(i)),
    ite(tick, catCT(i), catE(i)),
    ite(tick, accCT(i), accE(i)),
    ite(tick, sageCT(i), sageE(i)),
    ite(tick, betaCT(i), beta(i)),
    ite(tick, ite(restT(i), 0, pluckE(i)), pluckE(i)),
    ite(tick, energyCT(i), energy(i)),
    ite(idleN, sf(i), strOut : ba.selector(2 + i, NSTR)),
    ite(idleN, sext(i), strOut : ba.selector(6 + i, NSTR)),
    hzN(i);

  // control() once every CTL samples (Violin.render: tick), in an ondemand
  ctlIn = par(i, 10, p(i)), seed, d1, d2, d3, d4, d5, sway, swayS, tremT, vp, v1, v2, amp, crG, bowPos, level, hum, now,
          gateE, leadE, dirE, strokesE, softE, atkE, relE, dynE, dynTE, dynIE, vsE, vrE, tremE,
          handE, hvE, hbE, hpE, idleHandE, feE, veE, ageE, nfrE, even0E,
          par(i, 4, (fromE(i), toE(i), glE(i), giE(i), heldE(i), wantE(i), accE(i), catE(i), sageE(i), pluckE(i), plkEv(i),
                     wt(i), beta(i), energy(i), sf(i), sext(i)));
  NCV = outputs(violinControl);
  ctlAll = (tick, ctlIn) : ondemand(violinControl);
  pT(i) = ctlAll : ba.selector(i, NCV);
  dirCT = ctlAll : ba.selector(10, NCV);
  softCT = ctlAll : ba.selector(11, NCV);
  atkCT = ctlAll : ba.selector(12, NCV);
  strokesCT = ctlAll : ba.selector(13, NCV);
  v1CT = ctlAll : ba.selector(14, NCV);
  v2CT = ctlAll : ba.selector(15, NCV);
  feCT = ctlAll : ba.selector(16, NCV);
  ampCT = ctlAll : ba.selector(17, NCV);
  dynCT = ctlAll : ba.selector(18, NCV);
  tremTCT = ctlAll : ba.selector(19, NCV);
  idleHandCT = ctlAll : ba.selector(20, NCV);
  swayCT = ctlAll : ba.selector(21, NCV);
  swaySCT = ctlAll : ba.selector(22, NCV);
  swcCT = ctlAll : ba.selector(23, NCV);
  swsCT = ctlAll : ba.selector(24, NCV);
  veCT = ctlAll : ba.selector(25, NCV);
  vpCT = ctlAll : ba.selector(26, NCV);
  ageCT = ctlAll : ba.selector(27, NCV);
  d1CT = ctlAll : ba.selector(28, NCV);
  d2CT = ctlAll : ba.selector(29, NCV);
  d3CT = ctlAll : ba.selector(30, NCV);
  d4CT = ctlAll : ba.selector(31, NCV);
  d5CT = ctlAll : ba.selector(32, NCV);
  bowPosCT = ctlAll : ba.selector(33, NCV);
  lastNCT = ctlAll : ba.selector(34, NCV);
  lastBetaCT = ctlAll : ba.selector(35, NCV);
  crGCT = ctlAll : ba.selector(36, NCV);
  s6T = ctlAll : ba.selector(37, NCV);
  idleCT = ctlAll : ba.selector(38, NCV);
  noiseT = ctlAll : ba.selector(39, NCV);
  sf0T(i) = ctlAll : ba.selector(40 + 16 * i + 0, NCV);
  wtCT(i) = ctlAll : ba.selector(40 + 16 * i + 1, NCV);
  pitchNT(i) = ctlAll : ba.selector(40 + 16 * i + 2, NCV);
  energyCT(i) = ctlAll : ba.selector(40 + 16 * i + 3, NCV);
  catCT(i) = ctlAll : ba.selector(40 + 16 * i + 4, NCV);
  accCT(i) = ctlAll : ba.selector(40 + 16 * i + 5, NCV);
  sageCT(i) = ctlAll : ba.selector(40 + 16 * i + 6, NCV);
  betaCT(i) = ctlAll : ba.selector(40 + 16 * i + 7, NCV);
  restT(i) = ctlAll : ba.selector(40 + 16 * i + 8, NCV);
  glNT(i) = ctlAll : ba.selector(40 + 16 * i + 9, NCV);
  NCT(i) = ctlAll : ba.selector(40 + 16 * i + 14, NCV);
  gainCT(i) = ctlAll : ba.selector(40 + 16 * i + 15, NCV);
  tuneT(i) = ctlAll <: par(j, 4, ba.selector(40 + 16 * i + 10 + j, NCV));

  //---------------- Violin.render ----------------
  pN(i) = ite(tick, pT(i), p(i));
  dbFirst(i) = ba.sAndH(first, tuneT(i) : (_, !, !, !));
  dnFirst(i) = ba.sAndH(first, tuneT(i) : (!, _, !, !));
  clock = ite(idleN, 0, OS);
  NSTR = 10 + 12 + 2 * 4 * HIST;
  strOut = (clock, tick, 0.0022 * bodyV, seedC, v2CT, noiseT,
            par(i, 4, (tuneT(i) : (_, _, !, !)), dbFirst(i), dnFirst(i), (tuneT(i) : (!, !, _, _)), NCT(i), gainCT(i), plkEv(i), iextE(i)))
           : ondemand(strings);
  xs0 = strOut : ba.selector(0, NSTR);
  seedS = ite(idleN, seedC, strOut : ba.selector(1, NSTR));
  run = not(idleN);
  // corner rounding: this.cr += this.crK * (x - this.cr); x = this.cr + (x - this.cr) * this.crG
  crK = 1 - exp(-TAU * 2000 / FS);
  crGN = ite(tick, crGCT, crG);
  crN = cr + crK * (xs0 - cr);
  xr = crN + (xs0 - crN) * crGN;
  // the knock of a finger on the fingerboard and the noise of a sliding finger
  knocking = run & (knockE + slideE > 1e-5);
  sK = xs(seedS);
  qn = rnd(sK);
  thudN = thud + 0.12 * (qn - thud);
  kd = exp(-1 / (0.0022 * FS)); sd = exp(-1 / (0.05 * FS));
  xk = ite(knocking, xr + (thudN * 2.5 * knockE + (qn - thudN) * slideE) * pN(6) * 4, xr);
  seedO = ite(knocking, sK, seedS);
  thudO = ite(knocking, thudN, thud);
  knockO = ite(knocking, knockE * kd, knockE);
  slideO = ite(knocking, slideE * sd, slideE);
  crO = ite(run, crN, cr);
  // body, then the player turns the violin a little in front of the microphones
  telReq = telUI != telUI';
  color = 1 + 0.35 * pN(5);
  bodyOut = (run, xk * color, pN(5), telReq) : ondemand(body);
  bl = bodyOut : ba.selector(0, 15); br = bodyOut : ba.selector(1, 15);
  bodyVO = bodyOut : ba.selector(2, 15);
  // Violin.telemetry: t[22 + k] *= .55, then the energy of the modes unless idle
  bandN(kb) = ite(telReq, bd(kb) * 0.55 + ite(run, bodyOut : ba.selector(3 + kb, 15), 0), bd(kb));
  swcN = ite(tick, swcCT, swc); swsN = ite(tick, swsCT, sws);
  l0 = bl * swcN - br * swsN;
  r0 = br * swcN + bl * swsN;
  wet = pN(8) > 1e-4;
  hallOut = (run & wet, l0, r0) : ondemand(hall);
  l1 = ite(wet, l0 + (hallOut : (_, !)) * pN(8) * 1.6, l0);
  r1 = ite(wet, r0 + (hallOut : (!, _)) * pN(8) * 1.6, r0);
  levelO = ite(run, ite(abs(l1) > level, abs(l1), level * 0.9997), level);
  vol = pN(9) * pN(9) * 2;
  outL = ite(run, limit(l1 * vol), 0);
  outR = ite(run, limit(r1 * vol), 0);
};

process = case { (0) => violin; (w) => violinAll; }(web);
