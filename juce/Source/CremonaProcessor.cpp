// The plugin: the engine (CremonaEngine.h, the C++ of the Faust program), the
// parameters, and the notes of the host, played as the page plays the notes of
// its MIDI input (noteOn, noteOff, onMidi of web/index.html).
#include "CremonaProcessor.h"
#include "CremonaEditor.h"
#include "CremonaEngine.h"

using namespace cremona;

namespace
{
struct Knob { const char *id, *name, *unit; float lo, hi, init; };
// CONTROLS of the page, in its order
constexpr Knob KNOB[10] = {
    { "bow_pressure", "Bow pressure", "%", 0, 100, 50 },      { "bow_velocity", "Bow velocity", "%", 0, 100, 55 },
    { "bow_position", "Bow position", "%", 2, 25, 11 },       { "vibrato_rate", "Vibrato rate", "Hz", 0, 10, 5.6f },
    { "vibrato_depth", "Vibrato depth", "ct", 0, 100, 20 },   { "resonance", "Resonance", "%", 0, 100, 85 },
    { "bow_noise", "Bow noise", "%", 0, 100, 25 },            { "damping", "Damping", "%", 0, 100, 30 },
    { "reverb", "Reverb", "%", 0, 30, 12 },                   { "volume", "Volume", "%", 0, 100, 75 } };
enum { FIRE, LOAD_SCORE, LOAD_VOICE, STOP };
constexpr int NUM_PLAYERS = Stage::PLAYERS;   // the instruments, then the second violin
Instrument instrumentOf (int player) { return Instrument (player < NUM_INSTRUMENTS ? player : 0); }
void set (juce::RangedAudioParameter& p, float v)
{
    const auto n = p.convertTo0to1 (v);
    if (n == p.getValue()) return;
    p.beginChangeGesture(); p.setValueNotifyingHost (n); p.endChangeGesture();
}
} // namespace

CremonaProcessor::CremonaProcessor()
    : AudioProcessor (BusesProperties().withOutput ("Output", juce::AudioChannelSet::stereo(), true)),
      telData (size_t (128 * FRAME)), soundData (16384)
{
    for (size_t i = 0; i < 10; ++i)
    {
        const auto& k = KNOB[i];
        addParameter (knobs[i] = new juce::AudioParameterFloat ({ k.id, 1 }, k.name, { k.lo, k.hi }, k.init,
                                                                juce::AudioParameterFloatAttributes().withLabel (k.unit)));
    }
    addParameter (articulation = new juce::AudioParameterChoice ({ "articulation", 1 }, "Articulation", { "Bowed", "Tremolo", "Pizzicato" }, 0));
    addParameter (human = new juce::AudioParameterBool ({ "human", 1 }, "Human player", true));
    juce::StringArray names; for (auto& i : INSTRUMENT) names.add (i.name);
    addParameter (instrument = new juce::AudioParameterChoice ({ "instrument", 1 }, "Instrument", names, 0));
    addParameter (space = new juce::AudioParameterFloat ({ "space", 1 }, "Quartet space", { 0.0f, 100.0f }, 60.0f, juce::AudioParameterFloatAttributes().withLabel ("%")));
    // new in 0.6.0, hence the 2: the AU sorts its parameters by this number, and those of 0.5.0 keep their places
    for (int i = 0; i < NUM_PLAYERS; ++i)
    {
        const juce::String who = i < NUM_INSTRUMENTS ? juce::String (INSTRUMENT[i].name).toLowerCase() : juce::String ("second violin");
        volumes.push_back (new juce::AudioParameterFloat ({ "volume_" + who.replaceCharacter (' ', '_'), 2 }, "Quartet " + who + " volume", { 0.0f, 150.0f }, 100.0f, juce::AudioParameterFloatAttributes().withLabel ("%")));
        addParameter (volumes.back());
    }
    commands.reserve (1024); running.reserve (1024);
    startTimerHz (30);
}
CremonaProcessor::~CremonaProcessor() { stopTimer(); }

