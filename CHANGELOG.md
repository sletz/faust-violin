# Changes

## 0.6.1

- **License**: the port is under the GNU Affero General Public License, version 3
  (AGPL-3.0-only), and no longer the MIT license. It derives from georgi/violin,
  whose author chose the AGPL-3.0 on 23 December 2026. The notice of the MIT
  license in 0.5.0 and 0.6.0 is replaced. `NOTICE` says who wrote what, and the
  page and the plugin name the license beside their version.
- The instruments, the page and the plugin are otherwise those of 0.6.0.

To know before installing, as for 0.6.0:

- macOS: the plugins are not notarized. Run
  `xattr -dr com.apple.quarantine "Faust Cremona"` on the unpacked folder, then
  copy the AU into `~/Library/Audio/Plug-Ins/Components` and the VST3 into
  `~/Library/Audio/Plug-Ins/VST3`.
- Windows and Linux: the plugin is built, but nobody has tried it yet. The editor
  needs the WebView2 runtime on Windows, WebKitGTK on Linux.

## 0.6.0

- **A volume for each player of a quartet**, from 0 to 150 %: a slider under each
  instrument in the concert view, which shows when the mouse is there, and a
  double click for 100 %. *Export WAV* follows them. A player alone is heard as
  before.
- **One room at a time**: a quartet is heard in *Space* alone, which starts at 60 %
  instead of 50. *Reverb*, the hall of the original, is for who plays alone, and
  its slider and knob step aside for a quartet. There is as much room as before,
  and the players are no longer each in a small hall inside the common one.
- **Two fugues of Bach** from *The Well-Tempered Clavier*, Book I, for violin,
  viola, cello and bass, which makes twelve quartets: the *Fugue in C minor*
  (BWV 847), whose three voices are joined by the bass for the last theme, and the
  *Fugue in G minor* (BWV 861), in four voices, one for each player.
- **Plugin**: the volumes are five new parameters for the host, *Quartet violin
  volume* to *Quartet second violin volume*. They come after those of 0.5.0, and a
  project saved with 0.5.0 opens with the five at 100 %.
- **The version** is shown under the title, in the page and in the plugin.
- **Library**: `quartetStage_ui` has a control `volume<p>` for each player. The
  sound of the four instruments has not changed.

To know before installing, as for 0.5.0:

- macOS: the plugins are not notarized. Run
  `xattr -dr com.apple.quarantine "Faust Cremona"` on the unpacked folder, then
  copy the AU into `~/Library/Audio/Plug-Ins/Components` and the VST3 into
  `~/Library/Audio/Plug-Ins/VST3`.
- Windows and Linux: the plugin is built, but nobody has tried it yet. The editor
  needs the WebView2 runtime on Windows, WebKitGTK on Linux.

## 0.5.0

The first release.

- **Four instruments from one physical model**: the violin of
  [georgi/violin](https://github.com/georgi/violin) ported to Faust, and a
  viola, a cello and a double bass made from it. The constants of these three
  are estimates, not measurements.
- **A Faust library**, `dsp/bowedstrings.lib`: the instruments, their player and
  their parts, documented and tested. The strings and the player need faust-rs.
- **A plugin**, *Faust Cremona*: AU, VST3 and application for macOS, VST3 and
  application for Windows and Linux.
- **A web page**, <https://sletz.github.io/faust-violin/web/>: the same
  instruments in the browser.
- **String quartets**, with the players placed in the stereo image and in a room.
  The *Air* and *Contrapunctus I* follow the gestures measured on recordings.

To know before installing:

- macOS: the plugins are not notarized. Run
  `xattr -dr com.apple.quarantine "Faust Cremona"` on the unpacked folder, then
  copy the AU into `~/Library/Audio/Plug-Ins/Components` and the VST3 into
  `~/Library/Audio/Plug-Ins/VST3`.
- Windows and Linux: the plugin is built, but nobody has tried it yet. The editor
  needs the WebView2 runtime on Windows, WebKitGTK on Linux.
- The port was released under the MIT license, and the original, by the author of
  georgi/violin, had none at the time. This has changed since: see *License* above.
