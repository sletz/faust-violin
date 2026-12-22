// The engine of the plugin without JUCE, driven by tests/web_check.mjs --engine juce:
//   engine-render IN OUT        two named pipes; each command is a run of doubles, see below
//   engine-render --time        the speed of each instrument on a held note at 48 kHz
#include <chrono>
#include <cstdio>
#include <cstring>

#define FAUSTFLOAT double
#include "CremonaEngine.h"

using namespace cremona;

int main (int argc, char** argv)
{
    if (argc == 2 && ! std::strcmp (argv[1], "--time"))
    {
        for (int instrument = 0; instrument < NUM_INSTRUMENTS; ++instrument)
        {
            auto e = std::make_unique<Engine> (48000.0, Instrument (instrument));
            const double p[] = { 50, 55, 11, 5.6, 20, 85, 25, 30, 0, 75, 100 };
            e->setParams (p); e->fire (DYN, 1, .02); e->fire (NOTE, INSTRUMENT[instrument].key, 0, .04);
            float l[128], r[128], peak = 0; const int blocks = 48000 * 10 / 128;
            const auto t = std::chrono::steady_clock::now();
            for (int b = 0; b < blocks; ++b) { e->render (l, r, 128, b % 6 == 0); if (b % 6 == 0) e->telemetry (1 / 60.0); peak = std::max (peak, std::abs (l[7])); }
            const double s = std::chrono::duration<double> (std::chrono::steady_clock::now() - t).count();
            std::printf ("%s: %.1f x real time (10 s of a held note at 48 kHz in %.0f ms, peak %.3f)\n", INSTRUMENT[instrument].name, 10 / s, 1000 * s, double (peak));
        }
        return 0;
    }
    if (argc != 3) return 2;
    FILE* in = std::fopen (argv[1], "rb"); FILE* out = std::fopen (argv[2], "wb");
    if (! in || ! out) return 2;
    std::unique_ptr<Engine> e;
    auto get = [in] (double* d, size_t n) { return std::fread (d, sizeof (double), n, in) == n; };
    double c, a[16];
    while (get (&c, 1))
        switch (int (c))
        {
            case 0: get (a, 2); e = std::make_unique<Engine> (a[0], Instrument (int (a[1]))); break;  // sample rate, instrument
            case 1: get (a, NUM_KNOBS); e->setParams (a); break;                                    // the knobs
            case 2: get (a, 6); e->fire (int (a[0]), a[1], a[2], a[3], a[4], a[5]); break;          // an event
            case 3:                                                                                 // delay, sizes, events, track
            {
                get (a, 3); auto s = std::make_shared<Score>();
                s->events.resize (size_t (a[1])); s->track.resize (size_t (a[2]));
                get (s->events.data(), s->events.size()); get (s->track.data(), s->track.size());
                s->finish(); e->load (s, a[0]); break;
            }
            case 4: e->stop(); break;
            case 5:                                                                                 // frames, telemetry wanted
            {
                get (a, 2); float l[Engine::BLOCK], r[Engine::BLOCK]; const int n = int (a[0]);
                e->render (l, r, n, a[1] != 0);
                std::fwrite (l, 4, size_t (n), out); std::fwrite (r, 4, size_t (n), out); std::fflush (out); break;
            }
            case 6: get (a, 1); std::fwrite (e->telemetry (a[0]).data(), sizeof (TelValue), TEL_SIZE, out); std::fflush (out); break;
            case 7: { const float o = float (e->overflow); std::fwrite (&o, 4, 1, out); std::fflush (out); break; }
            default: return 3;
        }
    return 0;
}
