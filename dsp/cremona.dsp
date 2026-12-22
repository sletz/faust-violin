declare name "Cremona";
declare description "Faust port of Cremona (georgi/violin), a physically modelled solo violin: four bowed waveguide strings with stick-slip friction, a modal body and a hall";
declare author "Faust port of georgi/violin (reference/index.html)";
declare version "0.1";
declare options "[midi:on]";

// The model of the original lives in reference/index.html, in the element
// <script type="text/plain" id="dsp">: classes BowedString, Body, Hall and Violin.
// Every block below names the method it follows. "fire" are the events the
// page sends to the model; the port derives them from the note controls as the
// page's keyboard handlers do (noteOn, noteOff, the space bar).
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
// high-pass below the air mode.
body(x, amount) = hp(lsum * amount + dry), hp(rsum * amount + dry), v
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

limit(x) = ite(abs(x) < 0.7, x, ma.signum(x) * (0.7 + 0.28 * ma.tanh((abs(x) - 0.7) / 0.28)));

//============================ Strings (class BowedString) ===================
// One run of this block is one step of the four strings (Violin.render, the
// loop over os). Inputs, the same on the OS runs of a sample:
//   ctl, mob, seedIn, vbT, noise, then for each string: dbT, dnT, dbF, dnF,
//   lossP, gLoss, NT, gain, pluckEv, iext
// Outputs: the decimated sum x (after the fourth-order filter of the
// constructor), the random state of string 0 (shared with Violin.rnd), the
// wave arriving at the bridge of each string (BowedString.f) and the remaining
// steps of each pluck (BowedString.extN).
strings(ctl, mob, seedIn, vbT, noise,
        dbT0, dnT0, dbF0, dnF0, lossP0, gLoss0, NT0, gain0, plk0, iext0,
        dbT1, dnT1, dbF1, dnF1, lossP1, gLoss1, NT1, gain1, plk1, iext1,
        dbT2, dnT2, dbF2, dnF2, lossP2, gLoss2, NT2, gain2, plk2, iext2,
        dbT3, dnT3, dbF3, dnF3, lossP3, gLoss3, NT3, gain3, plk3, iext3)
  = x, seed(0), coreF(0), coreF(1), coreF(2), coreF(3), extN(0), extN(1), extN(2), extN(3)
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
  tapL(W, d) = -f * q * r / 6 * rd(i - 2) + p * q * r / 2 * rd(i - 1) - p * f * r / 2 * rd(i) + p * f * q / 6 * rd(i + 1)
  with {
    i = int(d); f = d - i; p = f + 1; q = f - 1; r = f - 2;
    rd(j) = W @ min(SIZE - 1, max(0, j));
  };
  tapLin(W, d) = W @ min(SIZE - 1, max(0, i - 1)) * (1 - f) + W @ min(SIZE - 1, max(0, i)) * f
  with { i = int(d); f = d - i; };

  // The four strings, coupled at the bridge: incoming() on each, then advance(vBridge).
  core = step ~ si.bus(40)
  with {
    step(lb0, ln0, x10, y10, y20, sk0, bri0, nut0, tb0, tn0,
         lb1, ln1, x11, y11, y21, sk1, bri1, nut1, tb1, tn1,
         lb2, ln2, x12, y12, y22, sk2, bri2, nut2, tb2, tn2,
         lb3, ln3, x13, y13, y23, sk3, bri3, nut3, tb3, tn3)
      = par(i, 4, next(i)), par(i, 4, f(i))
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

      next(i) = lbN, xN, xN, a, b, 1 - stickN, vN + u, vB + u, tN + TORS * u, tB + TORS * u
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
    };
  };
  coreF(i) = core : ba.selector(40 + i, 44);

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

//============================ Violin ========================================
// The state of the Violin object and of the control part of its strings,
// updated once per sample: the events of the sample (fire), then control()
// every CTL samples, then the strings, the body and the hall (render).
// Hand bowing (EV.HAND, EV.FINGER), the scores and the recorded gestures of
// the human player (load, track) are not ported: see the README.
NG = 47;   // violin state
NSV = 16;  // per string
NS = NG + 4 * NSV;

