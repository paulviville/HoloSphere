# HoloSphere slides

reveal.js deck (16 slides) following the article draft (`docs/paper/holosphere.md`), with live three.js canvases running the real implementation (`../src/`). Static files only, no build step. Same setup as HoloCube's deck: `reveal-three.js` and `theme.css` are copies.

## Launch

- Any static server from `HoloSphere/`, e.g. `node ../tools/serve.mjs . 8100`, then http://localhost:8100/slides/ — or VS Code Live Server on `slides/index.html`.
- `index.html` cannot be opened from the file system (ES modules need http). reveal.js comes from jsDelivr (pinned 5.1.0): an internet connection is needed.

Keys: arrows / space, **S** speaker notes, **O** overview, **F** fullscreen.

## Live canvases

| Module | Slides | Shows | Driven by |
|---|---|---|---|
| `holosphere-live.js` | 1, 3, 11, 16 | Local scene + display + mask, full pipeline (eye = view camera) | options; fragments `stage` (slide 11); drag on slide 3 |
| `states.js` | 5 | Eye walking into the sphere: third person (cone, quad, frustum) and the eye's view, with the state | distance slider, play / pause |

`scenes/common.js`: remote scene (loaded once), `SphereView` (local view running the pipeline), `FrustumLines`. Frames come from the in-process frame source, not the WebRTC renderer.

Other slides use the figures (`../figures/out/`) and benchmark plots (`../docs/benchmarks/`).

## To fill

Authors, affiliation, event, logo (slide 1); repository link, contact, acknowledgements (slide 16).
