# HoloSphere

A sphere embedded in a local (immersive) scene that acts as a head-tracked window into a remotely rendered scene — the spherical variant of [HoloCube](https://github.com/paulviville/HoloCube). One quad per eye, tangent to the sphere and sized to its outline, carries an RGB-D frame rendered with an off-axis camera; the depth is used to clip the content to the sphere, composite it with correct occlusion, pick points and anchor annotations. The user can walk **into** the sphere.

- three.js r169 (vendored in `three/`, with the Draco decoder), WebGL2, WebXR, no build step.
- Run: any static server from this folder, e.g. `node ../tools/serve.mjs . 8100` then http://localhost:8100, or VS Code Live Server.
- Remote rendering: run `node RemoteRenderer/server.mjs` (signaling), open the renderer page, then `?source=remote` here — steps and troubleshooting in [docs/REMOTE.md](docs/REMOTE.md).
- Docs: [architecture](docs/ARCHITECTURE.md) · [controls](docs/CONTROLS.md) · [article draft](docs/paper/holosphere.md) · [slides](slides/README.md) · [notation](docs/paper/notation.md) · [draft → rework](docs/paper/discrepancies.md) · [remote](docs/REMOTE.md) · [benchmarks](docs/benchmarks/README.md).

Reworked from the `Test-HoloSphere` draft (point-cloud prototypes left out on purpose).
