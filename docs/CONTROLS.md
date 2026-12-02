# Controls

| Action | GUI | VR (controller 0) | Desktop |
|---|---|---|---|
| Move the display / change its radius (Tl) | *Display* folder | thumbstick ← → : radius | — |
| Move, rotate, zoom the viewport (Tr) | *Viewport* folder (position, rotation axis + angle, radius) | thumbstick ↑ ↓ : radius (zoom); squeeze + thumbstick: pan | — |
| Go in / out of the sphere | — | walk in | OrbitControls (zoom in) |
| Picking ray | *picking radius* | controller ray | camera → mouse cursor |
| Add an annotation at the picked point | — | trigger (on release) | Shift + click, or Space |
| Pipeline stage (raw / filtered / embedded / positions / gap) | *pipeline stage* | — | keys 1–5 |
| Freeze the frames (simulate a stalled stream) | *request frames* off | — | — |
| Debug: tangent circle, cone, quad outline, frame eye | *Debug › helpers* | — | — |
| Debug: freeze the eye and move around it | *Debug › third person* | — | — |
| Debug: remote scene inset (viewport, eye frustum, annotations) | *Debug › remote view inset* | — | bottom-left |
| Frame source: local / remote renderer, connect, stats | *Frame source* | — | — |

The GUI shows the eye state (*out / near / in*). XR thumbstick changes are pulled back into the GUI sliders.
