# Cremona

A physically modelled solo violin in one HTML file. It uses no samples, no libraries and no build step.

**Play it: https://georgi.github.io/violin/** (desktop Chrome)

- Four strings as digital waveguides with stick-slip bow friction, in an AudioWorklet
- A modal violin body, a WebGL 2 view of the instrument, WAV export and video recording
- Play with the computer keys, a MIDI keyboard, the on-screen piano, or bow by hand with the mouse

To run it locally, serve the folder and open it: `python3 -m http.server`

## Credits

- The performance gestures (finger position, bow speed, contact point, bow force) were measured from a solo violin track of the [URMP data set](https://labsites.rochester.edu/air/projects/URMP.html), University of Rochester. The page contains control curves and no recorded audio.
- The notes of the Bach, Paganini and Vivaldi pieces were checked against editions of the [Mutopia Project](https://www.mutopiaproject.org/).
