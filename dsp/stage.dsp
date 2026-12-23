declare name "Cremona Stage";
declare description "The places of the players of a quartet in the stereo image, from left to right";
declare license "AGPL-3.0-only";
declare version "0.6.1";
// Not in the original, which has one player. Used by the page (web/cremona-processor.js), its Export WAV and the plugin.
//
// Five stereo inputs, the players in the order of the hosts: violin, viola, cello, bass, second violin. seat<p> is the place of player p: 0, none,
// and the player goes through unchanged, bit for bit (a solo piece, the keyboard), or 1 to 4, from left to right. volume<p>, in %, is
// how much of the player is heard: 100 leaves it unchanged, and the hosts give 100 to who plays alone. quartetStage in dsp/bowedstrings.lib has the rest:
// the places, the room and its amount, space.
bw = library("bowedstrings.lib");
process = bw.quartetStage_ui(5);
