# HoloSphere slides

reveal.js deck (20 slides) following the article draft (`docs/paper/holosphere.md`), with live three.js canvases running the real implementation (`../src/`). Static files only, no build step. Same setup as HoloCube's deck: `reveal-three.js` and `theme.css` are copies.

## Launch

- Any static server from `HoloSphere/`, e.g. `node ../tools/serve.mjs . 8100`, then http://localhost:8100/slides/ — or VS Code Live Server on `slides/index.html`.
- `index.html` cannot be opened from the file system (ES modules need http). reveal.js comes from jsDelivr (pinned 5.1.0): an internet connection is needed.

Keys: arrows / space, **S** speaker notes, **O** overview, **F** fullscreen.

## Live canvases

| Module | Slides | Shows | Driven by |
|---|---|---|---|
| `holosphere-live.js` | 0, 2, 11, 19 | Local scene + display + mask, full pipeline (eye = view camera); slide 11: three moving local spheres for occlusion | options; fragments `stage`; drag on slide 2 |
| `quad-follow.js` | 3 | Eye circling the sphere: tangent quad, cone, frustum (geometry only) | distance and height sliders |
| `states.js` | 5 | Eye walking into the sphere: third person (cone, quad, frustum) and the eye's view, with the state | distance slider, play / pause |
| `local-view.js` + `remote-view.js` | 13, 14, 15 | Annotations (zoom ×2), collaboration (two users, one remote view), live demo (picking, Shift+click, display radius, zoom, pan, stage) | fragments, sliders, buttons |

`scenes/common.js`: remote scene (loaded once), shared groups (one HoloSphere, annotations and eyes per group), `SphereView` (local view running the pipeline), `RemoteView`, `FrustumLines`. Slide numbers are reveal's (from 0, as in the URL). Frames come from the in-process frame source, not the WebRTC renderer.

Other slides use the figures (`../figures/out/`) and benchmark plots (`../docs/benchmarks/`).

## To fill

Authors, affiliation, event, logo (slide 0); repository link, contact, acknowledgements (last slide).