//============================ What the page asks ==============================
void CremonaProcessor::post (Command c)
{
    c.instrument = instrument->getIndex();
    const juce::SpinLock::ScopedLockType lock (commandLock);
    if (commands.size() < commands.capacity()) commands.push_back (std::move (c));   // full: no audio is running
}
void CremonaProcessor::fire (std::vector<std::array<double, 6>> events) { for (auto& e : events) post ({ FIRE, e, {} }); }
void CremonaProcessor::load (std::shared_ptr<Score> s) { scores.push_back (s); post ({ LOAD_SCORE, {}, std::move (s) }); }
void CremonaProcessor::loadTogether (std::vector<Part> parts)
{
    std::array<Command, size_t (NUM_PLAYERS)> voice;   // no score: that player stops
    for (int i = 0; i < NUM_PLAYERS; ++i) { voice[size_t (i)].type = LOAD_VOICE; voice[size_t (i)].instrument = i; }
    for (auto& [player, s, seat, volume] : parts)
    {
        if (player < 0 || player >= NUM_PLAYERS) return;
        scores.push_back (s); voice[size_t (player)].score = s; voice[size_t (player)].a[0] = juce::jlimit (0, 4, seat);
    }
    const juce::SpinLock::ScopedLockType lock (commandLock);   // one lock: the audio thread takes them all in the same block
    if (commands.size() + voice.size() > commands.capacity()) return;
    for (auto& c : voice) commands.push_back (std::move (c));
}
void CremonaProcessor::stop() { post ({ STOP, {}, {} }); }
void CremonaProcessor::setKnob (int i, double v)
{
    if (i < 10) set (*knobs[size_t (i)], float (v));
    else set (*human, v > 0 ? 1.0f : 0.0f);
}
void CremonaProcessor::setArticulation (int i) { set (*articulation, float (i)); }
void CremonaProcessor::setInstrument (int i) { set (*instrument, float (i)); }
void CremonaProcessor::setSpace (double v) { set (*space, float (v)); }
void CremonaProcessor::setVolume (int player, double v) { if (player >= 0 && player < NUM_PLAYERS) set (*volumes[size_t (player)], float (v)); }

std::shared_ptr<Score> CremonaProcessor::makeScore (const juce::var& m)
{
    auto s = std::make_shared<Score>();
    auto copy = [] (const juce::var& from, std::vector<double>& to, size_t stride)
    {
        if (auto* a = from.getArray()) { to.reserve (size_t (a->size())); for (auto& x : *a) to.push_back (double (x)); }
        to.resize (to.size() / stride * stride);
    };
    copy (m["events"], s->events, STRIDE); copy (m["track"], s->track, TRACK);
    s->finish();
    return s;
}

bool CremonaProcessor::renderWav (const std::vector<Part>& parts, const std::array<double, NUM_KNOBS>& p, double room, double sr, double seconds, const juce::File& file)
{
    std::vector<std::pair<size_t, std::unique_ptr<Engine>>> players; Stage scene (sr); scene.space (juce::jlimit (0.0, 100.0, room));
    for (auto& [player, score, seat, volume] : parts)
    {
        if (player < 0 || player >= NUM_PLAYERS) return false;
        scene.seat (player, juce::jlimit (0, 4, seat)); if (seat > 0) scene.volume (player, juce::jlimit (0.0, 150.0, volume));
        players.push_back ({ size_t (player), std::make_unique<Engine> (sr, instrumentOf (player)) });
        players.back().second->setParams (p.data()); players.back().second->load (score, 0);
    }
    const int n = int (std::ceil (seconds * sr)); const double fade = sr * .02;
    juce::MemoryOutputStream out (size_t (44 + n * 6));
    auto text = [&out] (const char* s) { out.write (s, 4); };
    text ("RIFF"); out.writeInt (36 + n * 6); text ("WAVE"); text ("fmt "); out.writeInt (16); out.writeShort (1); out.writeShort (2);
    out.writeInt (int (sr)); out.writeInt (int (sr) * 6); out.writeShort (6); out.writeShort (24); text ("data"); out.writeInt (n * 6);
    float c[2][Engine::BLOCK]; auto in = std::make_unique<Stage::Inputs> (Stage::Inputs {});
    for (int i = 0; i < n; i += Engine::BLOCK)
    {
        for (auto& [player, e] : players) e->render ((*in)[player][0].data(), (*in)[player][1].data(), Engine::BLOCK);
        scene.render (*in, c[0], c[1], Engine::BLOCK);
        for (int j = 0; j < Engine::BLOCK && i + j < n; ++j) for (auto& ch : c)
        {
            const int x = int (std::floor (double (ch[j]) * std::min (1.0, (n - i - j) / fade) * 8388607 + .5));   // Math.round
            out.writeByte (char (x)); out.writeByte (char (x >> 8)); out.writeByte (char (x >> 16));
        }
    }
    return file.replaceWithData (out.getData(), out.getDataSize());
}

