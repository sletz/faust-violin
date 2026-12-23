#include "CremonaEditor.h"
#include "BinaryData.h"
#if JucePlugin_Build_Standalone
 #include <juce_audio_plugin_client/Standalone/juce_StandaloneFilterWindow.h>
#endif

CremonaEditor::CremonaEditor (CremonaProcessor& p) : AudioProcessorEditor (p), processor (p), browser (options())
{
    ++processor.editors;
    addAndMakeVisible (browser);
    setResizable (true, true); setResizeLimits (900, 620, 3840, 2400);
    setSize (1280, 800);
    browser.goToURL (juce::WebBrowserComponent::getResourceProviderRoot());
}
CremonaEditor::~CremonaEditor() { --processor.editors; pool.removeAllJobs (false, 60000); }

juce::WebBrowserComponent::Options CremonaEditor::options()
{
    using Options = juce::WebBrowserComponent::Options;
    return Options{}
        .withBackend (Options::Backend::webview2)   // Windows; the other systems have one
        .withWinWebView2Options (Options::WinWebView2{}
            .withUserDataFolder (juce::File::getSpecialLocation (juce::File::tempDirectory).getChildFile ("FaustCremona"))
            .withBackgroundColour (juce::Colour (0xff130d0a)))
        .withKeepPageLoadedWhenBrowserIsHidden()
        .withNativeIntegrationEnabled()
        .withResourceProvider ([this] (const juce::String& path) -> std::optional<juce::WebBrowserComponent::Resource>
        {
            if (path == "/live.bin") return juce::WebBrowserComponent::Resource { processor.live(), "application/octet-stream" };
            if (path != "/" && path != "/index.html") return std::nullopt;
            const auto* page = reinterpret_cast<const std::byte*> (BinaryData::index_html);
            return juce::WebBrowserComponent::Resource { { page, page + BinaryData::index_htmlSize }, "text/html" };
        })
        .withEventListener ("cremona", [this] (const juce::var& m) { message (m); })
        .withEventListener ("artic", [this] (const juce::var& i) { processor.setArticulation (juce::jlimit (0, 2, int (i))); })
        .withEventListener ("instrument", [this] (const juce::var& i) { processor.setInstrument (int (i)); })
        .withEventListener ("space", [this] (const juce::var& v) { processor.setSpace (double (v)); })
        .withEventListener ("volume", [this] (const juce::var& v) { processor.setVolume (int (v[0]), double (v[1])); })
        .withEventListener ("hand", [this] (const juce::var& on) { processor.setHand (bool (on)); })
        .withEventListener ("midi", [this] (const juce::var&) { midiSettings(); })
        .withEventListener ("ready", [this] (const juce::var&) { ready = true; midiSource(); })
        .withEventListener ("exportWav", [this] (const juce::var& m) { exportWav (m); });
}

void CremonaEditor::evaluate (const juce::String& script, std::function<void (juce::String)> done)
{
    browser.evaluateJavascript (script, [done] (juce::WebBrowserComponent::EvaluationResult r)
    {
        if (auto* v = r.getResult()) done (v->toString()); else if (auto* e = r.getError()) done ("error: " + e->message);
    });
}

// The messages that the page posts to its worklet
void CremonaEditor::message (const juce::var& m)
{
    if (auto* p = m["params"].getArray())
        for (int i = 0; i < juce::jmin (p->size(), CremonaProcessor::NUM_KNOBS); ++i) processor.setKnob (i, double ((*p)[i]));
    if (m.hasProperty ("events")) processor.load (CremonaProcessor::makeScore (m));
    if (auto* voices = m["together"].getArray())
    {
        std::vector<CremonaProcessor::Part> parts;
        for (auto& v : *voices) parts.push_back ({ int (v["player"]), CremonaProcessor::makeScore (v), int (v["seat"]), double (v.getProperty ("volume", 100)) });
        processor.loadTogether (std::move (parts));
    }
    if (bool (m["stop"])) processor.stop();
    if (auto* f = m["fire"].getArray())
    {
        std::vector<std::array<double, 6>> events;
        for (auto& e : *f)
        {
            auto at = [&e] (int i, double otherwise) { return i < e.size() ? double (e[i]) : otherwise; };
            events.push_back ({ at (0, 0), at (1, 0), at (2, 0), at (3, 0), at (4, -1), at (5, 0) });
        }
        processor.fire (std::move (events));
    }
}

void CremonaEditor::exportWav (const juce::var& m)
{
    std::array<double, CremonaProcessor::NUM_KNOBS> knobs {};
    for (int i = 0; i < CremonaProcessor::NUM_KNOBS; ++i) knobs[size_t (i)] = double (m["params"][i]);
    const double seconds = juce::jlimit (0.0, 600.0, double (m["seconds"])), sr = processor.getSampleRate() > 0 ? processor.getSampleRate() : 48000.0, room = double (m["space"]);
    std::vector<CremonaProcessor::Part> parts;
    if (auto* voices = m["together"].getArray()) for (auto& v : *voices) parts.push_back ({ int (v["player"]), CremonaProcessor::makeScore (v), int (v["seat"]), double (v.getProperty ("volume", 100)) });
    else parts.push_back ({ int (m["instrument"]), CremonaProcessor::makeScore (m), 0 });
    const auto name = juce::File::createLegalFileName (m["name"].toString());
    chooser = std::make_unique<juce::FileChooser> ("Export WAV",
        juce::File::getSpecialLocation (juce::File::userMusicDirectory).getChildFile (name), "*.wav");
    chooser->launchAsync (juce::FileBrowserComponent::saveMode | juce::FileBrowserComponent::warnAboutOverwriting,
        [this, parts, knobs, room, seconds, sr] (const juce::FileChooser& c)
        {
            juce::Component::SafePointer<CremonaEditor> safe (this);
            auto done = [safe] (bool ok)
            {
                if (safe == nullptr) return;
                safe->browser.emitEventIfBrowserIsVisible ("wavDone", ok);
                if (! ok) juce::AlertWindow::showMessageBoxAsync (juce::MessageBoxIconType::WarningIcon, "Export WAV", "The file could not be written.");
            };
            const auto file = c.getResult();
            if (file == juce::File()) return done (true);
            pool.addJob ([=] { const bool ok = CremonaProcessor::renderWav (parts, knobs, room, sr, seconds, file);
                               juce::MessageManager::callAsync ([=] { done (ok); }); });
        });
}

// MIDI comes from the host; the standalone application has its own settings
void CremonaEditor::midiSettings()
{
   #if JucePlugin_Build_Standalone
    if (auto* holder = juce::StandalonePluginHolder::getInstance()) holder->showAudioSettingsDialog();
   #endif
}
void CremonaEditor::midiSource()
{
    browser.emitEventIfBrowserIsVisible ("midiSource", processor.wrapperType == juce::AudioProcessor::wrapperType_Standalone ? "Audio / MIDI" : "MIDI: host");
}
