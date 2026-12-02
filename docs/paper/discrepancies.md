# Draft (Test-HoloSphere) → rework

Status: **decided** (with the author), **fixed**, **changed**, **open**.

| # | Draft | Rework | Status |
|---|---|---|---|
| 1 | Three states out / near / in; near detected by comparing the quad's top and bottom directions | Same states; near ⇔ 1 ≤ L < √2 (the same test in closed form) | decided (keep entering the sphere) |
| 2 | Filtering in near / in states used the cone values left from the last "out" frame | in: sphere only; near: cone recomputed from the eye (cos α = √(1 − 1/L²), height L − 1/L) | decided |
| 3 | Only the viewport transform was editable (GUI translate / rotate / scale); display fixed at the origin, radius 1 | Display: position + radius. Viewport: position + rotation + radius | decided |
| 4 | Quad up = world up (undefined above / below the poles) | Fallback axis at the poles | decided |
| 5 | Remote colour × 2 | Colour-space conversion (as HoloCube) | fixed |
| 6 | Picking: picking buffer read under the mouse pixel | Ray + beam picking (HoloCube), works with the VR controller | decided |
| 7 | Two pop-up windows (remote camera view, free remote camera) and a third-person mode | In-page remote inset; third-person mode freezes the eye; helpers toggle | decided |
| 8 | Filter and depth used the current matrices / eye | Quad placed and texels unprojected with the frame's own camera; cone from the frame's eye | fixed (late frames stay consistent) |
| 9 | Point-cloud prototypes (`pointMaterial`, `createPointsView`, saved clouds) | Left out | decided (future work) |
| 10 | No WebXR | WebXR: one quad per eye (layers), controller ray, thumbstick radii, squeeze pan | changed |
| 11 | Near-state quad at the distance of the sphere surface along the camera axis | Same, but never closer than 1.5 × the eye camera's near plane (the 0.01-radius clamp put the quad in front of the near plane: blank hologram at L ≈ 1, found by the smoothness sweep). Off-axis views can still cut a sliver of the sphere in front of the quad | fixed (clipping); sliver open — acceptable? |
| 12 | Torus knot and 10 m box in the remote scene | Mask only | decided |
| 13 | In-state quad at 0.1 radius from the eye (jump from the near state's ~0 at L = 1) | At the near-plane minimum, like the near quad at L = 1: no jump | fixed |