std::vector<std::byte> CremonaProcessor::live()
{
    std::vector<float> f (HEADER);
    f[2] = float (getSampleRate());
    for (size_t i = 0; i < 10; ++i) f[3 + i] = knobs[i]->get();
    f[13] = human->get() ? 100.0f : 0.0f; f[14] = float (articulation->getIndex());
    const int keys = numHeldShown; f[15] = float (keys);
    for (int i = 0; i < keys; ++i) f[size_t (16 + i)] = float (heldShown[size_t (i)].load());
    f[32] = float (instrument->getIndex()); f[33] = space->get();
    for (size_t i = 0; i < volumes.size(); ++i) f[34 + i] = volumes[i]->get();
    auto take = [&f] (juce::AbstractFifo& fifo, const std::vector<float>& data, int width)
    {
        const auto r = fifo.read (fifo.getNumReady());
        for (auto [at, n] : { std::pair (r.startIndex1, r.blockSize1), std::pair (r.startIndex2, r.blockSize2) })
            f.insert (f.end(), data.begin() + at * width, data.begin() + (at + n) * width);
        return float (r.blockSize1 + r.blockSize2);
    };
    f[0] = take (telFifo, telData, FRAME); f[1] = take (soundFifo, soundData, 1);
    std::vector<std::byte> bytes (f.size() * 4);
    std::memcpy (bytes.data(), f.data(), bytes.size());
    return bytes;
}

void CremonaProcessor::timerCallback()
{
    const float d = depthFromMidi.exchange (-1);
    if (d >= 0) set (*knobs[4], d);
    scores.erase (std::remove_if (scores.begin(), scores.end(), [] (auto& s) { return s.use_count() == 1; }), scores.end());
}

//============================ The audio thread ================================
void CremonaProcessor::prepareToPlay (double sampleRate, int)
{
    engines.clear();
    for (int i = 0; i < NUM_PLAYERS; ++i) engines.push_back (std::make_unique<Engine> (sampleRate, instrumentOf (i)));
    stage = std::make_unique<Stage> (sampleRate);
    playing = instrument->getIndex(); engine = engines[size_t (playing)].get();
    period = juce::roundToInt (sampleRate / 60); wait = 0; numHeld = 0; numHeldShown = 0; together = false;
    taken.fill (-1);
}
void CremonaProcessor::reset() { if (engine != nullptr) { allOff(); for (auto& e : engines) e->stop(); together = false; } }

bool CremonaProcessor::isBusesLayoutSupported (const BusesLayout& l) const
{
    return l.getMainOutputChannelSet() == juce::AudioChannelSet::stereo() || l.getMainOutputChannelSet() == juce::AudioChannelSet::mono();
}

// The piece of the instrument that is played, or of the quartet
void CremonaProcessor::stopPiece()
{
    if (together) { for (auto& e : engines) e->stop(); } else engine->stop();
    together = false;
}

// Another tab: the keys are released, a piece stops, and the instrument that is left rings out.
// A quartet goes on if the new instrument plays in it.
void CremonaProcessor::takeInstrument()
{
    const int i = instrument->getIndex();
    if (i == playing) return;
    allOff(); if (handMode) engine->fire (HAND, 0, .11, .5, 0);
    if (! together || engines[size_t (i)]->time() < 0) stopPiece();
    playing = i; engine = engines[size_t (i)].get();
}

