// make juce-snapshot: checks the plugin without a host, then its editor in a
// window whose page is driven by its own buttons. OUTDIR gets a picture of it.
#import <AppKit/AppKit.h>
#import <WebKit/WebKit.h>
#include "CremonaEditor.h"
#include <iostream>
#include <thread>

namespace
{
int failures = 0;
void check (bool ok, const juce::String& what) { std::cout << (ok ? "ok    " : "FAIL  ") << what << std::endl; if (! ok) ++failures; }

// n blocks of 512 frames at 48 kHz, with the MIDI messages in the first
float play (CremonaProcessor& p, int blocks, std::initializer_list<juce::MidiMessage> messages = {})
{
    juce::AudioBuffer<float> b (2, 512); float peak = 0;
    for (int i = 0; i < blocks; ++i)
    {
        juce::MidiBuffer m; if (i == 0) for (auto& x : messages) m.addEvent (x, 100);
        p.processBlock (b, m);
        for (int c = 0; c < 2; ++c) for (int k = 0; k < 512; ++k) if (! std::isfinite (b.getSample (c, k))) return NAN;
        peak = b.getMagnitude (0, 512);
    }
    return peak;
}
void loop (int ms) { juce::MessageManager::getInstance()->runDispatchLoopUntil (ms); }
juce::String ask (CremonaEditor& e, const juce::String& js)
{
    juce::String answer; bool done = false;
    e.evaluate (js, [&] (juce::String s) { answer = s; done = true; });
    for (int i = 0; i < 100 && ! done; ++i) loop (20);
    return done ? answer : "no answer";
}
WKWebView* webView (NSView* v)
{
    if ([v isKindOfClass: [WKWebView class]]) return (WKWebView*) v;
    for (NSView* s in v.subviews) if (auto* w = webView (s)) return w;
    return nil;
}
bool picture (juce::Component& c, const juce::File& file)
{
    WKWebView* w = webView ((__bridge NSView*) c.getPeer()->getNativeHandle());
    if (w == nil) return false;
    __block bool done = false, ok = false; const auto path = file.getFullPathName();
    [w takeSnapshotWithConfiguration: nil completionHandler: ^(NSImage* image, NSError*)
    {
        if (image != nil)
        {
            auto* rep = [NSBitmapImageRep imageRepWithData: [image TIFFRepresentation]];
            ok = [[rep representationUsingType: NSBitmapImageFileTypePNG properties: @{}] writeToFile: [NSString stringWithUTF8String: path.toRawUTF8()] atomically: YES];
        }
        done = true;
    }];
    for (int i = 0; i < 250 && ! done; ++i) loop (20);
    return ok;
}
} // namespace

