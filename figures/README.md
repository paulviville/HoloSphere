# Figures

Two kinds, both regenerated, never edited by hand:

- **Diagrams** (SVG): `node figures/diagrams/geometry.mjs` → `figures/out/fig-*.svg`. Same formulas as `src/HoloSphere.js`.
- **Captures** (PNG): each preset `figures/<id>.json` is rendered by the app (`src/figures/figureMode.js`, same mechanism as HoloCube). Serve with saving enabled, open the preset, press **P** (or `holoSphereApp.figure.capture()`):

```
node tools/serve.mjs HoloSphere 8100 --save
```
http://localhost:8100/?figure=fig-overview-3d

Without `--save` the PNG is downloaded. Frames come from the local frame source; images are deterministic for a given preset, browser and GPU.

| id | Kind | Paper | Shows |
|---|---|---|---|
| `fig-spaces` | diagram | §2 | Local, model and remote spaces; Tl (position + radius), Tr (position + rotation + radius) and the six conversions |
| `fig-tangent-quad` | diagram | §3 | Side cross-section: tangent quad, cone, tangent circle; α, H, h, L − 1, L − 1/L |
| `fig-states` | diagram | §3 | Quad and off-axis frustum in the out (L = 2.5), threshold (√2), near (1.2) and in (0.6) states |
| `fig-overview-3d` | capture | §3 | Third person: one eye's quad, tangent cone and circle, quad-camera frustum (L ≈ 3.4) |
| `fig-kept-region` | diagram | §4.1 | Region kept by the filter in the out / near / in states; gap hatched |
| `fig-gap-content` | capture | §4.2 | Gap debug stage: texels kept outside the sphere tinted orange (L = 3, viewport radius 0.8) |
| (benchmark) | plot | §4.2 | `docs/benchmarks/gap-volume.svg` |
| `fig-stage-raw` / `-filtered` / `-embedded` / `-positions` | capture | §4 | Pipeline stages, with a local probe sphere crossing the mask |
| `fig-latency-reference` / `-stale` | capture | §4.4 | Same viewpoint; frame rendered for it vs for a viewpoint 35° away (stays on its own quad) |

Pipeline stages: `src/render/stages.js` (GUI, keys 1–5; stage 5 *gap* was added for `fig-gap-content`).