void CremonaProcessor::takeCommands()
{
    {
        const juce::SpinLock::ScopedTryLockType lock (commandLock);
        if (! lock.isLocked() || commands.empty()) return;
        std::swap (commands, running);
    }
    for (auto& c : running)
    {
        if (c.type == LOAD_VOICE)
        {
            auto& e = *engines[size_t (c.instrument)]; numHeld = 0; together = true;
            if (c.score != nullptr) { stage->seat (c.instrument, int (c.a[0])); e.load (c.score, .06); } else e.stop();   // who stops rings out at its place
            continue;
        }
        if (c.instrument != playing) continue;   // sent before the tab changed: that instrument has been stopped
        switch (c.type)
        {
            case FIRE: if (! together) stage->clear(); engine->fire (int (c.a[0]), c.a[1], c.a[2], c.a[3], c.a[4], c.a[5]); break;
            case LOAD_SCORE: numHeld = 0; if (together) stopPiece(); stage->clear(); engine->load (c.score, .06); break;   // scores still holds the one it replaces
            default: stopPiece(); break;
        }
    }
    running.clear();
}

void CremonaProcessor::takeParameters()
{
    auto changed = [this] (size_t i, float v) { if (taken[i] == v) return false; taken[i] = v; return true; };
    // one room at a time, as in the page (inRoom): Reverb for who plays alone, Quartet space for the four, whose halls are turned down and not
    // off, or they would keep the end of an old piece for the next one
    auto knob = [this] (size_t i) { const float v = knobs[i]->get(); return i == 8 && ! stage->empty() ? std::min (v, .02f) : v; };
    for (size_t i = 0; i < 10; ++i) if (changed (i, knob (i))) for (auto& e : engines) e->setParam (int (i), double (taken[i]));
    if (changed (10, human->get() ? 100.0f : 0.0f)) for (auto& e : engines) e->setParam (10, double (taken[10]));
    stage->space (space->get());
    const bool first = taken[11] < 0;
    if (changed (11, float (articulation->getIndex())))
    { artic = int (taken[11]); if (! first || artic == 1) engine->fire (TREM, artic == 1 ? 11 : 0); }
}

// noteOn, noteOff and onMidi of the page
void CremonaProcessor::noteOn (int m, double velocity)
{
    const auto end = held.begin() + numHeld;
    const int low = INSTRUMENT[playing].low;
    if (m < low || m >= low + KEYS || std::find (held.begin(), end, m) != end || numHeld == int (held.size())) return;
    if (engine->time() >= 0) stopPiece();
    if (! together) stage->clear();
    const int prev = numHeld ? held[size_t (numHeld - 1)] : -1;
    held[size_t (numHeld++)] = m;
    const double glide = .025 + .004 * std::abs (m - (prev < 0 ? m : prev));
    if (handMode) return engine->fire (FINGER, m, 0, glide);
    if (artic == 2) return engine->fire (PLUCK, m, velocity);
    engine->fire (DYN, velocity, .02); engine->fire (TREM, artic == 1 ? 11 : 0);
    if (prev >= 0) engine->fire (NOTE, m, 1, glide); else engine->fire (NOTE, m, 0, .04);
}
void CremonaProcessor::noteOff (int m)
{
    const auto end = held.begin() + numHeld, at = std::find (held.begin(), end, m);
    if (at == end) return;
    const bool top = at == end - 1;
    std::copy (at + 1, end, at); --numHeld;
    const int back = numHeld ? held[size_t (numHeld - 1)] : 0;
    if (handMode) return engine->fire (FINGER, back, 0, .03);
    if (artic == 2) return;
    if (! numHeld) engine->fire (LIFT, .07); else if (top) engine->fire (NOTE, back, 1, .035);
}
void CremonaProcessor::allOff() { while (numHeld) noteOff (held[0]); }

void CremonaProcessor::midi (const juce::MidiMessage& m)
{
    if (m.isNoteOn()) noteOn (m.getNoteNumber(), .35 + m.getVelocity() / 127.0 * 1.1);
    else if (m.isNoteOff()) noteOff (m.getNoteNumber());
    else if (m.isAllNotesOff() || m.isAllSoundOff()) allOff();
    else if (m.isController())
    {
        const int c = m.getControllerNumber(); const double v = m.getControllerValue() / 127.0;
        if (c == 1) { for (auto& e : engines) e->setParam (4, v * 60); depthFromMidi = float (v * 60); }
        else if (c == 2 || c == 11) engine->fire (DYN, .1 + v * 1.4, .03);
    }
}

