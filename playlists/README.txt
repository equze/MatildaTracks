Edit playlists.json to add, rename, or remove playlists.
The pfp value is a filename inside this folder; it may be empty.
The tracks value is a comma-separated list of numeric track IDs with no spaces.
The random value controls the order during playlist rating:
  0 = keep the order written in tracks
  1 = shuffle the tracks once when rating starts
Example: "tracks": "1,43,34,3,7", "random": 1
A track can appear in different playlists. Do not repeat an ID inside one playlist.
