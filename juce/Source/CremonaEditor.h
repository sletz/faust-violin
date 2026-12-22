// The editor: the page of the web version (generated/juce/index.html) in a web
// view, served from the plugin itself, and the bridge between its messages and
// the processor (juce/page/native-audio.js, native-sync.js).
#pragma once

#include "CremonaProcessor.h"
#include <juce_gui_extra/juce_gui_extra.h>

class CremonaEditor : public juce::AudioProcessorEditor
{
public:
    explicit CremonaEditor (CremonaProcessor&);
    ~CremonaEditor() override;
    void resized() override { browser.setBounds (getLocalBounds()); }
    void paint (juce::Graphics& g) override { g.fillAll (juce::Colour (0xff130d0a)); }
    void evaluate (const juce::String& script, std::function<void (juce::String)> done);   // for tools/Snapshot
    bool isReady() const { return ready; }

private:
    struct Browser : juce::WebBrowserComponent
    {
        using WebBrowserComponent::WebBrowserComponent;
        bool pageAboutToLoad (const juce::String& url) override { return url.startsWith (getResourceProviderRoot()); }
        void newWindowAttemptingToLoad (const juce::String& url) override { juce::URL (url).launchInDefaultBrowser(); }
    };
    juce::WebBrowserComponent::Options options();
    void message (const juce::var&);
    void exportWav (const juce::var&);
    void midiSettings();
    void midiSource();

    CremonaProcessor& processor;
    bool ready = false;
    std::unique_ptr<juce::FileChooser> chooser;
    juce::ThreadPool pool { 1 };
    Browser browser;

    JUCE_DECLARE_NON_COPYABLE_WITH_LEAK_DETECTOR (CremonaEditor)
};
