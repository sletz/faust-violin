// The engine of the plugin: the Faust port (dsp/violin_web.dsp, or
// dsp/cello_web.dsp for the cello, compiled to C++ in double precision by
// faust-rs, make juce-export) behind the interface
// of the original's Violin class: setParams, load, stop, fire, render,
// telemetry, time. It is web/cremona-engine.js in C++: a change of one goes
// into the other, and make juce-check compares this one with the original
// model on the cases of make web-check.
//
// No JUCE here, and no allocation after the constructor: render(), fire(),
// load(), stop() and telemetry() run on the audio thread.
//
// Compile it with -ffp-contract=off: fused into one operation, start + t * fs
// rounds differently, and a note whose time falls on a sample starts one sample
// early or late (the live Jupiter of make juce-check).
#pragma once

#include <array>
#include <cmath>
#include <cstdint>
#include <memory>
#include <string>
#include <unordered_map>
#include <vector>

#include "bass_dsp.h"
#include "cello_dsp.h"
#include "stage_dsp.h"
#include "viola_dsp.h"
#include "violin_dsp.h"

namespace cremona
{
// The telemetry is in single precision, as the original's. make juce-check has it in double: the shape of a string at rest is so small that
// one rounding of its sums in single precision is more than a millionth of it, and falls on either side
#ifndef CREMONA_TEL
 #define CREMONA_TEL float
#endif
using TelValue = CREMONA_TEL;

// Constants of the original model. SIZE, here only the lines rebuilt for the display, is the bass's: the violin needs a quarter of it
constexpr int SIZE = 8192, MASK = SIZE - 1, SHAPE = 48, TRACK = 6, STRIDE = 7, NUM_KNOBS = 11;
// The instruments (scripts/family.mjs, in its order, the one of the tabs): the lowest of their KEYS keys, the one of --time
enum Instrument { VIOLIN, VIOLA, CELLO, BASS, NUM_INSTRUMENTS };
struct Info { const char* name; int low, key; std::unique_ptr<::dsp> (*make)(); };
template <class T> std::unique_ptr<::dsp> make() { return std::make_unique<T>(); }
const Info INSTRUMENT[NUM_INSTRUMENTS] = { { "Violin", 55, 69, make<violin_dsp> }, { "Viola", 48, 62, make<viola_dsp> }, { "Cello", 36, 50, make<cello_dsp> },
    { "Bass", 28, 38, make<bass_dsp> } };
constexpr int KEYS = 46;
enum Event { NOTE, LIFT, DYN, VIB, END, PLUCK, TREM, HAND, FINGER, LOAD };
enum Tel { T_F0, T_TIME, T_LEAD, T_V, T_FORCE, T_BETA, T_BOW, T_GATE, T_LEVEL, T_COUNT, T_WEIGHT, T_PITCH = 14,
           T_ENERGY = 18, T_MODES = 22, T_PLAYER = 34, T_SHAPE = 40, TEL_SIZE = 40 + 4 * SHAPE };

// A piece: its events (time, type, a, b, c, d, e, by increasing time) and, for
// the recorded player, the frames of its gestures (TRACK values, 100 per second)
struct Score
{
    std::vector<double> events, track;
    double evenness = 1;   // the mean of the fourth value of the frames
    void finish()
    {
        double sum = 0; size_t n = 0;
        for (size_t k = 3; k < track.size(); k += TRACK, ++n) sum += track[k];
        evenness = n ? sum / double (n) : 1;
    }
};

// The controls of the generated class, by group and label
struct Zones : UI
{
    std::vector<std::string> boxes; std::unordered_map<std::string, double*> zones;
    double* get (const std::string& key) const { return zones.at (key); }
    void add (const char* label, double* z)
    {
        auto key = (boxes.empty() ? std::string() : boxes.back()) + "/" + label;
        for (auto& c : key) if (c == ' ') c = '_';
        zones[key] = z;
    }
    void openTabBox (const char* l) override { openVerticalBox (l); }
    void openHorizontalBox (const char* l) override { openVerticalBox (l); }
    void openVerticalBox (const char* l) override { std::string s (l); for (auto& c : s) if (c == ' ') c = '_'; boxes.push_back (s); }
    void closeBox() override { boxes.pop_back(); }
    void addButton (const char* l, double* z) override { add (l, z); }
    void addCheckButton (const char* l, double* z) override { add (l, z); }
    void addVerticalSlider (const char* l, double* z, double, double, double, double) override { add (l, z); }
    void addHorizontalSlider (const char* l, double* z, double, double, double, double) override { add (l, z); }
    void addNumEntry (const char* l, double* z, double, double, double, double) override { add (l, z); }
    void addHorizontalBargraph (const char*, double*, double, double) override {}
    void addVerticalBargraph (const char*, double*, double, double) override {}
    void addSoundfile (const char*, const char*, Soundfile**) override {}
    void declare (double*, const char*, const char*) override {}
};

// The places of the players of a quartet (dsp/stage.dsp): one stereo input per player, the instruments then the second violin.
// Without a place (0), a player goes through unchanged
class Stage
{
public:
    static constexpr int PLAYERS = NUM_INSTRUMENTS + 1, BLOCK = 128;
    using Inputs = std::array<std::array<std::array<float, size_t (BLOCK)>, 2>, size_t (PLAYERS)>;   // player, channel, sample

