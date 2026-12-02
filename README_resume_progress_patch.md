# MatildaTracks — resume rating patch

This patch adds a persistent in-progress rating session per playlist.

- Use **Выйти** in the top-left corner of the rating screen to save the current slider values and exit to the playlist page.
- The playlist action changes to **Продолжить оценивание** when a saved session exists.
- Continuing restores the saved track order, current position, current draft values, and the per-criterion extended (Pink) slider mode.
- Slider changes are written to localStorage as a draft while a rating session is active.
- Newly added playlist tracks are appended to a saved queue when a paused session is resumed.
- On the final track, the saved session is removed.

Storage key: `matildaTracksRatingSessionsV1`.

Files included in the patch: `index.html`, `script.js`, `style.css`.
