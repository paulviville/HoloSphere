# Remote rendering

Same pipeline, protocol and renderer as HoloCube — see HoloCube `docs/REMOTE.md` for transport, depth / colour encoding, settings and measurements. Sphere specifics below.

## Running

The RemoteRenderer and HoloSphere folders must sit side by side (the renderer loads the mask from `../HoloSphere/`).

1. **Start the signaling server** (always needed, whatever serves the pages): from the workspace folder,
   `node RemoteRenderer/server.mjs` → signaling on port 8090.
2. **Open the renderer page** and keep it open:
   - from the node server: http://localhost:8090/RemoteRenderer/
   - or from VS Code Live Server: `RemoteRenderer/index.html` (it signals through port 8090 by default; other port: `?signal=http://host:port`).
3. **Open HoloSphere** (node server http://localhost:8090/HoloSphere/, Live Server, or any static server) and set *Frame source › source* to `remote`, or add `?source=remote`.
4. Check *Frame source › connection*: `waiting for renderer` (renderer page not open, or another room) → `open`.

Both pages must use the same **room** (`default` unless `?room=` is given) and the same signaling URL. The renderer shows the Venice mask automatically when a sphere connects (lungs for a cube) until you pick content in its *Scene* menu; `?content=veniceMask` forces it.

| Symptom | Cause |
|---|---|
| connection: `signaling error (retrying)` | the node server is not running, or wrong signaling URL / port |
| connection: `waiting for renderer` | renderer page not open, or open in another room / with another signaling URL |
| connected, but lungs instead of the mask | content chosen by hand on the renderer: tick *veniceMask* |

## Sphere specifics

- **One frame per eye** (HoloCube: up to three per eye), identified on the wire as axis 0, sign +1, with `displayType = 1` (sphere) in the face request (byte 272). The renderer shows the connected display types in its *Connection* folder.
- **Video colour**: the quad changes continuously with the eye, so the encoder never sees a face "change side"; key frames come from the interval and from client requests.

Measured once (desktop client, same machine, 1024² frames, JPEG, linear 12-bit depth, 30 fps cap): ≈ 24–26 frames/s for the single eye, round trip ≈ 80–90 ms, ≈ 276 kB per frame (textured mask). Not a benchmark.
