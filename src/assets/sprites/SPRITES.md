# Sprite slots

Drop a PNG named exactly `<slot>.png` (lowercase) into this folder to replace a slot's placeholder. No code change is needed; restart `npm run dev` if the file is new. Any other file name fails `npm test` ("every file in src/assets/sprites belongs to a slot") and is listed as unmatched in the dev console.

Size is the on-screen display size in logical pixels (the game is 960×540). Supply art at that size or 2× it, with the same aspect ratio. Anchor is the origin as a fraction of width/height; for floating things the anchor's y is the waterline.

| Slot | Purpose | Size (w×h) | Anchor (x, y) | Frames | Real art |
|---|---|---|---|---|---|
| `buoy` | Hero: the yellow LIDAR buoy | 86×88 | 0.5, 0.84 | — | yes (v2) |
| `drone` | Air enemies: scout, darter, gunner, bomber | 64×38 | 0.5, 0.5 | — | yes (v2) |
| `tug` | Surface enemy: rogue work tug | 64×65 | 0.5, 0.72 | — | yes (v2) |
| `patrol` | Surface enemy: patrol vessel | 128×52 | 0.5, 0.69 | — | yes (v2) |
| `squatter` | Boss L1: THE SQUATTER | 120×212 | 0.5, 0.92 | — | yes (v2) |
| `goliath` | Boss L2: GOLIATH-056 | 96×86 | 0.5, 0.81 | — | yes (v2) |

Later phases add slots (mines, pickups, Boss 3, effects). Keep this table in sync with `src/game/assets/manifest.ts`.
