MatildaTracks retake progress fix

Replace index.html and script.js in your existing MatildaTracks folder.
No playlists, tracks, audio, covers, lyrics, or user ratings are included.

When a playlist has an unfinished rating session, its button says "Продолжить".
When there is no unfinished session but the playlist has existing ratings, opening
rating asks whether to re-rate every track or rate only tracks without ratings.
A full retake keeps previous values on sliders but its progress starts at 0% and
increases as tracks are confirmed. The selected session and its completed track
IDs are saved in localStorage, so Continue restores the same progress.
