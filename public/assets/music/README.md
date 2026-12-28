# Your own soundtrack

Put a music file you have the right to use here as `theme.ogg` (or `theme.mp3`). It plays in the background on
the menu, in fights and in cutscenes instead of the synth taiko. No file is shipped, and this folder is git-ignored.

To use only the best part, add `theme.json` with start and end times in seconds:

    { "fight": [0, 0], "scene": [62, 95] }

`[0, 0]` (or no file) loops the whole track.

Do not publish a build containing music you have no licence for.