    explicit Stage (double sampleRate)
    {
        model.init (int (sampleRate));
        Zones z; model.buildUserInterface (&z);
        for (size_t p = 0; p < size_t (PLAYERS); ++p) { seats[p] = z.get ("Cremona_Stage/seat" + std::to_string (p)); volumes[p] = z.get ("Cremona_Stage/volume" + std::to_string (p)); }
        room = z.get ("Cremona_Stage/space");
    }
    void seat (int player, int place) { *seats[size_t (player)] = place; }   // 0 none, 1 to 4 from left to right
    void clear() { for (auto* s : seats) *s = 0; }
    bool empty() const { return std::all_of (seats.begin(), seats.end(), [] (auto* s) { return *s == 0; }); }
    void volume (int player, double percent) { *volumes[size_t (player)] = percent; }   // 100 leaves the player unchanged
    void space (double percent) { *room = percent; }   // how much of the room is heard around the players who have a place
    void render (const Inputs& players, float* L, float* R, int n)
    {
        double* ins[2 * PLAYERS]; double* outs[2] = { out[0].data(), out[1].data() };
        for (size_t c = 0; c < in.size(); ++c) { std::copy_n (players[c / 2][c % 2].begin(), n, in[c].begin()); ins[c] = in[c].data(); }
        model.compute (n, ins, outs);
        for (int k = 0; k < n; ++k) { L[k] = float (out[0][size_t (k)]); R[k] = float (out[1][size_t (k)]); }
    }

private:
    stage_dsp model;
    std::array<double*, size_t (PLAYERS)> seats {}, volumes {}; double* room = nullptr;
    std::array<std::array<double, size_t (BLOCK)>, size_t (2 * PLAYERS)> in {};
    std::array<std::array<double, size_t (BLOCK)>, 2> out {};
};

class Engine
{
public:
    static constexpr int BLOCK = 128;

    Engine (double sampleRate, Instrument instrument) : fs (sampleRate), os (std::max (1, int (std::floor (180000 / fs + 0.5))))
    {
        model = INSTRUMENT[instrument].make();
        model->init (int (fs));
        Zones z; model->buildUserInterface (&z);
        for (int i = 0; i < NUM_KNOBS; ++i) knobs[size_t (i)] = z.get (KNOBS[i]);
        for (int k = 0; k < K; ++k)
        {
            const auto ev = "Port/ev" + std::to_string (k) + "_";
            const char* names[] = { "n", "type", "a", "b", "c", "d", "e", "neg" };
            for (int j = 0; j < 8; ++j) slots[size_t (k)][size_t (j)] = z.get (ev + names[j]);
            for (int c = 0; c < TRACK; ++c)
                frames[size_t (k)][size_t (c)] = z.get ("Port/tr" + std::to_string (k) + "_" + std::to_string (c));
        }
        playing = z.get ("Port/playing"); telZone = z.get ("Port/tel");
        ring.fill (-1); queue.reserve (4096); batch.reserve (4096);
        for (size_t c = 0; c < out.size(); ++c) outs[c] = out[c].data();
    }