void CremonaProcessor::processBlock (juce::AudioBuffer<float>& buffer, juce::MidiBuffer& midiMessages)
{
    juce::ScopedNoDenormals noDenormals;
    const int n = buffer.getNumSamples();
    if (engine == nullptr) { buffer.clear(); return; }
    takeInstrument(); takeCommands(); takeParameters();
    auto next = midiMessages.cbegin(); const auto end = midiMessages.cend();
    float L[Engine::BLOCK], R[Engine::BLOCK]; Stage::Inputs in;
    for (int i = 0; i < n;)
    {
        for (; next != end && (*next).samplePosition <= i; ++next) midi ((*next).getMessage());
        int m = std::min (n - i, Engine::BLOCK);
        if (next != end) m = std::min (m, (*next).samplePosition - i);
        // as the page's worklet: the telemetry at the end of the block that completes a period
        const bool post = wait - m <= 0, shown = editors > 0;
        auto watched = [&] (size_t p) { return engines[p].get() == engine || (together && shown && ! engines[p]->idle()); };   // the page shows the four of a quartet
        for (size_t p = 0; p < engines.size(); ++p)
        {
            auto& e = *engines[p]; auto& [l, r] = in[p];
            if (&e == engine || ! e.idle()) e.render (l.data(), r.data(), m, post && watched (p));
            else { std::fill_n (l.begin(), m, 0.0f); std::fill_n (r.begin(), m, 0.0f); }
        }
        // who plays alone is heard as it is; after a quartet the others keep their volume, for their strings still ring
        for (int p = 0; p < NUM_PLAYERS; ++p) stage->volume (p, p == playing && stage->empty() ? 100.0 : double (volumes[size_t (p)]->get()));
        stage->render (in, L, R, m);
        if ((wait -= m) <= 0)
        {
            wait += period;
            for (size_t p = 0; p < engines.size(); ++p) if (watched (p))
            {
                const auto& t = engines[p]->telemetry (1.0 / 60);
                if (shown && telFifo.getFreeSpace() > 0)
                    telFifo.write (1).forEach ([&] (int at) { std::copy (t.begin(), t.end(), telData.begin() + at * FRAME); telData[size_t (at * FRAME + TEL)] = float (p); });
            }
        }
        if (together && std::none_of (engines.begin(), engines.end(), [] (auto& e) { return e->time() >= 0; })) together = false;   // the end of the piece
        if (shown) { int k = 0; soundFifo.write (m).forEach ([&] (int at) { soundData[size_t (at)] = .5f * (L[k] + R[k]); ++k; }); }
        if (buffer.getNumChannels() > 1) { buffer.copyFrom (0, i, L, m); buffer.copyFrom (1, i, R, m); }
        else if (buffer.getNumChannels() == 1) { buffer.copyFrom (0, i, L, m, .5f); buffer.addFrom (0, i, R, m, .5f); }
        i += m;
    }
    for (; next != end; ++next) midi ((*next).getMessage());
    for (int k = 0; k < numHeld; ++k) heldShown[size_t (k)] = held[size_t (k)];
    numHeldShown = numHeld;
}

//============================ State ===========================================
void CremonaProcessor::getStateInformation (juce::MemoryBlock& data)
{
    juce::XmlElement xml ("cremona");
    for (auto* p : getParameters())
        if (auto* r = dynamic_cast<juce::RangedAudioParameter*> (p)) xml.setAttribute (r->paramID, double (r->convertFrom0to1 (r->getValue())));
    copyXmlToBinary (xml, data);
}
void CremonaProcessor::setStateInformation (const void* data, int size)
{
    if (auto xml = getXmlFromBinary (data, size); xml != nullptr && xml->hasTagName ("cremona"))
        for (auto* p : getParameters())
            if (auto* r = dynamic_cast<juce::RangedAudioParameter*> (p); r != nullptr && xml->hasAttribute (r->paramID))
                r->setValueNotifyingHost (r->convertTo0to1 (float (xml->getDoubleAttribute (r->paramID))));
}

juce::AudioProcessorEditor* CremonaProcessor::createEditor() { return new CremonaEditor (*this); }
juce::AudioProcessor* JUCE_CALLTYPE createPluginFilter() { return new CremonaProcessor(); }
