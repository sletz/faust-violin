declare name "Cremona Stage";
declare description "The places of the players of a quartet in the stereo image, from left to right";
declare version "0.2";
// Not in the original, which has one player. Used by the page (web/cremona-processor.js), its Export WAV and the plugin.
//
// Five stereo inputs, the players in the order of the hosts: violin, viola, cello, bass, second violin. seat<p> is the place of player p:
// 0, none, and the player goes through unchanged, bit for bit (a solo piece, the keyboard), or 1 to 4, from left to right:
//
//                    2       3              13.5 degrees to each side
//                1               4          39 degrees
//                       L R                 two microphones 17 cm apart, which hear the players of one side sooner
//
// sp.constantPowerPan gives the difference of level (7.7 and 2.4 dB), de.fdelay3 the difference of time (0.31 and 0.12 ms). The pan takes both
// channels of an instrument: each keeps something of its own image around its place.
//
// space is how much of the room is heard around the four, 0 none: the first reflections of each place, on the side walls and behind the players, and
// a reverberation common to all, while the players step back a little. A player without a place has no room.
import("stdfaust.lib");

PLAYERS = 5;
LEVEL = 0.7;             // a player at any place has the power it has with this gain on both channels: the sum of the four stays under full scale
SPACE = 0.17; C = 343;   // between the microphones, m; speed of sound, m/s
angle(place) = ba.selectn(4, place, -39, -13.5, 13.5, 39);

// The player on the two channels, then what it sends to the room from each of the four places
player(p, l, r) = (l, r, (l, r : placed) : mix), par(k, 4, (l + r) / 2 * (seat == k + 1 : ba.ramp(int(0.05 * ma.SR))))
with {
  seat = nentry("seat%p", 0, 0, 4, 1) : int;
  on = seat > 0 : ba.ramp(int(0.05 * ma.SR));             // exactly 0 or 1 but for 50 ms
  a = angle(max(0, ba.sAndH(seat > 0, seat) - 1)) : si.smooth(ba.tau2pole(0.015));   // who leaves keeps the last place while it fades
  placed = sp.constantPowerPan(0.5 + a / 156) : late(1), late(-1) : par(i, 2, *(2 * LEVEL * nearer));   // the pan gives cos / sqrt(2) and sin / sqrt(2)
  late(side) = de.fdelay3(256, 2 + max(0, side * SPACE * sin(a * ma.PI / 180) / C * ma.SR));   // the far microphone; 2 samples for the interpolation
  mix(dl, dr, pl, pr) = dl + on * (pl - dl), dr + on * (pr - dr);
};

// The room, seen from the listener in m: x to the right, y towards the players. The images of a place in the walls give the reflections.
WIDTH = 13; REAR = 7; BACK = 11;             // between the side walls; from the listener to the wall behind the players, and to the one behind him
WALL = 0.8;                                  // what a wall sends back, and above 5 kHz less
far(k) = ba.take(k + 1, (3.2, 4.1, 4.1, 3.2));   // the two in the middle sit further back
X(k) = far(k) * sin(angle(k) * ma.PI / 180); Y(k) = far(k) * cos(angle(k) * ma.PI / 180);

reflections(k) = fi.lowpass(1, 5000) <: image(1, 0 - WIDTH - X(k), Y(k)), image(1, WIDTH - X(k), Y(k)), image(1, X(k), 2 * REAR - Y(k)),
  image(2, 0 - WIDTH - X(k), 2 * REAR - Y(k)), image(2, WIDTH - X(k), 2 * REAR - Y(k)), image(2, 0 - WIDTH - X(k), 0 - 2 * BACK - Y(k)), image(2, WIDTH - X(k), 0 - 2 * BACK - Y(k)) :> _, _
with {
  image(n, x, y) = *(pow(WALL, n) * far(k) / d) <: ear(-1), ear(1)   // n walls on the way
  with {
    d = sqrt(x * x + y * y); side = x / d;
    ear(e) = de.delay(32768, int(((d - far(k)) / C + max(0, 0 - e * side) * SPACE / C) * ma.SR + 0.5)) * sqrt(0.5 * (1 + 0.95 * e * side));
  };
};

// Each place enters the reverberation with more on its side; a small hall: 1.5 s, more in the bass
common = (par(k, 4, _ <: *(cos(turn(k))), *(sin(turn(k)))) :> _, _) : re.zita_rev1_stereo(35, 250, 4500, 1.8, 1.5, 192000) : par(i, 2, *(HALL))
with { turn(k) = (0.5 + angle(k) / 156) * ma.PI / 2; };
HALL = 2.8; EARLY = 1.15;   // at 100 %, as much room as direct sound

room = si.bus(4) <: (par(k, 4, reflections(k)) :> *(EARLY), *(EARLY)), common :> *(amount), *(amount);
space = hslider("space[unit:%]", 50, 0, 100, 1) * 0.01;
nearer = 1 - 0.3 * si.smoo(space);   // the players step back in a larger room, by 3 dB at 100 %
amount = LEVEL * si.smoo(space) * (someone : ba.ramp(int(0.05 * ma.SR)));   // exactly 0 without a quartet
someone = par(p, PLAYERS, nentry("seat%p", 0, 0, 4, 1) > 0) :> _ > 0;

process = par(p, PLAYERS, player(p)) :> _, _, (si.bus(4) : room) :> _, _;