    // Violin.setParams: the DSP takes the knobs at its first sample as setParams(p, true) does, and human only then
    void setParam (int i, double v) { *knobs[size_t (i)] = v; }
    void setParams (const double* p) { for (int i = 0; i < NUM_KNOBS; ++i) setParam (i, p[i]); }

    double time() const { return next < events() ? std::max (0.0, (double (clock) - start) / fs) : -1; }

    void fire (int type, double a = 0, double b = 0, double c = 0, double d = -1, double e = 0)
    {
        if (queue.size() < queue.capacity()) queue.push_back ({ double (type), a, b, c, d, e, time() < 0 ? 1.0 : 0.0 });
    }

    // Violin.load: fire(END), dyn = dynT, then the score starts after delay seconds. Returns
    // the score that was playing: the audio thread must not free it.
    std::shared_ptr<const Score> load (std::shared_ptr<const Score> s, double delay)
    {
        const double n = double (s->track.size() / TRACK);
        if (queue.size() < queue.capacity()) queue.push_back ({ double (LOAD), delay, s->evenness, n, 0, 0, time() < 0 ? 1.0 : 0.0 });
        std::swap (score, s); next = 0; start = double (clock) + delay * fs; ring.fill (-1);
        return s;
    }
    void stop() { next = events(); fire (END, 0, 0, 0, 0, 0); }

    // Violin.render, plus a request for telemetry at the last sample when tel is true. n <= BLOCK
    void render (float* L, float* R, int n, bool tel = false)
    {
        for (int i = 0; i < n;)
        {
            // the events of this sample: those sent since the last block, then the score's. A sample
            // carries K events: the others wait in the queue
            batch.clear();
            const size_t taken = std::min (queue.size(), size_t (K));
            batch.insert (batch.end(), queue.begin(), queue.begin() + long (taken));
            queue.erase (queue.begin(), queue.begin() + long (taken));
            while (next < events() && double (clock) >= start + ev (next) * fs)
            {
                const size_t q = next; next += STRIDE;
                const Slot s { ev (q + 1), ev (q + 2), ev (q + 3), ev (q + 4), ev (q + 5), ev (q + 6), next < events() ? 0.0 : 1.0 };
                if (batch.size() < size_t (K) && queue.empty()) batch.push_back (s);
                else if (queue.size() < queue.capacity()) queue.push_back (s);
            }
            if (! queue.empty()) ++overflow;
            for (size_t k = 0; k < batch.size(); ++k)
            {
                for (size_t j = 0; j < 7; ++j) *slots[k][j + 1] = batch[k][j];
                *slots[k][0] = ++count[k];
            }
            *playing = next < events() ? 1 : 0;
            feedTrack();
            // run to the next event, or to the end of the block
            int m = n - i;
            if (! queue.empty()) m = 1;
            else if (next < events()) m = int (std::min (double (m), std::max (1.0, std::ceil (start + ev (next) * fs) - double (clock))));
            if (tel) { if (i + m == n && m > 1) --m; else if (i + m == n) *telZone = ++telCount; }
            model->compute (m, nullptr, outs.data());
            for (int k = 0; k < m; ++k) { L[i + k] = float (out[0][size_t (k)]); R[i + k] = float (out[1][size_t (k)]); }
            display (m);
            for (size_t c = 0; c < last.size(); ++c) last[c] = out[c][size_t (m - 1)];
            i += m; clock += m;
        }
    }

