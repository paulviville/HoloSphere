# Benchmarks

Regenerate the plots and the smoothness summary: `node docs/benchmarks/plot.mjs` (from `HoloSphere/`).

## Filter gap volume vs eye distance

`node docs/benchmarks/gap-volume.mjs > docs/benchmarks/gap-volume.json`

The filter keeps texels inside the sphere **and** (eye outside) inside the tangent cone in front of the tangent circle's plane. Between the quad and that plane, the kept region extends outside the sphere: remote content there is shown although it is not in the sphere (needed so that content of the sphere is not cut when seen through the quad).

Eye on an axis at distance L (sphere radii), quad tangent at the front pole:

gap = π (L − 1)² / (3 L (L + 1)) radius³  =  (L − 1)² / (4 L (L + 1)) of the sphere's volume → 25 % far away.

Depth of the gap at the rim (quad to tangent plane, along the axis): 1 − 1/L radius.

| L | 1.1 | √2 | 2 | 3 | 4 | 5 | 10 | 50 |
|---|---|---|---|---|---|---|---|---|
| gap (% of the sphere) | 0.11 | 1.26 | 4.17 | 8.33 | 11.25 | 13.33 | 18.41 | 23.54 |
| depth at the rim (radius) | 0.09 | 0.29 | 0.50 | 0.67 | 0.75 | 0.80 | 0.90 | 0.98 |

Checked against Monte Carlo sampling with the shader's keep test (2 M samples per L): within 0.03 % of the sphere's volume. The near state (1 ≤ L < √2) uses the same cone with a quad on the camera; the values there apply when looking at the centre.

![gap volume](gap-volume.svg)

## Smoothness of the state transitions

Eye moving straight into the sphere from L = 3 to L = 0.4 in steps of 0.01 radius (261 frames per sweep), local frames (`frameSize` 2048), canvas 960×540, display radius 0.5 m, Venice mask. Two sweeps: looking at the centre, and yawed 25° off-centre. Per step: mean absolute RGB change between consecutive frames (/255), share of pixels changed by more than 96 (sum of channels), frame time, hologram coverage. Data: `smoothness.json`.

**Jump index** = change at a step / median change of the 3 steps before and after (1 = no discontinuity).

| Sweep | jump at √2 (out → near) | jump at 1 (near → in) | max elsewhere (L ≥ 0.5) | frame ms (median / max) |
|---|---|---|---|---|
| looking at the centre | 1.008 | 1.005 | 1.102 | 10.6 / 17.8 |
| looking 25° off-centre | 1.024 | 1.009 | 1.033 | 10.4 / 16.2 |

No visible jump at either threshold. Coverage is continuous across L = 1 (centre sweep: 72.4 → 73.1 → 73.9 %). Below L ≈ 0.46 the eye passes through the mask itself (large changes, not a transition effect).

![smoothness](smoothness.svg)

**Bug found and fixed by this sweep.** The first run showed a blank hologram at L = 1.01–1.00 (change 138, then 0, then 142): the near-state quad, clamped to 0.01 radius (5 mm here), was in front of the local camera's near plane (10 mm) and clipped away; the in-state quad then jumped to 0.1 radius. Now both use a minimum distance of 1.5 × the eye camera's near plane, and meet at L = 1 (`HoloSphere.quadCamera`). The numbers above are after the fix.

**Not measured here.** Texel density changes at √2: the tangent quad spans 90° from the eye, the view quad ≈ 56° (1.15 × a 50° field of view), so the frame's texels are ≈ 1.6× denser just inside the near state. It does not show at this canvas size; it may in a headset.

## Texel size against eye distance

`node docs/benchmarks/texel-size.mjs > docs/benchmarks/texel-size.json`, then `plot.mjs`.

This is computed, not timed. The frame resolution is fixed (1024² here; the app uses 2048², which halves
every value). The quad (`HoloSphere.quadCamera`) shrinks as the eye moves in, so each texel covers less
of the content. Setup: display radius 0.5 m; the eye is a 50° camera looking at the centre.

| L (radii) | state | texel on the quad = front surface (mm) | texel at the centre plane (mm) |
|---|---|---|---|
| 6 | out | 0.83 | 0.99 |
| 3 | out | 0.69 | 1.04 |
| 2 | out | 0.56 | 1.13 |
| 1.42 | out | 0.41 | 1.38 |
| 1.4 | near | 0.21 | 0.73 |
| 1 | near | 0.016 | 0.52 |
| 0.5 | in | 0.016 | 0.26 |

- **Front surface:** outside, the tangent quad touches the sphere's front surface, so its texel is also
  the texel on that surface.
- **The jump at √2:** the quad switches from the tangent quad (90° from the eye) to the eye camera's
  view (1.15 × 50° ≈ 56°), and texels halve.
- **Inside:** the quad stays just past the camera's near plane (0.03 radius), so its own texel stays
  constant while the content gets closer.

![texel size](texel-size.svg)
