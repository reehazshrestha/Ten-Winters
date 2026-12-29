# Your own soundtrack

Put a music file you have the right to use here as `theme.ogg` (or `theme.mp3`). It plays in the background on
the menu, in fights and in cutscenes instead of the synth taiko. No file is shipped, and this folder is git-ignored.

The song plays on without restarting between fights and cutscenes. To use only part of it, add `theme.json`
with start and end times in seconds (the section in use when the song first starts is the one it loops):

    { "fight": [62, 95] }

Do not publish a build containing music you have no licence for.
