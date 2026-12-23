# Changes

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
- The port is under the MIT license. The original model and page are the work of the
  author of georgi/violin, whose repository has no license file.
