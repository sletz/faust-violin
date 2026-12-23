// Faust Cremona as an AU / VST3 / standalone instrument: the host side.
#pragma once

#include <juce_audio_utils/juce_audio_utils.h>

#include <array>
#include <atomic>
#include <memory>
#include <vector>

namespace cremona { class Engine; class Stage; struct Score; }

class CremonaProcessor : public juce::AudioProcessor, private juce::Timer
{
public:
    static constexpr int NUM_KNOBS = 11, TEL = 40 + 4 * 48, HEADER = 40;   // the ten knobs and Human player; Violin.telemetry
    static constexpr int FRAME = TEL + 1;    // a frame of telemetry and its player
    CremonaProcessor();
    ~CremonaProcessor() override;

    //============================ What the page asks (message thread) =========
    void fire (std::vector<std::array<double, 6>> events);
    void load (std::shared_ptr<cremona::Score>);
    // a player, the index of its engine (an instrument, or the second violin after them), what it plays, its place in a quartet and its volume, %, for renderWav
    struct Part { int player = 0; std::shared_ptr<cremona::Score> score; int seat = 0; double volume = 100; };
    void loadTogether (std::vector<Part>);   // a quartet
    void stop();
    void setHand (bool on) { handMode = on; }
    void setKnob (int i, double v);          // the value of the page, as its own setParam
    void setArticulation (int i);
    void setInstrument (int i);              // the tab of the page
    void setSpace (double percent);          // the room around a quartet
    void setVolume (int player, double percent);   // of a player in the quartets
    static std::shared_ptr<cremona::Score> makeScore (const juce::var& message);
    // Violin.render of a piece, as the page's Export WAV: 24-bit stereo, a 20 ms fade at the end
    static bool renderWav (const std::vector<Part>&, const std::array<double, NUM_KNOBS>& knobs, double space, double sampleRate,
                           double seconds, const juce::File&);
    // live.bin: HEADER floats (telemetry frames, samples, sample rate, knobs, articulation, keys held by MIDI, instrument, space, the volumes),
    // then the frames of telemetry, each followed by its player (all those of a quartet, else the instrument), and the sound since the last call
    std::vector<std::byte> live();
    std::atomic<int> editors { 0 };

    //============================ AudioProcessor =============================
    void prepareToPlay (double, int) override;
    void releaseResources() override {}
    void reset() override;
    bool isBusesLayoutSupported (const BusesLayout&) const override;
    void processBlock (juce::AudioBuffer<float>&, juce::MidiBuffer&) override;
    juce::AudioProcessorEditor* createEditor() override;
    bool hasEditor() const override { return true; }
    const juce::String getName() const override { return JucePlugin_Name; }
    bool acceptsMidi() const override { return true; }
    bool producesMidi() const override { return false; }
    double getTailLengthSeconds() const override { return 4.0; }
    int getNumPrograms() override { return 1; }
    int getCurrentProgram() override { return 0; }
    void setCurrentProgram (int) override {}
    const juce::String getProgramName (int) override { return {}; }
    void changeProgramName (int, const juce::String&) override {}
    void getStateInformation (juce::MemoryBlock&) override;
    void setStateInformation (const void*, int) override;

private:
    struct Command { int type; std::array<double, 6> a {}; std::shared_ptr<cremona::Score> score; int instrument = 0; };
    void post (Command);
    void timerCallback() override;
    // the audio thread
    void takeInstrument();
    void takeCommands();
    void takeParameters();
    void midi (const juce::MidiMessage&);
    void noteOn (int m, double velocity);
    void noteOff (int m);
    void allOff();
    void stopPiece();

    std::array<juce::AudioParameterFloat*, 10> knobs {};
    juce::AudioParameterFloat* space;
    std::vector<juce::AudioParameterFloat*> volumes;   // of the players of a quartet
    juce::AudioParameterBool* human;
    juce::AudioParameterChoice *articulation, *instrument;

    // one engine per instrument, and the second violin of the quartets: the one being played, and those left while they ring out
    std::vector<std::unique_ptr<cremona::Engine>> engines;
    cremona::Engine* engine = nullptr;
    int playing = 0;                         // the index of engine
    bool together = false;                   // several engines play the voices of a piece
    std::unique_ptr<cremona::Stage> stage;   // their places; without one, a player goes through it unchanged
    std::array<float, 12> taken {};          // the values of the parameters last given to the engine
    int artic = 0, wait = 0, period = 800;
    std::array<int, 16> held {}; int numHeld = 0;
    std::atomic<bool> handMode { false };

    juce::SpinLock commandLock;              // the audio thread only tries it
    std::vector<Command> commands, running;
    std::vector<std::shared_ptr<cremona::Score>> scores;   // freed here, on the message thread, once the engine let them go

    std::atomic<float> depthFromMidi { -1 }; // CC 1 on its way to its parameter
    std::array<std::atomic<int>, 16> heldShown {}; std::atomic<int> numHeldShown { 0 };
    juce::AbstractFifo telFifo { 128 }, soundFifo { 16384 };
    std::vector<float> telData, soundData;

    JUCE_DECLARE_NON_COPYABLE_WITH_LEAK_DETECTOR (CremonaProcessor)
};
