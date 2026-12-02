# HoloSphere — architecture

Static web page, no build step. three.js **r169**, vendored in `three/` (with `DRACOLoader` and the Draco decoder for the mask). `WebGLRenderer` (WebGL2, `ShaderMaterial`), lil-gui. Same structure as HoloCube; files marked *(HoloCube)* are copies of the HoloCube rework.

## Modules

| File | Role |
|---|---|
| `main.js` | Bootstrap: renderer, local scene (grid, decorative pedestal), camera, wiring, frame loop. Exposes `window.holoSphereApp`. |
| `src/HoloSphere.js` | Coordinate framework: Tl (display: position, radius), Tr (viewport: position, rotation, radius), conversions, eye state (out / near / in), tangent cone, quads and their off-axis cameras (`quadCamera`, `offAxisCamera`). No rendering. |
| `src/HoloSphereDisplay.js` | Per-eye visible objects: translucent sphere (inside-out when the viewer is in), the quad (placed from the frame's own camera), debug helpers (tangent circle, cone, quad outline, frame eye). Feeds the materials. |
| `src/materials/reconstruct.glsl.js` | Shared GLSL: texel → model → local reconstruction, spherical filter `keepTexel`, local depth. |
| `src/materials/QuadMaterial.js` | Display shader: spherical filtering + depth-correct compositing; stages raw / filtered / embedded / positions. |
| `src/materials/PickingMaterial.js` | World-position buffer for picking, with the spherical filter. |
| `src/Picker.js` *(HoloCube)* | Renders the picking buffer, reads it back, returns the hit closest to the ray origin. |
| `src/SpatialAnnotations.js` *(HoloCube)* | Markers stored in remote space, shown when inside the sphere. |
| `src/frames/FaceFrame.js`, `LocalFrameSource.js`, `RemoteFrameSource.js`, `frameDecoder.worker.js` *(HoloCube)* | One frame per eye (with the camera it was rendered with); in-process or WebRTC frame sources. |
| `src/remote/protocol.js`, `peer.js` *(HoloCube)* | Wire protocol (request carries `displayType` = sphere) and WebRTC set-up. Keep in sync with HoloCube's copy (the renderer imports HoloCube's). |
| `src/scene/remoteScene.js` | Remote content: the Venice mask (Draco glTF), placed as in the draft. |
| `src/debug/RemoteInset.js` | Desktop inset: the remote scene, the viewport sphere, the eye's frustum and annotations (replaces the draft's pop-up windows). |
| `src/input/gui.js` | lil-gui panel and shared `params`. |
| `src/input/desktop.js` *(HoloCube)* | OrbitControls, mouse ray, Shift+click / Space annotation. |
| `src/input/xr.js` | XR controller 0: ray, trigger, thumbstick (radii), squeeze (pan). |
| `src/render/stages.js` *(HoloCube)* | Pipeline stages for the GUI, keys 1–4 and figures. |

## Frame loop (`main.js › animate`)

1. For each eye (both in XR, the camera on desktop, the frozen eye in third person): `holoSphere.quadCamera(eyeCamera)` → state, quad corners, off-axis camera (remote space).
2. `frameSource.request(frame, quadCamera, frameId)`.
3. `display.update(viewer)`: quad from the frame's camera (near-plane corners, remote → model → local), filter uniforms from the frame's eye (cone in model space), sphere side from the viewer.
4. Picking with the desktop or controller ray, annotations.
5. Render the local scene; on desktop, the remote-view inset.

XR is disabled while rendering frames and picking; the XR framebuffer is restored before the final render. In XR each eye sees only its own quad (layers 1 and 2).

## States and quads (model space, sphere radius 1, eye at distance L from the centre)

| State | When | Quad | Camera far plane | Filter |
|---|---|---|---|---|
| out | L ≥ √2 | tangent at the point nearest the eye, half-size h = H(L−1)/(L−1/L), H = √(1−1/L²) | back of the sphere (L + 1) | sphere ∪ tangent cone in front of the tangent plane |
| near | 1 ≤ L < √2 | eye camera's view × 1.15, at distance max(L − 1, d_min) | L + 1 | same, cone recomputed for the eye |
| in | L < 1 | eye camera's view × 1.15, at d_min | L + 1 | sphere only |

d_min = 1.5 × the eye camera's near plane (in sphere radii): closer, the local render would clip the quad. The near and in quads meet at L = 1, so the transition is continuous ([benchmarks](benchmarks/README.md)).

√2 is where the tangent quad spans 90° seen from the eye (the draft's "near" test in closed form). The quad's up vector follows world up, with a fallback axis when the eye is above or below a pole.

## Scene graph

```
scene
├─ GridHelper, HemisphereLight, pedestal (fixed decor)
├─ displays.left.sphere   (translucent sphere, equator, helpers)
├─ displays.left.faces    (the quad; layer 0 on desktop, 1 in XR)
├─ displays.right.faces   (added on sessionstart; layer 2)
├─ pointer, annotations.group
└─ XR controller 0 (+ ray)
```