    // Violin.telemetry: the state at the end of the last block; the DSP added the
    // energy of the modes at its last sample if render() was asked for it
    const std::array<TelValue, TEL_SIZE>& telemetry (double dt)
    {
        auto& t = tel; const auto& v = last; const size_t lead = size_t (v[O_LEAD]);
        strobe = std::fmod (strobe + dt * .55, 1.0); wantShape = 15;
        const double gate = v[O_GATE], hand = v[O_HAND];
        t[T_F0] = gate != 0 || hand != 0 || time() >= 0 || v[O_LEVEL] > .004 ? TelValue (v[O_F0 + lead]) : 0;
        t[T_TIME] = TelValue (time()); t[T_LEAD] = TelValue (lead); t[T_V] = TelValue (v[O_V2]); t[T_FORCE] = TelValue (v[O_LASTN]);
        t[T_BETA] = TelValue (v[O_LASTBETA] != 0 ? v[O_LASTBETA] : .11); t[T_BOW] = TelValue (v[O_BOWPOS]);
        t[T_GATE] = gate != 0 || hand != 0 ? 1 : 0; t[T_LEVEL] = TelValue (v[O_LEVEL]); t[T_COUNT] = TelValue (v[O_STROKES]);
        for (size_t i = 0; i < 4; ++i)
        {
            t[T_WEIGHT + i] = TelValue (v[O_WT + i] * v[O_FE]); t[T_PITCH + i] = TelValue (v[O_PITCH + i]);
            t[T_ENERGY + i] = TelValue (std::sqrt (v[O_ENERGY + i]));
        }
        for (size_t i = 0; i < 12; ++i) t[T_MODES + i] = TelValue (v[O_BANDS + i]);
        // not in the original: pressure, speed, vibrato extent, vibrato, as the player plays them (the page's Gestures)
        for (size_t i = 0; i < 4; ++i) t[T_PLAYER + i] = TelValue (v[O_PLAYER + i]);
        return t;
    }

    // Nothing sounds, nothing plays and nothing waits: another block would be silent (the plugin then skips it)
    bool idle() const { return last[O_IDLE] != 0 && queue.empty() && next >= events(); }

    const double fs;
    int overflow = 0;    // samples whose events did not all fit in the slots

private:
    static constexpr int K = 8, HIST = 8;   // event slots and string steps per sample of dsp/bowedstrings.lib
    // Outputs of dsp/violin_web.dsp
    enum Out { O_LEAD = 2, O_V2, O_LASTN, O_LASTBETA, O_BOWPOS, O_GATE, O_HAND, O_LEVEL, O_STROKES, O_FE, O_WT = 12, O_PITCH = 16,
               O_ENERGY = 20, O_IDLE = 24, O_BANDS = 25, O_RUN = 37, O_F0 = 38, O_DB = 42, O_DN = 46, O_SLIPPED = 50, O_BRI = 54,
               O_NUT = 86, O_PLAYER = 118, NUM_OUTS = 122 };
    static constexpr const char* KNOBS[NUM_KNOBS] = { "Bow/Bow_pressure", "Bow/Bow_velocity", "Bow/Bow_position",
        "Left_hand/Vibrato_rate", "Left_hand/Vibrato_depth", "Instrument/Resonance", "Bow/Bow_noise", "Instrument/Damping",
        "Instrument/Reverb", "Instrument/Volume", "Port/human" };
    using Slot = std::array<double, 7>;

    size_t events() const { return score ? score->events.size() : 0; }
    double ev (size_t i) const { return score->events[i]; }

    // The frames of the track that the DSP may read in the next samples: around q = now * 100 (Violin.control)
    void feedTrack()
    {
        if (! score || score->track.empty() || next >= events()) return;
        const int n = int (score->track.size() / TRACK);
        const double now = std::max (0.0, (double (clock) - start) / fs);
        const int i0 = int (std::min (double (n - 4), std::max (1.0, now * 100)));
        for (int f = i0 - 2; f <= i0 + 5; ++f)
        {
            if (f < 0 || f >= n || ring[size_t (f & 7)] == f) continue;
            ring[size_t (f & 7)] = f;
            for (int c = 0; c < TRACK; ++c) *frames[size_t (f & 7)][size_t (c)] = score->track[size_t (f * TRACK + c)];
        }
    }

