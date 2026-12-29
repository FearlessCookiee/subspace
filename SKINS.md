# Make your own skin

A skin is a folder in `skins/` with pictures and one `skin.json`. No code. The Self, The Shadow and the agents keep working the same; only the look changes.

```
skins/
  my-office/
    skin.json
    room1.jpg      16:9, e.g. 1600×900
    room2.jpg
    self.png       transparent figure of The Self (optional)
```

## skin.json
```json
{
  "name": "My office",
  "about": "One line about the look.",
  "rooms": [
    {"id": "boss",  "title": "The Self's room", "image": "room1.jpg"},
    {"id": "team",  "title": "Team room",       "image": "room2.jpg"}
  ],
  "self":   {"room": "boss", "x": 30, "y": 62, "sprite": "self.png", "height": 34},
  "abyss":  {"room": "boss", "x": 14, "y": 30},
  "seats": [
    {"room": "team", "x": 20, "y": 70},
    {"room": "team", "x": 45, "y": 55}
  ]
}
```
- `x`, `y` are percent of the room picture (0–100) — where the feet of a resident stand.
- Agents take seats in the order they were connected. More agents than seats → the rest are shown as a list under the rooms.
- `abyss` is where the red counter of the Letter to the Abyss glows.
- `"list": true` and no rooms = a list-only skin.

## Steps
1. Copy `skins/subspace` to `skins/my-office`.
2. Put your pictures in, change `skin.json`.
3. Restart (`docker compose restart`) and pick the skin in the top bar.

Tip: open the room, hover a point and read its percent position with your browser's dev tools, or just try numbers.
