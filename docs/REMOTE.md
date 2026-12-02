# Remote rendering

Same pipeline, protocol and renderer as HoloCube — see HoloCube `docs/REMOTE.md` for transport, depth / colour encoding, settings and measurements. Sphere specifics:

- **One frame per eye** (HoloCube: up to three per eye), identified on the wire as axis 0, sign +1, with `displayType = 1` (sphere) in the face request (byte 272). The renderer shows the connected display types in its *Connection* folder.
- **Content**: the renderer page has the Venice mask in its content menu (`veniceMask`, loaded from `../HoloSphere/venice_mask.glb` with Draco). Open it with `?content=veniceMask` to show only the mask.
- **Running**: from the workspace folder, `node RemoteRenderer/server.mjs`, then
  - renderer: http://localhost:8090/RemoteRenderer/?room=sphere&content=veniceMask
  - client: http://localhost:8090/HoloSphere/?source=remote&signal=http://localhost:8090&room=sphere
- **Video colour**: the quad changes continuously with the eye, so the encoder never sees a face "change side"; key frames come from the interval and from client requests.

Measured once (desktop client, same machine, 1024² frames, JPEG, linear 12-bit depth, 30 fps cap): ≈ 26 frames/s for the single eye, round trip ≈ 80 ms, ≈ 276 kB per frame (textured mask). Not a benchmark.
