# Pixel bunny run frames (git-baked)

The on-the-spot run cycle lives in **`js/art/bunny-run-frames.js`** (5 frames, ~280ms each).

## Where to look (in order)

1. **`js/art/bunny-run-frames.js`** — canonical source for clones and other machines  
   - Exports: `BUNNY_RUN_FRAMES`, `BUNNY_RUN_FRAME_1` … `BUNNY_RUN_FRAME_5`, `BUNNY_RUN_FRAME_MS`, `BUNNY_RUN_BUILD`
2. **`.bunny-export.json`** — same meshes as JSON (used by `node scripts/emit-bunny-run-frames.mjs`)
3. **`js/bunny-mesh-source.js`** — `loadBunnyFrames()`; prefers the file above unless `?draw=1` or `localStorage.bunny-prefer-draw === "1"`
4. **Browser-only (this machine):** `localStorage` key `bunny-draw-frames` on `bunny-draw.html` (20×20 grids)

## Pages

| URL | Role |
|-----|------|
| `bunny.html` | Preview + export (GIF, sheet, WebM, **Frames .js**) |
| `bunny-draw.html` | Multi-frame editor, ghost overlay, cycle order |
| `bunny-game.html` | Runner using the same cycle via `loadBunnyRunCycle()` |

## Mesh format

- Rows of strings per frame; `0` = empty, `1` = black, `2` = eye
- Frames are trimmed from the 20×20 board, then aligned in `js/art/bunny-frames.js` → `buildRunFrames()`

## Re-export after editing

```bash
# From Cursor Simple Browser storage (macOS default profile path in script)
node scripts/extract-bunny-frames.mjs http://127.0.0.1:8766

# Or from .bunny-export.json
node scripts/emit-bunny-run-frames.mjs
```

Then commit `js/art/bunny-run-frames.js` and `.bunny-export.json`.

## Prompt for another Cursor agent

Copy this into a new chat in the same repo:

```
Find and use the pixel bunny run animation (5 frames, on-the-spot run cycle).

Canonical data: js/art/bunny-run-frames.js
- BUNNY_RUN_FRAMES (array of 5 meshes)
- BUNNY_RUN_FRAME_MS (280)
Backup JSON: .bunny-export.json

Loader: js/bunny-mesh-source.js → loadBunnyFrames() prefers bunny-run-frames.js unless ?draw=1.
Animation: js/art/bunny-frames.js buildRunFrames(), loop in js/bunny-page.js.

Preview at bunny.html (python3 -m http.server 8766). Editor at bunny-draw.html.
Mesh: rows of "0"/"1"/"2" strings. Do not regenerate procedural leg frames — use the committed meshes.

If preview shows 1 frame or wrong pose, check that bunny-run-frames.js has 5 exports and is imported in bunny-mesh-source.js.
```