INIT = (knob(0), knob(1), knob(2), knob(3), knob(4), knob(5), knob(6), knob(7), knob(8), knob(9),
        0, 2, -1, 0, 0.04, 0.08,          // gate lead dir soft atk rel
        0, 0, 0, 0, 1, 1, 0,              // v1 v2 fe amp dyn dynT dynI
        0, 0, 1, 0,                       // sway swayS swc sws
        0, 0, 0,                          // ve vp age
        0, 0, 0, 0, 0,                    // d1..d5
        0, 0, 0.3,                        // trem tremT bowPos
        0, 0, 0, 0, 1,                    // knock slide thud cr crG
        0, 1, 48271, 0,                   // level idle seed bodyV
        par(i, 4, (OPEN(i), OPEN(i), 1, 1, 0, OPEN(i), 0, 0, 0, 0, 0, 0.11, 0, 0, 0, 0)));

violin = (initState : step) ~ si.bus(NS) : (si.block(NS), _, _)
with {
  initState = (si.bus(NS), INIT) : ro.interleave(NS, 2) : par(i, NS, select2(first));
};

step(p0, p1, p2, p3, p4, p5, p6, p7, p8, p9,
     gate, lead, dir, soft, atk, rel,
     v1, v2, fe, amp, dyn, dynT, dynI,
     sway, swayS, swc, sws,
     ve, vp, age,
     d1, d2, d3, d4, d5,
     trem, tremT, bowPos,
     knock, slide, thud, cr, crG,
     level, idle, seed, bodyV,
     from0, to0, gl0, gi0, held0, pitch0, want0, wt0, cat0, acc0, sage0, beta0, pluck0, energy0, f0, extN0,
     from1, to1, gl1, gi1, held1, pitch1, want1, wt1, cat1, acc1, sage1, beta1, pluck1, energy1, f1, extN1,
     from2, to2, gl2, gi2, held2, pitch2, want2, wt2, cat2, acc2, sage2, beta2, pluck2, energy2, f2, extN2,
     from3, to3, gl3, gi3, held3, pitch3, want3, wt3, cat3, acc3, sage3, beta3, pluck3, energy3, f3, extN3)
  = // next state (same order as the arguments), then the two outputs
    par(i, 10, ite(tick, pC(i), p(i))),
    gateE, leadE, ite(tick, dirC, dirE), ite(tick, softC, softE), ite(tick, atkC, atkE), relE,
    ite(tick, v1C, v1), ite(tick, v2C, v2), ite(tick, feC, fe), ite(tick, ampC, amp), ite(tick, dynC, dyn), dynTE, dynIE,
    ite(tick, swayC, sway), ite(tick, swaySC, swayS), ite(tick, swcC, swc), ite(tick, swsC, sws),
    ite(tick, veC, veE), ite(tick, vpC, vp), ite(tick, ageC, ageE),
    ite(tick, d1C, d1), ite(tick, d2C, d2), ite(tick, d3C, d3), ite(tick, d4C, d4), ite(tick, d5C, d5),
    tremE, ite(tick, tremTC, tremT), ite(tick, bowPosC, bowPos),
    knockO, slideO, thudO, crO, crGN,
    levelO, idleN, seedO, bodyVO,
    par(i, 4, stringNext(i)),
    outL, outR
