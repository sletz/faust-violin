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
// The page draws, and follows the sound, only while macOS shows its window: keep it on the desktop in use, and say when it is not shown
void keepShown (NSWindow* w)
{
    w.level = NSFloatingWindowLevel;
    w.collectionBehavior = NSWindowCollectionBehaviorCanJoinAllSpaces | NSWindowCollectionBehaviorFullScreenAuxiliary | NSWindowCollectionBehaviorStationary;
}
juce::String shown (CremonaEditor& e)
{
    NSWindow* w = ((__bridge NSView*) e.getPeer()->getNativeHandle()).window;
    const auto frames = ask (e, "window.drawn = window.drawn || (() => { const d = { n: 0 }, f = () => { d.n++; requestAnimationFrame(f); }; f(); return d; })(); drawn.n + ' ' + document.visibilityState"); loop (500);
    const auto later = ask (e, "String(drawn.n)");
    return juce::String ("window ") + ((w.occlusionState & NSWindowOcclusionStateVisible) ? "shown" : "NOT SHOWN") + (w.isOnActiveSpace ? "" : ", on another desktop") + (CGDisplayIsAsleep (CGMainDisplayID()) ? ", display asleep" : "")
         + ", page " + frames.fromFirstOccurrenceOf (" ", false, false) + ", " + juce::String (later.getIntValue() - frames.getIntValue()) + " frames in 0.5 s";
}
// A click of the mouse on a button of the page, through the events of its window: element.click() does not see what WebKit makes of the two
const char* const ONLY_MINE = "window.typed = 0; window.mine = 0; for (const t of ['keydown', 'keyup', 'pointerdown', 'pointerup', 'mousedown', 'mouseup', 'click', 'wheel']) addEventListener(t, e => { if (e.isTrusted && !mine) { typed++; e.stopImmediatePropagation(); e.preventDefault(); } }, { capture: true, passive: false }); 1";
// What the page sends to the plugin, to explain a failure
const char* const TRACE = "window.sent = []; { const f = Native.emit; Native.emit = (id, x) => { sent.push(Math.round(performance.now()) + ' ' + id + ' ' + (x?.together ? 'quartet' : x?.events ? 'piece' : JSON.stringify(x)?.slice(0, 40))); f(id, x); }; } 1";
void click (CremonaEditor& e, const juce::String& button)
{
    ask (e, "window.mine = 1");
    WKWebView* w = webView ((__bridge NSView*) e.getPeer()->getNativeHandle()); NSWindow* window = w.window;
    const auto at = juce::StringArray::fromTokens (ask (e, "(() => { const r = $('" + button + "').getBoundingClientRect(); return (r.x + r.width / 2) + ' ' + (r.y + r.height / 2); })()"), false);
    const double y = at[1].getDoubleValue(); const NSPoint q = [w convertPoint: NSMakePoint (at[0].getDoubleValue(), w.isFlipped ? y : w.bounds.size.height - y) toView: nil];
    for (auto type : { NSEventTypeLeftMouseDown, NSEventTypeLeftMouseUp })
    {
        [window sendEvent: [NSEvent mouseEventWithType: type location: q modifierFlags: 0 timestamp: NSProcessInfo.processInfo.systemUptime
                                          windowNumber: window.windowNumber context: nil eventNumber: 0 clickCount: 1 pressure: 1]];
        loop (40);
    }
    ask (e, "window.mine = 0; 1");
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

// CremonaSnapshot DIR N M: Play after any sequence of tabs, pieces, keys, knobs and stops, at any moment, N times in the processor and M times
// in the page: the piece starts and sounds
void playStarts (int offline, int inPage)
{
    juce::Random random (offline * 1000 + inPage);
    auto line = [] (int low) { juce::Array<juce::var> ev, track; const double e[][7] = { { 0, 2, 1, .02, 0, 0, 0 }, { .1, 0, double (low + 12), 0, .04, -1, 0 }, { 1, 0, double (low + 14), 1, .04, -1, 0 }, { 2.4, 1, .1, 0, 0, 0, 0 }, { 2.6, 4, 0, 0, 0, 0, 0 } };
        for (auto& r : e) for (double x : r) ev.add (x); for (int i = 0; i < 280 * 6; ++i) track.add (i % 6 == 3 || i % 6 == 4 ? 1.0 : 0.0);
        auto* o = new juce::DynamicObject; o->setProperty ("events", ev); o->setProperty ("track", track); return CremonaProcessor::makeScore (juce::var (o)); };
    if (offline > 0)
    {
        CremonaProcessor p; p.setPlayConfigDetails (0, 2, 48000, 512); p.prepareToPlay (48000, 512); int silent = 0; const int low[] = { 55, 48, 36, 28 };
        for (int i = 0; i < offline; ++i)
        {
            juce::String did;
            for (int k = random.nextInt (5); --k >= 0;)
            {
                const int what = random.nextInt (6), in = dynamic_cast<juce::AudioParameterChoice*> (p.getParameters()[12])->getIndex();
                did << what << ' ';
                if (what == 0) p.setInstrument (random.nextInt (4));
                else if (what == 1) p.stop();
                else if (what == 2) p.load (line (low[in]));
                else if (what == 3) p.loadTogether ({ { 0, line (55), 1 }, { 4, line (55), 2 }, { 1, line (48), 3 }, { 2, line (36), 4 } });
                else if (what == 4) p.fire ({ { 0, double (low[in] + 5), 0, .04, -1, 0 } });
                else p.fire ({ { 1, .07, 0, 0, -1, 0 } });
                play (p, random.nextInt (4) == 0 ? random.nextInt (900) : random.nextInt (6));
            }
            const int in = dynamic_cast<juce::AudioParameterChoice*> (p.getParameters()[12])->getIndex(); const bool four = random.nextBool();
            if (four) p.loadTogether ({ { 0, line (55), 1 }, { 4, line (55), 2 }, { 1, line (48), 3 }, { 2, line (36), 4 } }); else p.load (line (low[in]));
            play (p, 60); float peak = 0; for (int k = 0; k < 40; ++k) peak = std::max (peak, play (p, 1));
            if (peak < .01f) { ++silent; std::cout << "      silent " << i << (four ? " quartet" : " solo") << " on " << in << " after " << did << ", " << peak << std::endl; }
        }
        check (silent == 0, juce::String (offline) + " times Play after any sequence in the processor, " + juce::String (silent) + " silent");
    }
    if (inPage > 0)
    {
        CremonaProcessor p; p.setPlayConfigDetails (0, 2, 48000, 512); p.prepareToPlay (48000, 512);
        std::unique_ptr<CremonaEditor> e (dynamic_cast<CremonaEditor*> (p.createEditor()));
        e->addToDesktop (juce::ComponentPeer::windowHasTitleBar); e->centreWithSize (1100, 700); e->setVisible (true); e->toFront (true);
        keepShown (((__bridge NSView*) e->getPeer()->getNativeHandle()).window);
        NSWindow* window = ((__bridge NSView*) e->getPeer()->getNativeHandle()).window;
        std::atomic<bool> running { true }; std::atomic<float> peak { 0 };
        std::thread audio ([&] { juce::AudioBuffer<float> b (2, 512); auto next = std::chrono::steady_clock::now();
            while (running) { juce::MidiBuffer m; p.processBlock (b, m); peak = std::max (peak.load(), b.getMagnitude (0, 512)); next += std::chrono::microseconds (10667); std::this_thread::sleep_until (next); } });
        for (int i = 0; i < 200 && ! e->isReady(); ++i) loop (50);
        ask (*e, "window.errors = []; addEventListener('error', e => errors.push(e.message)); addEventListener('unhandledrejection', e => errors.push(String (e.reason))); 1");
        ask (*e, ONLY_MINE);
        // a quartet after another, then the tab of another of its players: it goes on
        ask (*e, TRACE);
        int stopped = 0; const int turns = std::max (1, inPage / 2); const char* const four[] = { "Contrapunctus I", "Maiden", "Romanze", "Air" };
        ask (*e, "$('#play').click(); 1"); loop (500);   // a piece chosen while another plays starts at once
        for (int i = 0; i < turns; ++i)
        {
            ask (*e, "sent.length = 0; sent.push(Math.round(performance.now()) + ' before, current ' + current?.piece.id + ' ' + current?.seen); [...$('#list').querySelectorAll('button')].find(b => b.textContent.includes('" + juce::String (four[i % 4]) + "')).click(); 1"); const int wait = 100 + random.nextInt (i % 2 ? 3000 : 600); loop (wait);
            const int tab = (i + 1) % 3; ask (*e, "sent.push(Math.round(performance.now()) + ' tab, current ' + current?.piece.id + ' ' + current?.seen); instrumentTabs[" + juce::String (tab) + "].click(); 1"); loop (1200);
            const auto now = ask (*e, "String(tel && tel[TEL.time].toFixed(2)) + ' ' + current?.piece.id"); const float t = now.getFloatValue();
            if (t < .8f || now.contains ("undefined")) { ++stopped; const auto what = ask (*e, "sent.join(', ')"); ask (*e, "$('#play').click(); 1"); loop (500); std::cout << "      " << four[i % 4] << ", then tab " << tab << " after " << wait << " ms: " << now << " | " << what << " | " << shown (*e) << std::endl; }
        }
        check (stopped == 0, juce::String (turns) + " times a quartet, then the tab of another player, " + juce::String (stopped) + " stopped");
        int silent = 0;
        for (int i = 0; i < inPage; ++i)
        {
            juce::String did;
            for (int k = random.nextInt (4); --k >= 0;)
            {
                const int what = random.nextInt (12); juce::String js;
                if (what == 0) js = "instrumentTabs[" + juce::String (random.nextInt (4)) + "].click()";
                else if (what == 1) js = "$('#stop').click()";
                else if (what == 2) js = "$('#play').click()";
                else if (what == 3) js = "{ const b = [...$('#list').querySelectorAll('button')]; b[" + juce::String (random.nextInt (1000)) + " % b.length].click(); }";
                else if (what == 4) js = "noteOn(OPEN[1]); setTimeout(() => noteOff(OPEN[1]), 60)";
                else if (what == 5) js = "setParam(8, " + juce::String (random.nextInt (30)) + "); setSpace(" + juce::String (random.nextInt (100)) + ")";
                else if (what == 6) js = "$('#concert').click(); setTimeout(() => $('#exit').click(), 200)";
                else if (what == 7) js = "[...$('#artic').children][" + juce::String (random.nextInt (3)) + "].click()";
                else if (what == 8) js = "$('#hand').click(); handDown = handMode; if (handMode) fire([EV.HAND, .4, .1, .5, 1])";
                else if (what == 9) js = "noteOn(OPEN[2])";   // and held when Play is pressed
                else if (what == 10) js = "$('#human').click()";
                else { [window orderOut: nil]; loop (random.nextInt (1500)); [window orderFront: nil]; js = "1"; }
                const int ms = (random.nextInt (3) == 0 ? random.nextInt (1500) : random.nextInt (60)) + (what == 6 ? 1500 : 0);   // Play is hidden in the concert view
                e->evaluate (js + "; 1", [] (juce::String) {}); did << js.substring (0, 40) << " (" << ms << " ms), "; loop (ms + 1);
            }
            const auto was = ask (*e, "window.clicks = 0; $('#play').onclick === play && ($('#play').onclick = e => { clicks += e.isTrusted ? 1 : 100; play(); }); instrument.id + ' ' + selected.id"); click (*e, "#play"); loop (260); peak = 0; loop (2600);
            const auto now = ask (*e, "String(tel && tel[TEL.time].toFixed(2)) + ' ' + current?.piece.id + ' ' + instrument.id + ' clicks ' + clicks + ' ' + errors.splice(0).join('|')"); const float t = now.getFloatValue();
            if (peak < .004f || t < 1.5f || t > 4.5f) { ++silent; std::cout << "      " << i << ' ' << was << ": " << now << ", peak " << peak << ", after " << did << shown (*e) << std::endl; }
        }
        running = false; audio.join();
        check (silent == 0, juce::String (inPage) + " times Play after any sequence in the page, " + juce::String (silent) + " that did not start");
        std::cout << "      " << ask (*e, "String(typed)") << " events of a user ignored" << std::endl;
    }
}

int main (int argc, char** argv)
{
    const juce::ScopedJuceInitialiser_GUI gui;
    if (argc > 3) { playStarts (juce::String (argv[2]).getIntValue(), juce::String (argv[3]).getIntValue()); return failures > 0; }
    const auto dir = juce::File::getCurrentWorkingDirectory().getChildFile (argc > 1 ? argv[1] : "."); dir.createDirectory();
    using M = juce::MidiMessage;
    {
        CremonaProcessor p; p.setPlayConfigDetails (0, 2, 48000, 512); p.prepareToPlay (48000, 512);
        check (juce::exactlyEqual (play (p, 20), 0.0f), "silent without a note");
        check (p.getParameters()[8]->getCurrentValueAsText().getFloatValue() == 12, "the reverb starts at 12 %");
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
        keepShown (((__bridge NSView*) e->getPeer()->getNativeHandle()).window);
        // an audio device: blocks in real time
        std::atomic<bool> running { true }; std::atomic<float> peak { 0 };
        std::thread audio ([&] {
            juce::AudioBuffer<float> b (2, 512); auto next = std::chrono::steady_clock::now();
            while (running) { juce::MidiBuffer m; p.processBlock (b, m); peak = std::max (peak.load(), b.getMagnitude (0, 512)); next += std::chrono::microseconds (10667); std::this_thread::sleep_until (next); } });
        for (int i = 0; i < 200 && ! e->isReady(); ++i) loop (50);
        check (e->isReady(), "the page loads and starts");
        // the window is in front of the user's: what they type or click there is ignored, a key would stop the piece
        ask (*e, "window.errors = []; window.polls = 0; { const f = window.fetch; window.fetch = (...a) => { polls++; return f(...a); }; } addEventListener('error', e => errors.push(e.message)); 1");
        ask (*e, TRACE);
        ask (*e, ONLY_MINE);
        check (ask (*e, "String(has3D)") == "true", "WebGL 2 for the 3D view");
        ask (*e, "window.pressed = 0; $('#play').addEventListener('click', e => pressed += e.isTrusted); 1");
        for (int i = 0; i < 5; ++i) { click (*e, "#play"); loop (200); }
        const auto pressed = ask (*e, "String(pressed)").getIntValue();
        check (pressed >= 5, "a click of the mouse on the word of the button Play, 5 times: " + juce::String (pressed) + " received");
        const auto version = ask (*e, "{ const v = $('#version'), r = v.getBoundingClientRect(); v.textContent + (v.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)) ? '' : ', hidden'); }");
        check (version == "Version " CREMONA_VERSION ", AGPL-3.0", "the page shows the version of the plugin and its license: " + version);
        {
            juce::StringArray links; e->onLink ([&links] (const juce::String& url) { links.add (url); });
            click (*e, "h1 a"); loop (300);
            check (links.size() == 1 && links[0] == "https://github.com/sletz/faust-violin", "the link GitHub opens once, in the user's browser: " + juce::String (links.size()) + " " + links.joinIntoString (" "));
            check (ask (*e, "String(has3D)") == "true", "the page of the plugin stays");
            e->onLink ([] (const juce::String&) {});
        }
        ask (*e, "$('#play').click(); 1"); loop (6000);
        check (peak > .02f, "Play sounds in the plugin, peak " + juce::String (peak.load(), 3));
        std::cout << "      page: " << ask (*e, "document.visibilityState + ', ' + polls + ' reads of live.bin in 6 s, ' + typed + ' keys or clicks of a user ignored'") << std::endl;
        const auto t = ask (*e, "String(tel && tel[TEL.time])").getFloatValue();
        check (t > 4 && t < 7, "the page follows the score, at " + juce::String (t, 2) + " s");
        check (ask (*e, "String(Math.max(...timeData))").getFloatValue() > .01f, "the waveform and the spectrum receive the sound");
        check (picture (*e, dir.getChildFile ("editor.png")), "picture: " + dir.getChildFile ("editor.png").getFullPathName());
        std::cout << "      " << shown (*e) << std::endl;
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
        ask (*e, "$('#stop').click(); setParam(8, 18); [...$('#artic').children][1].click(); 1"); loop (700);
        check (std::abs (p.getParameters()[8]->getValue() - .6f) < 1e-4f, "a knob of the page moves the parameter");
        check (p.getParameters()[10]->getCurrentValueAsText() == "Tremolo", "so does Tremolo");
        p.getParameters()[8]->setValueNotifyingHost (.5f); p.getParameters()[10]->setValueNotifyingHost (1.0f); loop (700);
        check (ask (*e, "params[8] + ' ' + artic") == "15 Pizzicato", "the host moves the knob and the articulation of the page");
        peak = 0; ask (*e, "noteOn(69); 1"); loop (400); check (peak > .005f, "a key of the page plucks the string"); ask (*e, "noteOff(69); 1");
        const auto wav = dir.getChildFile ("open.wav"); const auto json = ask (*e, "(() => { const x = perform(PIECES.find(p => p.id === 'open')); return JSON.stringify({ events: Array.from(x.events), seconds: x.seconds }); })()");
        const auto m = juce::JSON::parse (json); const double s = m["seconds"];
        check (CremonaProcessor::renderWav ({ { 0, CremonaProcessor::makeScore (m), 0 } }, { 50, 55, 11, 5.6, 20, 85, 25, 30, 0, 75, 100 }, 0, 48000, s, wav)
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
            std::cout << "      " << shown (*e) << std::endl;
        }
        p.getParameters()[12]->setValueNotifyingHost (0); loop (700);
        check (ask (*e, "instrument.name + ' ' + $('#instruments [aria-pressed=true]').textContent + ' ' + OPEN[0] + ' ' + $('#keys').children.length") == "Violin Violin 55 46", "the host brings the page back to the violin");
        loop (2500); peak = 0; loop (300); check (peak < .001f, "and stops the piece of the other, " + juce::String (peak.load(), 6));
        ask (*e, "noteOn(76); 1"); loop (400); check (peak > .005f, "a key of the violin sounds"); ask (*e, "noteOff(76); 1");
        // the quartet: the viola begins, the violin comes in at 8.6 s; a tab changes the player that is shown, not the music
        ask (*e, "instrumentTabs[1].click(); 1"); loop (700);
        ask (*e, "[...$('#list').querySelectorAll('button')].find(b => b.textContent.includes('Contrapunctus')).click(); $('#play').click(); 1"); loop (6000);
        const auto alone = ask (*e, "tel[TEL.time] + ' ' + tel[TEL.f0]"); peak = 0;
        ask (*e, "instrumentTabs[0].click(); 1"); loop (6000);
        const auto q = juce::StringArray::fromTokens (alone + " " + ask (*e, "tel[TEL.time] + ' ' + tel[TEL.f0] + ' ' + (current?.piece.id === 'contrapunctus')"), false);
        check (q[0].getFloatValue() > 3 && q[1].getFloatValue() > 100 && std::abs (q[2].getFloatValue() - q[0].getFloatValue() - 6) < 1.5f && q[3].getFloatValue() > 200 && q[4] == "true" && peak > .02f,
               "the quartet: the viola at " + q[0] + " s, " + q[1] + " Hz, then the violin at " + q[2] + " s, " + q[3] + " Hz, peak " + juce::String (peak.load(), 3));
        check (picture (*e, dir.getChildFile ("quartet.png")), "picture: " + dir.getChildFile ("quartet.png").getFullPathName());
        for (auto* title : { "Maiden", "Romanze", "Chaconne", "Cavatina", "Notturno", "Lento", "Andantino", "Allegro", "IX", "Air", "Contrapunctus" })   // chosen while another plays, a solo among them
        {
            ask (*e, juce::String ("[...$('#list').querySelectorAll('button')].find(b => b.textContent.includes('") + title + "')).click(); 1"); peak = 0; loop (5000);
            const auto now = juce::StringArray::fromTokens (ask (*e, "tel[TEL.time] + ' ' + current?.piece.title.replaceAll(' ', '_') + ' ' + Boolean (current?.piece.ensemble)"), false);
            check (now[0].getFloatValue() > 3 && now[0].getFloatValue() < 6 && now[1].contains (title) && (now[2] == "true") == (juce::String (title) != "Chaconne") && peak > .02f, "after another piece: " + now[1] + " at " + now[0] + " s, peak " + juce::String (peak.load(), 3));
        }
        std::cout << "      " << shown (*e) << std::endl;
        check (ask (*e, "String(QUARTETS.find(q => q.id === 'lento').by.charCodeAt(6))") == juce::String (0x159), "the names keep their accents");
        // two violins, viola and cello: the cello goes on with it, the bass, which is not in it, stops it
        ask (*e, "[...$('#list').querySelectorAll('button')].find(b => b.textContent.includes('Maiden')).click(); 1"); loop (3000);
        const auto players = ask (*e, "voices().map(v => everyone.indexOf(v.of)).join(' ')"); ask (*e, "instrumentTabs[2].click(); 1"); loop (3000);
        const auto cello = juce::StringArray::fromTokens (ask (*e, "tel[TEL.time] + ' ' + tel[TEL.f0] + ' ' + current?.piece.id"), false);
        check (players == "0 1 2 4" && cello[0].getFloatValue() > 5 && cello[1].getFloatValue() > 90 && cello[1].getFloatValue() < 200 && cello[2] == "maiden",
               "Death and the Maiden, players " + players + ": the cello at " + cello[0] + " s, " + cello[1] + " Hz");
        if (cello[2] != "maiden") std::cout << "      sent: " << ask (*e, "Math.round(performance.now()) + ' now, ' + typed + ' events of a user ignored: ' + sent.slice(-12).join(', ')") << std::endl;
        ask (*e, "instrumentTabs[3].click(); 1"); loop (3500); peak = 0; loop (300);
        check (peak < .001f && ask (*e, "String(current) + ' ' + $('#list').textContent.includes('Maiden')") == "null false", "the bass, which has no part in it, stops it, " + juce::String (peak.load(), 6));
        ask (*e, "instrumentTabs[0].click(); 1"); loop (700);
        ask (*e, "[...$('#list').querySelectorAll('button')].find(b => b.textContent.includes('Maiden')).click(); $('#play').click(); 1"); peak = 0; loop (3000);
        check (peak > .02f, "it starts again from the violin, peak " + juce::String (peak.load(), 3));
        // the concert view: the four in one picture, each moved by its own engine
        ask (*e, "setConcert(true); 1"); loop (2500);
        const auto view = ask (*e, "(() => { const now = performance.now(), four = concert.players(now), p = concert.places(), t = four?.map(x => x.t); return !four ? 'none' : [p.map(x => x.name).join(', '), t.every(Boolean) && Math.max(...t.map(x => x[TEL.time])) - Math.min(...t.map(x => x[TEL.time])) < .1 && new Set(t.map(x => x[TEL.bow])).size === 4, p.every((x, i) => x.x > 0 && x.x < 1 && (!i || x.x > p[i - 1].x + .1))].join(' | '); })()");
        check (view == "First violin, Second violin, Viola, Cello | true | true", "the concert view: " + view);
        check (picture (*e, dir.getChildFile ("concert.png")), "picture: " + dir.getChildFile ("concert.png").getFullPathName());
        // the reverb, for who plays alone: its slider is in the concert view of a solo, and its setting goes through a quartet unchanged
        const auto reverb = [&] { return p.getParameters()[8]->getCurrentValueAsText().getFloatValue(); }; const float first = reverb();
        const juce::String which ("[$('#reverb').hidden, $('#space').hidden, knobs[8].classList.contains('off')].join(' ')"); const auto shown4 = ask (*e, which);
        ask (*e, "[...$('#list').querySelectorAll('button')].find(b => b.textContent.includes('Chaconne')).click(); 1"); loop (700); const float solo = reverb(); const auto shown1 = ask (*e, which);
        ask (*e, "const i = $('#reverb input'); i.value = 20; i.oninput(); 1"); loop (700); const float moved20 = reverb();
        ask (*e, "[...$('#list').querySelectorAll('button')].find(b => b.textContent.includes('Maiden')).click(); 1"); loop (700);
        check (std::abs (first - 15) < .1f && std::abs (moved20 - 20) < .1f && std::abs (solo - 15) < .1f && std::abs (reverb() - 20) < .1f && shown4 == "true false true" && shown1 == "false true false", "the reverb: " + juce::String (first, 1) + " %, then " + juce::String (moved20, 1) + " from the concert view of a solo, kept by the quartet, " + juce::String (reverb(), 1) + "; hidden in the quartet, shown for a solo: " + shown4 + ", " + shown1);
        // the room around the four: its slider in the concert view, for a quartet only, is the last parameter
        auto* room = p.getParameters()[13]; const auto roomNow = [&] { return room->getCurrentValueAsText().getFloatValue(); }; const float room0 = roomNow();
        ask (*e, "const r = $('#space input'); r.value = 80; r.oninput(); 1"); loop (700); const float room1 = roomNow();
        room->setValueNotifyingHost (.3f); loop (700); const auto seen = ask (*e, "space.toFixed(3) * 1 + ' ' + $('#space input').value + ' ' + $('#space').hidden");
        ask (*e, "[...$('#list').querySelectorAll('button')].find(b => b.textContent.includes('Chaconne')).click(); 1"); loop (400); const auto alone1 = ask (*e, "String($('#space').hidden)");
        ask (*e, "[...$('#list').querySelectorAll('button')].find(b => b.textContent.includes('Maiden')).click(); 1"); loop (400);
        check (std::abs (room0 - 60) < 1e-4f && std::abs (room1 - 80) < 1e-4f && seen == "30 30 false" && alone1 == "true", "the space of the quartet: " + juce::String (room0, 6) + " %, " + juce::String (room1, 6) + " from the page, from the host: " + seen + ", hidden for a solo: " + alone1);
        // the volume of each player: a slider under it, in the concert view, and a parameter
        auto level = [&] (int i) { return p.getParameters()[14 + i]; }; auto slider = [&] (int i) { return "document.querySelectorAll('#players input')[" + juce::String (i) + "]"; };
        const auto levels = [&] { juce::StringArray a; for (int i = 0; i < 5; ++i) a.add (juce::String (level (i)->getCurrentValueAsText().getFloatValue(), 0)); return a.joinIntoString (" "); }; const auto level0 = levels();
        ask (*e, "{ const s = " + slider (2) + "; s.value = 40; s.oninput(); } 1"); loop (700); const auto level1 = levels();
        level (4)->setValueNotifyingHost (.2f); loop (700); const auto level2 = ask (*e, slider (1) + ".value + ' ' + " + slider (2) + ".value + ' ' + volumes.map(Math.round).join(' ')");
        ask (*e, slider (1) + ".ondblclick(); " + slider (2) + ".ondblclick(); 1"); loop (700);
        check (level0 == "100 100 100 100 100" && level1 == "100 40 100 100 100" && level2 == "30 40 100 40 100 100 30" && levels() == level0, "the volumes of the quartet: the viola at 40 % from the page, " + level1 + ", the second violin at 30 % from the host, " + level2 + ", and back, " + levels());
        ask (*e, "setConcert(false); 1"); loop (700); check (ask (*e, "String(concert.players(0)) + ' ' + (Stage === instrument.view)") == "undefined true", "and back to the instrument of the tab");
        ask (*e, "$('#stop').click(); 1"); loop (3500); peak = 0; loop (300); check (peak < .001f, "Stop stops the four, " + juce::String (peak.load(), 6));
        // the places, on one voice: the difference of level of dsp/stage.dsp, over what the instrument has itself
        juce::StringArray places; bool placed = true; double own = 0; const double want[] = { 0, 7.66, 2.37, -2.37, -7.66 };
        for (int seat = 0; seat <= 4; ++seat)
        {
            const auto file = dir.getChildFile ("seat.wav"); juce::MemoryBlock data; double sum[2] = {};
            CremonaProcessor::renderWav ({ { 0, CremonaProcessor::makeScore (m), seat } }, { 50, 55, 11, 5.6, 20, 85, 25, 30, 0, 75, 100 }, 0, 48000, 4, file);
            file.loadFileAsData (data); file.deleteFile(); const auto* d = static_cast<const char*> (data.getData());
            for (size_t i = 44 + 6 * 24000; i + 6 <= data.getSize(); i += 3) { const double x = juce::ByteOrder::littleEndian24Bit (d + i); sum[(i - 44) / 3 % 2] += x * x; }
            const double db = 10 * std::log10 (sum[0] / sum[1]); if (seat == 0) own = db; else { placed = placed && std::abs (db - own - want[seat]) < .1; places.add (juce::String (db - own, 2)); }
        }
        check (placed, "the four places, from left to right: " + places.joinIntoString (", ") + " dB");
        const auto four = juce::JSON::parse (ask (*e, "JSON.stringify(voices().map(plain))"));
        std::vector<CremonaProcessor::Part> parts; for (auto& v : *four.getArray()) parts.push_back ({ int (v["player"]), CremonaProcessor::makeScore (v), int (v["seat"]) });
        // the volume of a player in the file: half of it at 50 %, nothing at 0
        double power[3] = {}; const double percent[] = { 100, 50, 0 };
        for (int i = 0; i < 3; ++i)
        {
            const auto file = dir.getChildFile ("volume.wav"); juce::MemoryBlock data; auto one = parts[0]; one.volume = percent[i];
            CremonaProcessor::renderWav ({ one }, { 50, 55, 11, 5.6, 20, 85, 25, 30, 0, 75, 100 }, 50, 48000, 4, file);
            file.loadFileAsData (data); file.deleteFile(); const auto* d = static_cast<const char*> (data.getData());
            for (size_t k = 44 + 6 * 24000; k + 3 <= data.getSize(); k += 3) { const double x = juce::ByteOrder::littleEndian24Bit (d + k); power[i] += x * x; }
        }
        check (std::abs (10 * std::log10 (power[0] / power[1]) - 6.02) < .05 && power[2] == 0, "a player at 50 % in the file: " + juce::String (10 * std::log10 (power[1] / power[0]), 2) + " dB, at 0: " + juce::String (power[2], 0));
        // the same commands with the places and without: other samples in the quartet, the same ones, bit for bit, in what is played alone after it
        // (without Reverb, which a quartet turns down)
        std::vector<juce::AudioBuffer<float>> heard[2];
        for (int seats = 0; seats < 2; ++seats)
        {
            CremonaProcessor r; r.setPlayConfigDetails (0, 2, 48000, 512); r.prepareToPlay (48000, 512);
            r.setKnob (8, 0); if (seats == 1) r.setVolume (0, 30);   // of the violin, which then plays alone: as it is
            auto record = [&] (int blocks) { juce::AudioBuffer<float> all (2, blocks * 512), b (2, 512); juce::MidiBuffer none; for (int i = 0; i < blocks; ++i) { r.processBlock (b, none); for (int c = 0; c < 2; ++c) all.copyFrom (c, i * 512, b, c, 0, 512); } heard[seats].push_back (all); };
            auto now = parts; if (seats == 0) for (auto& v : now) v.seat = 0;
            r.loadTogether (now); play (r, 100); record (200);
            play (r, 8, { M::noteOn (1, 69, juce::uint8 (100)) }); record (100);   // a key stops the quartet, whose strings still ring
            r.loadTogether (now); play (r, 300); r.load (parts[0].score); play (r, 8); record (200);
        }
        juce::StringArray apart; float loud = 1;
        for (size_t k = 0; k < 3; ++k)
        {
            float d = 0, m = 0; auto& x = heard[0][k]; auto& y = heard[1][k];
            for (int c = 0; c < 2; ++c) for (int i = 0; i < x.getNumSamples(); ++i) { d = std::max (d, std::abs (x.getSample (c, i) - y.getSample (c, i))); m = std::max (m, std::abs (y.getSample (c, i))); }
            apart.add (juce::String (d, 9)); loud = std::min (loud, m);
        }
        check (apart[0].getFloatValue() > .01f && loud > .01f && apart[1].getFloatValue() == 0 && apart[2].getFloatValue() == 0, "with the places and without: " + apart[0] + " apart in the quartet, then " + apart[1] + " for a key and " + apart[2] + " for a solo piece");
        // one room at a time: the parameter Reverb changes nothing in a quartet, and comes back for the key that follows
        std::vector<juce::AudioBuffer<float>> halls[2];
        for (int k = 0; k < 2; ++k)
        {
            CremonaProcessor r; r.setPlayConfigDetails (0, 2, 48000, 512); r.prepareToPlay (48000, 512); r.setKnob (8, k == 0 ? 12 : .02);
            auto record = [&] (int blocks) { juce::AudioBuffer<float> all (2, blocks * 512), b (2, 512); juce::MidiBuffer none; for (int i = 0; i < blocks; ++i) { r.processBlock (b, none); for (int c = 0; c < 2; ++c) all.copyFrom (c, i * 512, b, c, 0, 512); } halls[k].push_back (all); };
            r.loadTogether (parts); record (400); play (r, 8, { M::noteOn (1, 69, juce::uint8 (100)) }); record (100);
            check (std::abs (r.getParameters()[8]->getCurrentValueAsText().getFloatValue() - (k == 0 ? 12 : 0)) < .1f, "the parameter Reverb keeps its value, " + r.getParameters()[8]->getCurrentValueAsText());
        }
        float four12 = 0, key12 = 0, sound = 0;
        for (int c = 0; c < 2; ++c) for (size_t k = 0; k < 2; ++k) for (int i = 0; i < halls[0][k].getNumSamples(); ++i)
        { const float d = std::abs (halls[0][k].getSample (c, i) - halls[1][k].getSample (c, i)); (k == 0 ? four12 : key12) = std::max (k == 0 ? four12 : key12, d); if (k == 0) sound = std::max (sound, std::abs (halls[0][k].getSample (c, i))); }
        check (sound > .01f && four12 == 0 && key12 > .001f, "one room at a time: Reverb changes the quartet by " + juce::String (four12, 9) + ", the key after it by " + juce::String (key12, 4));
        const auto both = dir.getChildFile ("quartet.wav");
        check (CremonaProcessor::renderWav (parts, { 50, 55, 11, 5.6, 20, 85, 25, 30, 0, 75, 100 }, 50, 48000, 40, both) && both.getSize() == 44 + 6 * juce::int64 (40 * 48000), "Export WAV of the quartet, 40 s: " + both.getFullPathName());
        std::cout << "      " << ask (*e, "String(typed)") << " events of a user ignored" << std::endl;
        const auto errors = ask (*e, "errors.join(' | ')"); check (errors.isEmpty(), "no error in the page " + errors);
        running = false; audio.join(); e.reset(); loop (100);
    }
    std::cout << (failures ? juce::String (failures) + " failed" : juce::String ("all passed")) << std::endl;
    return failures ? 1 : 0;
}