int main (int argc, char** argv)
{
    const juce::ScopedJuceInitialiser_GUI gui;
    const auto dir = juce::File::getCurrentWorkingDirectory().getChildFile (argc > 1 ? argv[1] : "."); dir.createDirectory();
    using M = juce::MidiMessage;
    {
        CremonaProcessor p; p.setPlayConfigDetails (0, 2, 48000, 512); p.prepareToPlay (48000, 512);
        check (juce::exactlyEqual (play (p, 20), 0.0f), "silent without a note");
        check (play (p, 60, { M::noteOn (1, 69, juce::uint8 (100)) }) > .02f, "a note sounds");
        check (play (p, 40, { M::noteOn (1, 72, juce::uint8 (100)) }) > .02f, "legato to a second key");
        check (play (p, 40, { M::noteOff (1, 72) }) > .02f, "back to the key still held");
        check (play (p, 700, { M::noteOff (1, 69) }) < 1e-3f, "the release dies away");
        play (p, 2, { M::controllerEvent (1, 1, 127) }); loop (100);
        check (std::abs (p.getParameters()[4]->getValue() - .6f) < .01f, "CC 1 moves Vibrato depth");
        p.setArticulation (2);
        // each instrument: its lowest and highest keys, nothing below, and the one that is left rings out
        const auto names = dynamic_cast<juce::AudioParameterChoice*> (p.getParameters()[12])->choices;
        const int low[] = { 55, 48, 36, 28 };
        p.setArticulation (0);
        for (int i = names.size(); --i >= 0;)
        {
            p.setInstrument (i); play (p, 200); const int k = low[i];
            check (play (p, 60, { M::noteOn (1, k, juce::uint8 (100)) }) > .01f, names[i] + ": the lowest key sounds");
            check (play (p, 700, { M::noteOff (1, k) }) < 1e-3f, names[i] + ": and dies away");
            check (play (p, 40, { M::noteOn (1, k - 1, juce::uint8 (100)) }) < 1e-3f, names[i] + ": nothing below it");
            check (play (p, 60, { M::noteOn (1, k + 45, juce::uint8 (100)) }) > .005f, names[i] + ": the highest key sounds");
            p.setInstrument (i > 0 ? i - 1 : names.size() - 1);
            const float left = play (p, 1), later = play (p, 700);
            check (left > .002f && later < 1e-3f, names[i] + " rings out when another is chosen, " + juce::String (left, 4) + " then " + juce::String (later, 6));
        }
        p.setInstrument (0); p.setArticulation (2);
        const float pizz = play (p, 6, { M::noteOn (1, 64, juce::uint8 (110)) }), after = play (p, 200);
        check (pizz > .005f && after < pizz / 4, "pizzicato decays while the key is held, " + juce::String (pizz, 4) + " then " + juce::String (after, 6));
        p.setInstrument (1);
        juce::MemoryBlock state; p.getStateInformation (state);
        CremonaProcessor q; q.setStateInformation (state.getData(), int (state.getSize()));
        bool same = true; for (int i = 0; i < p.getParameters().size(); ++i) same = same && std::abs (p.getParameters()[i]->getValue() - q.getParameters()[i]->getValue()) < 1e-6f;
        check (same, "the state comes back, with the instrument"); p.setInstrument (0);
        for (double sr : { 22050.0, 44100.0, 96000.0, 192000.0 })
        { p.setArticulation (0); p.prepareToPlay (sr, 512); check (play (p, int (sr / 512), { M::noteOn (1, 69, juce::uint8 (100)) }) > .02f, "a note at " + juce::String (sr) + " Hz"); }
    }
    {
        CremonaProcessor p; p.setPlayConfigDetails (0, 2, 48000, 512); p.prepareToPlay (48000, 512);
        std::unique_ptr<CremonaEditor> e (dynamic_cast<CremonaEditor*> (p.createEditor()));
        e->addToDesktop (juce::ComponentPeer::windowHasTitleBar); e->centreWithSize (1440, 900); e->setVisible (true); e->toFront (true);
        // above the other windows: a page that is covered stops drawing, and there would be nothing to test
        ((__bridge NSView*) e->getPeer()->getNativeHandle()).window.level = NSFloatingWindowLevel;
        // an audio device: blocks in real time
        std::atomic<bool> running { true }; std::atomic<float> peak { 0 };
        std::thread audio ([&] {
            juce::AudioBuffer<float> b (2, 512); auto next = std::chrono::steady_clock::now();
            while (running) { juce::MidiBuffer m; p.processBlock (b, m); peak = std::max (peak.load(), b.getMagnitude (0, 512)); next += std::chrono::microseconds (10667); std::this_thread::sleep_until (next); } });
        for (int i = 0; i < 200 && ! e->isReady(); ++i) loop (50);
        check (e->isReady(), "the page loads and starts");
        // the window is in front of the user's: what they type or click there is ignored, a key would stop the piece
        ask (*e, "window.errors = []; window.polls = 0; { const f = window.fetch; window.fetch = (...a) => { polls++; return f(...a); }; } addEventListener('error', e => errors.push(e.message)); window.typed = 0; for (const t of ['keydown', 'pointerdown', 'wheel']) addEventListener(t, e => { if (e.isTrusted) { typed++; e.stopImmediatePropagation(); } }, true); 1");
        check (ask (*e, "String(has3D)") == "true", "WebGL 2 for the 3D view");
        ask (*e, "$('#play').click(); 1"); loop (6000);
        check (peak > .02f, "Play sounds in the plugin, peak " + juce::String (peak.load(), 3));
        std::cout << "      page: " << ask (*e, "document.visibilityState + ', ' + polls + ' reads of live.bin in 6 s, ' + typed + ' keys or clicks of a user ignored'") << std::endl;
        const auto t = ask (*e, "String(tel && tel[TEL.time])").getFloatValue();
        check (t > 4 && t < 7, "the page follows the score, at " + juce::String (t, 2) + " s");
        check (ask (*e, "String(Math.max(...timeData))").getFloatValue() > .01f, "the waveform and the spectrum receive the sound");
        check (picture (*e, dir.getChildFile ("editor.png")), "picture: " + dir.getChildFile ("editor.png").getFullPathName());
        // hidden behind another window, or its tab closed: the display pauses, then catches up with the sound
        NSWindow* window = ((__bridge NSView*) e->getPeer()->getNativeHandle()).window;
        [window orderOut: nil]; loop (1000); const int before = ask (*e, "String(polls)").getIntValue(); loop (3000);
        const int during = ask (*e, "String(polls)").getIntValue() - before; [window orderFront: nil]; loop (1000);
        const auto t2 = ask (*e, "String(tel && tel[TEL.time])").getFloatValue();
        check (during < 60 && t2 > t + 4.5f && t2 < t + 9, "hidden 4 s (" + juce::String (during) + " reads), the page is back with the score, at " + juce::String (t2, 2) + " s");
        // the Gestures tab: the values of the player reach the page through live.bin, and move the knobs
        ask (*e, "gestures.show(true); 1"); loop (2500);
        const auto moved = ask (*e, "knobs.slice(0, 3).map((k, i) => Math.abs(k.style.getPropertyValue('--v') - k.style.getPropertyValue('--set')).toFixed(3)).join(' ') + (params[0] === 50 ? '' : ' setting changed')");
        check (ask (*e, "String(tel[34] > .2 && tel[34] < .8 && tel[35] > .02)") == "true" && moved != "0.000 0.000 0.000" && ! moved.contains ("setting"), "Gestures: the knobs leave their settings by " + moved);
        check (picture (*e, dir.getChildFile ("gestures.png")), "picture: " + dir.getChildFile ("gestures.png").getFullPathName());
        ask (*e, "gestures.show(false); 1");
        ask (*e, "$('#stop').click(); setParam(8, 12); [...$('#artic').children][1].click(); 1"); loop (700);
        check (std::abs (p.getParameters()[8]->getValue() - .4f) < 1e-4f, "a knob of the page moves the parameter");
        check (p.getParameters()[10]->getCurrentValueAsText() == "Tremolo", "so does Tremolo");
        p.getParameters()[8]->setValueNotifyingHost (.5f); p.getParameters()[10]->setValueNotifyingHost (1.0f); loop (700);
        check (ask (*e, "params[8] + ' ' + artic") == "15 Pizzicato", "the host moves the knob and the articulation of the page");
        peak = 0; ask (*e, "noteOn(69); 1"); loop (400); check (peak > .005f, "a key of the page plucks the string"); ask (*e, "noteOff(69); 1");
        const auto wav = dir.getChildFile ("open.wav"); const auto json = ask (*e, "(() => { const x = perform(PIECES.find(p => p.id === 'open')); return JSON.stringify({ events: Array.from(x.events), seconds: x.seconds }); })()");
        const auto m = juce::JSON::parse (json); const double s = m["seconds"];
        check (CremonaProcessor::renderWav (0, CremonaProcessor::makeScore (m), { 50, 55, 11, 5.6, 20, 85, 25, 30, 0, 75, 100 }, 48000, s, wav)
               && wav.getSize() == 44 + 6 * juce::int64 (std::ceil (s * 48000)), "Export WAV of a piece: " + wav.getFullPathName());
        // the tabs: the page chooses the instrument of the plugin, and the host that of the page
        const auto names = dynamic_cast<juce::AudioParameterChoice*> (p.getParameters()[12])->choices;
        ask (*e, "[...$('#artic').children][0].click(); 1");
        for (int i = 1; i < names.size(); ++i)
        {
            ask (*e, "instrumentTabs[" + juce::String (i) + "].click(); 1"); loop (700);
            check (p.getParameters()[12]->getCurrentValueAsText() == names[i], "the tab " + names[i] + " chooses it in the plugin");
            peak = 0; ask (*e, "$('#play').click(); 1"); loop (4000);
            const auto now = ask (*e, "String(tel && tel[TEL.time])").getFloatValue(), hz = ask (*e, "String(tel[TEL.f0])").getFloatValue();
            check (peak > .02f && now > 2 && now < 5, names[i] + ": Play sounds, at " + juce::String (now, 2) + " s, " + juce::String (hz, 1) + " Hz, peak " + juce::String (peak.load(), 3));
            const auto file = dir.getChildFile (names[i].toLowerCase() + ".png"); check (picture (*e, file), "picture: " + file.getFullPathName());
        }
        p.getParameters()[12]->setValueNotifyingHost (0); loop (700);
        check (ask (*e, "instrument.name + ' ' + $('#instruments [aria-pressed=true]').textContent + ' ' + OPEN[0] + ' ' + $('#keys').children.length") == "Violin Violin 55 46", "the host brings the page back to the violin");
        loop (2500); peak = 0; loop (300); check (peak < .001f, "and stops the piece of the other, " + juce::String (peak.load(), 6));
        ask (*e, "noteOn(76); 1"); loop (400); check (peak > .005f, "a key of the violin sounds"); ask (*e, "noteOff(76); 1");
        const auto errors = ask (*e, "errors.join(' | ')"); check (errors.isEmpty(), "no error in the page " + errors);
        running = false; audio.join(); e.reset(); loop (100);
    }
    std::cout << (failures ? juce::String (failures) + " failed" : juce::String ("all passed")) << std::endl;
    return failures ? 1 : 0;
}