    // The lines of the strings and the stroboscope (Violin.render, after the audio)
    void display (int m)
    {
        const bool shapes = os <= HIST;
        for (size_t k = 0; k < size_t (m); ++k)
        {
            if (out[O_RUN][k] == 0) continue;
            for (size_t q = 0; q < 4; ++q)
            {
                if (shapes) for (int s = os - 1; s >= 0; --s)
                {
                    bri[q][size_t ((w + os - 1 - s) & MASK)] = out[O_BRI + HIST * q + size_t (s)][k];
                    nut[q][size_t ((w + os - 1 - s) & MASK)] = out[O_NUT + HIST * q + size_t (s)][k];
                }
                if (out[O_SLIPPED + q][k] != 0) slipped[q] = true;
            }
            w = (w + os) & MASK;
            for (size_t q = 0; q < 4; ++q)
            {
                const double a = phase[q]; phase[q] += out[O_F0 + q][k] / fs;
                if (slipped[q]) { slipped[q] = false; if (phase[q] > .6) phase[q] = 1; }
                if (phase[q] >= 1) phase[q] -= 1;
                const double p = phase[q], st = strobe;
                if ((wantShape >> q & 1) && ((a <= st && p > st) || (p < a && (st >= a || st < p))))
                { shape (q, out[O_DB + q][k], out[O_DN + q][k]); wantShape &= ~(1 << q); }
            }
        }
    }

    // BowedString.shape: transverse displacement (m) from the bridge to the finger or the nut
    void shape (size_t q, double db, double dn)
    {
        TelValue* o = tel.data() + T_SHAPE + q * SHAPE;
        if (os > HIST) { std::fill (o, o + SHAPE, TelValue (0)); return; }
        const int nb = std::max (2, int (db)), nn = std::max (2, int (dn)), hb = nb >> 1, hn = nn >> 1, n = hb + hn;
        double y = 0; int k = 0;
        for (int i = 0; i < n; ++i)
        {
            while (k < SHAPE && k * (n - 1) <= i * (SHAPE - 1)) o[k++] = TelValue (y);
            if (i < hb) { const int d = hb - i; y += bri[q][size_t ((w - d) & MASK)] + bri[q][size_t ((w - nb + d) & MASK)]; }
            else { const int d = i - hb + 1; y -= nut[q][size_t ((w - d) & MASK)] + nut[q][size_t ((w - nn + d) & MASK)]; }
        }
        while (k < SHAPE) o[k++] = TelValue (y);
        for (int j = 0; j < SHAPE; ++j) o[j] = TelValue ((double (o[j]) - y * j / (SHAPE - 1)) / (fs * os));
    }

    std::unique_ptr<::dsp> model;
    int os;
    std::array<double*, NUM_KNOBS> knobs {};
    std::array<std::array<double*, 8>, K> slots {};
    std::array<std::array<double*, TRACK>, 8> frames {};
    double *playing = nullptr, *telZone = nullptr;
    std::array<double, K> count {};
    double telCount = 0;
    std::vector<Slot> queue, batch;
    std::shared_ptr<const Score> score;
    size_t next = 0;
    int64_t clock = 0;
    double start = 0;
    std::array<int, 8> ring;   // the frame of the track held by each slot of the port
    std::array<std::array<double, BLOCK>, NUM_OUTS> out {};
    std::array<double*, NUM_OUTS> outs {};
    std::array<double, NUM_OUTS> last {};
    std::array<TelValue, TEL_SIZE> tel {};
    // display: the lines of the strings, rebuilt from what the DSP writes, and the stroboscope
    std::array<std::array<double, SIZE>, 4> bri {}, nut {};
    std::array<double, 4> phase {};
    std::array<bool, 4> slipped {};
    int w = 0, wantShape = 0;
    double strobe = 0;
};
} // namespace cremona