with {
  pick(i, a, b, c, d) = ba.take(i + 1, (a, b, c, d));
  sel(i, a, b, c, d) = ba.selectn(4, i, a, b, c, d);   // a run-time index
  p(i) = ba.take(i + 1, (p0, p1, p2, p3, p4, p5, p6, p7, p8, p9));
  from(i) = pick(i, from0, from1, from2, from3);   to(i) = pick(i, to0, to1, to2, to3);
  gl(i) = pick(i, gl0, gl1, gl2, gl3);             gi(i) = pick(i, gi0, gi1, gi2, gi3);
  held(i) = pick(i, held0, held1, held2, held3);   pitch(i) = pick(i, pitch0, pitch1, pitch2, pitch3);
  want(i) = pick(i, want0, want1, want2, want3);   wt(i) = pick(i, wt0, wt1, wt2, wt3);
  cat(i) = pick(i, cat0, cat1, cat2, cat3);        acc(i) = pick(i, acc0, acc1, acc2, acc3);
  sage(i) = pick(i, sage0, sage1, sage2, sage3);   beta(i) = pick(i, beta0, beta1, beta2, beta3);
  pluck(i) = pick(i, pluck0, pluck1, pluck2, pluck3);
  energy(i) = pick(i, energy0, energy1, energy2, energy3);
  sf(i) = pick(i, f0, f1, f2, f3);                 sext(i) = pick(i, extN0, extN1, extN2, extN3);

  //---------------- Events: the page's keyboard handlers, then Violin.fire ----------------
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
  dynRamp = ite(play, 0.02, 0.03);
  tremEv = (play & not(pizz)) | (articUI != articUI');
  liftEv = offE & not(pizz);                           // noteOff: fire LIFT(.07)

  // fire(DYN), fire(TREM)
  dynTE = ite(dynEv, velUI, dynT);
  dynIE = ite(dynEv, (velUI - dyn) * CTL / FS / max(0.004, dynRamp), dynI);
  tremE = ite(tremEv, (articUI == 1) * 11, trem);

  // chooseString: keep a slurred melody on one string when the hand can reach it
  autoString(n) = (n >= 62) + (n >= 69) + (n >= 76);
  slur = noteB & (gate > 0);
  siN = ite(keep, lead, autoString(m))
  with {
    up = m - openAt(lead);
    keep = slur & (up >= 0) & (up < 13) & (abs(m - sel(lead, to0, to1, to2, to3)) < 6) & not((up > 6) & (lead < 3));
  };
  siP = autoString(m);
  si = ite(noteEv, siN, siP);
  fingered(i) = (noteEv & (siN == i)) | (pluckEv & (siP == i));
  // finger(s, m, glide)
  glideN(i) = ite(slur & (want(i) > 0), noteC, 0.012);
  glide(i) = ite(noteEv, glideN(i), 0.008);
  quiet(i) = (energy(i) < 1e-5) & (wt(i) < 0.01);
  slideCand(i) = ite(not(quiet(i)) & (glide(i) > 0.02),
                     min(0.004, 0.0011 * abs(m - pitch(i)) * (4 - i) / 4 / max(0.03, glide(i)) * 0.1), slide);
  knockE = ite(noteEv | pluckEv, ite(m != openAt(si), max(knock, 0.012), knock), knock);
  slideE = ite(noteEv, sel(siN, slideCand(0), slideCand(1), slideCand(2), slideCand(3)), slide);
  // flip(attack): the bow changes direction (time < 0: no score is playing)
  flip(d, attack) = dF, clamp(0, 1, (attack - 0.05) / 0.05), attack
  with { dF = ite(bowPos > 0.85, -1, ite(bowPos < 0.15, 1, -d)); };
  noteFlip = noteEv & not(slur);
  noteAttack = max(0.004, ite(gate > 0, noteC * 0.5, noteC));
  dirE = ite(noteFlip, flip(dir, noteAttack) : (_, !, !), dir);
  softE = ite(noteFlip, flip(dir, noteAttack) : (!, _, !), soft);
  atkE = ite(noteFlip, flip(dir, noteAttack) : (!, !, _), atk);
  gateE = ite(noteEv, 1, ite(pluckEv | liftEv, 0, gate));
  leadE = ite(noteEv | pluckEv, si, lead);
  relE = ite(pluckEv, 0.02, ite(liftEv, 0.07, rel));
  veE = ite(noteEv, ve * ite(slur, 0.7, 0.3), ite(pluckEv, ve * 0.3, ve));
  ageE = ite(noteEv, ite(slur, 0.08, 0), ite(pluckEv, 0, age));
  // the strings after the events
  wantE(i) = ite(noteEv, siN == i, ite(pluckEv, 0, want(i)));
  fromE(i) = ite(fingered(i), ite(quiet(i), m, pitch(i)), from(i));
  glE(i) = ite(fingered(i), ite(quiet(i), 1, 0), gl(i));
  giE(i) = ite(fingered(i), CTL / FS / max(0.008, glide(i)), gi(i));
  toE(i) = ite(fingered(i), m, to(i));
  heldE(i) = ite(fingered(i), 1, ite(noteEv, 0, held(i)));
  newString(i) = noteEv & (siN == i) & (want(i) == 0);           // if (!was) { s.acc = s.cat = 1; s.age = 0; s.pluck = 0; }
  bowStart(i) = newString(i) | (noteFlip & (wantE(i) > 0));      // and flip(): if (s.want) ...
  accE(i) = ite(bowStart(i), 1, acc(i));
  catE(i) = ite(bowStart(i), 1, cat(i));
  sageE(i) = ite(bowStart(i), 0, sage(i));
  pluckE(i) = ite(newString(i), 0, ite(pluckEv & (siP == i), 1, pluck(i)));
  plkEv(i) = pluckEv & (siP == i);
  iext = 1.25 * velUI / int(0.007 * FSI);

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
  seedC = ite(tick, s6, seed);
  dynC = ite(abs(dynTE - dyn) <= abs(dynIE), dynTE, dyn + dynIE);
  // tremolo strokes, and a bow change at either end of the bow
  tremOn = (gateE > 0) & (tremE > 0);
  tremFire = tremOn & (tremT - H <= 0);
  tremTC = ite(tremOn, ite(tremFire, (1 + 0.09 * d1C) / tremE, tremT - H), tremT);
  autoFire = (gateE > 0) & (tremE == 0) & (((bowPos > 0.97) & (dirE > 0)) | ((bowPos < 0.03) & (dirE < 0)));
  ctlFlip = tremFire | autoFire;
  ctlAttack = ite(tremFire, 0.012, 0.03);
  dirC = ite(ctlFlip, flip(dirE, ctlAttack) : (_, !, !), dirE);
  softC = ite(ctlFlip, flip(dirE, ctlAttack) : (!, _, !), softE);
  atkC = ite(ctlFlip, flip(dirE, ctlAttack) : (!, !, _), atkE);
  flipped(i) = ctlFlip & (wantE(i) > 0);
  accF(i) = ite(flipped(i), 1, accE(i));
  catF(i) = ite(flipped(i), 1, catE(i));
  sageF(i) = ite(flipped(i), 0, sageE(i));
  // Vibrato: late onset, uneven rate and depth, centre slightly below the note
  ageC = ageE + H;
  veC = veE + H / 0.34 * (ite((gateE > 0) & (ageC > 0.1), 1, 0) - veE);
  vpC = ite(vp1 > TAU, vp1 - TAU, vp1) with { vp1 = vp + TAU * pC(3) * (1 + 0.035 * d3C) * H; };
  wave = (sin(vpC) - 0.2 + 0.08 * sin(2 * vpC)) * veC * (1 + 0.1 * d4C);
  cents = wave * pC(4) + 1.6 * d3C;
  // Bow arm. The speed passes through zero at each bow change while the hair keeps contact.
  on = gateE > 0;
  vmax = 0.85 * pow(max(0, pC(1)), 1.4) * dynC * (1 + 0.09 * d1C + 0.04 * d5C);
  press = pC(0) + 0.16 * (dynC - 1);
  place = pC(2);
  kv = min(1, H / (ite(on, atkC, relE) * 0.5));
  v1C = v1 + kv * (ite(on, dirC * vmax, 0) - v1);
  v2C = v2 + kv * (v1C - v2);
  feC = fe + min(1, H / ite(on, atkC * 0.3, relE)) * (on - fe);
  ampC = amp + min(1, H / 0.02) * (vmax - amp);
  // Corner rounding (Cremer)
  crT = pow(10, clamp(-10, 8, 22 * (press - 0.5) - 7 * log(max(0.02, place) / 0.11)) / 20);
  crGC = crG + min(1, H / 0.015) * (crT - crG);
  bowPosC = clamp(0.01, 0.99, bowPos + v2C * H / 1.7);
  dm = pC(7);
  pr = clamp(0, 1, press);
  // Violin.evened: the evenness table of the nearest rate
  rateRow = sum(j, 6, FS > (ba.take(j + 1, tb.evenRates) + ba.take(j + 2, tb.evenRates)) / 2);
  even(j) = rdtable(tb.evenTable, int(rateRow * 47 + j));
  evened(ptc, amount) = 1 + amount * (even(i) + (even(i + 1) - even(i)) * (x - i) - 1)
  with { x = clamp(0, 45.99, ptc - 55); i = int(x); };

  // The strings in control()
  glN(i) = min(1, glE(i) + giE(i));
  pitchN(i) = fromE(i) + (toE(i) - fromE(i)) * glN(i) * glN(i) * (3 - 2 * glN(i));
  isOpen(i) = toE(i) == OPEN(i);
  vib(i) = ite(isOpen(i) & (pC(4) < 1), 0, ite(heldE(i) > 0, cents, 0));
  sf0(i) = hz(pitchN(i) + (vib(i) + ite(heldE(i) > 0, 1.2 * d3C, 0) + 9 * accF(i)) / 100);
  wtC(i) = wt(i) + min(1, H / 0.007) * (ite((wantE(i) > 0) & (on | (feC > 0.02)), 1, 0) - wt(i));
  sageC(i) = sageF(i) + H;
  accC(i) = accF(i) * (1 - min(1, H / 0.035));
  catC(i) = ite(sageC(i) > 0.06, catF(i) * (1 - H / 0.05), catF(i));
  calm(i) = 1 - 0.8 * accC(i);
  betaT(i) = ite(pluckE(i) > 0, 0.23, ite(b0 > 0.07, b0 + (0.07 - b0) * catC(i), b0))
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
  plucking = (extN0 > 0) | (extN1 > 0) | (extN2 > 0) | (extN3 > 0) | pluckEv;
  idleC = not(on) & (level < 2e-6) & not(plucking);
  idleN = ite(tick, idleC, idle);

  // the next state of a string: from to gl gi held pitch want wt cat acc age beta pluck energy f extN
  stringNext(i) =
    ite(tick, ite(rest(i), OPEN(i), fromE(i)), fromE(i)),
    ite(tick, ite(rest(i), OPEN(i), toE(i)), toE(i)),
    ite(tick, ite(rest(i), 1, glN(i)), glE(i)),
    giE(i), heldE(i),
    ite(tick, pitchN(i), pitch(i)),
    wantE(i),
    ite(tick, wtC(i), wt(i)),
    ite(tick, catC(i), catE(i)),
    ite(tick, accC(i), accE(i)),
    ite(tick, sageC(i), sageE(i)),
    ite(tick, betaC(i), beta(i)),
    ite(tick, ite(rest(i), 0, pluckE(i)), pluckE(i)),
    ite(tick, energyC(i), energy(i)),
    ite(idleN, sf(i), strOut : ba.selector(2 + i, 10)),
    ite(idleN, sext(i), strOut : ba.selector(6 + i, 10));

  //---------------- Violin.render ----------------
  pN(i) = ite(tick, pC(i), p(i));
  dbFirst(i) = ba.sAndH(first, tune(i) : (_, !, !, !));
  dnFirst(i) = ba.sAndH(first, tune(i) : (!, _, !, !));
  clock = ite(idleN, 0, OS);
  strOut = (clock, tick, 0.0022 * bodyV, seedC, v2C, 0.5 * pC(6),
            par(i, 4, (tune(i) : (_, _, !, !)), dbFirst(i), dnFirst(i), (tune(i) : (!, !, _, _)), NC(i), gainC(i), plkEv(i), iext))
           : ondemand(strings);
  xs0 = strOut : ba.selector(0, 10);
  seedS = ite(idleN, seedC, strOut : ba.selector(1, 10));
  run = not(idleN);
  // corner rounding: this.cr += this.crK * (x - this.cr); x = this.cr + (x - this.cr) * this.crG
  crK = 1 - exp(-TAU * 2000 / FS);
  crGN = ite(tick, crGC, crG);
  crN = cr + crK * (xs0 - cr);
  xr = crN + (xs0 - crN) * crGN;
  // the knock of a finger on the fingerboard and the noise of a sliding finger
  knocking = run & (knockE + slideE > 1e-5);
  sK = xs(seedS);
  q = rnd(sK);
  thudN = thud + 0.12 * (q - thud);
  kd = exp(-1 / (0.0022 * FS)); sd = exp(-1 / (0.05 * FS));
  xk = ite(knocking, xr + (thudN * 2.5 * knockE + (q - thudN) * slideE) * pN(6) * 4, xr);
  seedO = ite(knocking, sK, seedS);
  thudO = ite(knocking, thudN, thud);
  knockO = ite(knocking, knockE * kd, knockE);
  slideO = ite(knocking, slideE * sd, slideE);
  crO = ite(run, crN, cr);
  // body, then the player turns the violin a little in front of the microphones
  color = 1 + 0.35 * pN(5);
  bodyOut = (run, xk * color, pN(5)) : ondemand(body);
  bl = bodyOut : (_, !, !); br = bodyOut : (!, _, !);
  bodyVO = bodyOut : (!, !, _);
  swcN = ite(tick, swcC, swc); swsN = ite(tick, swsC, sws);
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

process = violin;
