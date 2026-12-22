// The web build of the port (web/, make web): dsp/bowed.dsp with web = 1,
// that is, with the host port through which the page drives the model as it
// drives the original's Violin (fire, load, the track of the recorded player,
// telemetry), and with the values the page displays as extra outputs:
//   0, 1        left, right
//   2..36       at the end of a block, what Violin.telemetry reads: lead, v2,
//               lastN, lastBeta, bowPos, gate, hand, level, strokes, fe,
//               wt[4], pitch[4], energy[4], idle, the twelve mode bands
//   37          the strings ran in this sample (not idle)
//   38..41      f0 of each string
//   42..53      db[4], dn[4], slipped[4]
//   54..117     the last 8 values written in the bridge-side line of each
//               string (8 per string, the latest first), then in the nut-side line
//   118..121    at the end of a block, what the player makes of the knobs: the
//               pressure (0 to 1), the speed the bow aims at (m/s), the extent
//               of the vibrato and the vibrato (cents), on the leading string
process = component("bowed.dsp")[web = 1; ins = library("violin.lib");];
