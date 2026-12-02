# Notation

Column vectors, p' = M p. Same spaces and transforms as HoloCube (see HoloCube `docs/paper/notation.md`), with the unit **sphere** (radius 1, centre at the origin) as model-space object.

## Spaces and objects

| Term | Meaning | Code |
|---|---|---|
| model space | Space of the unit sphere | `model` |
| local / remote space | World spaces of the local and remote scenes | `local` / `remote` |
| display | The sphere placed in local space by Tl (position, radius) | `holoSphere.display*`, `HoloSphereDisplay.sphere` |
| viewport | The sphere placed in remote space by Tr (position, rotation, radius) | `holoSphere.viewport*` |
| quad | Planar surface carrying an eye's frame | `HoloSphereDisplay.faces` |
| tangent circle | Circle where the eye's lines of sight graze the sphere | helpers |
| tangent cone | Cone from the eye to the tangent circle | `HoloSphere.cone` |
| eye state | out / near / in | `HoloSphere.status` |
| frame | RGB-D image for one eye + the camera it was rendered with | `FaceFrame` |

## Symbols (model space)

| Symbol | Meaning | Code |
|---|---|---|
| C | Sphere centre (origin) | — |
| E, e | Eye position | `e`, `frameEye` (shader) |
| L = ‖E − C‖ | Eye distance in radii | `L` |
| n̂ = (E − C)/L | Direction centre → eye | `n` |
| B = C + n̂ | Tangent point (point of the sphere nearest the eye), quad centre (out) | `B` |
| 1/L | Distance from C to the tangent circle's plane | — |
| H = √(1 − 1/L²) | Tangent circle radius; also cos α of the cone half-angle α (sin α = 1/L) | `H`, `coneCos` |
| L − 1/L | Distance from the eye to the tangent circle's plane (cone height) | `coneHeight` |
| h = H (L − 1)/(L − 1/L) | Half-size of the tangent quad | `h` |
| n = L − 1, f = L + 1 | Near (quad) and far (back of the sphere) of the out camera, × viewport radius in remote units | `near`, `far` |
| √2 | out / near threshold on L | `SQRT2` |
| k = 1.15 | View-quad margin (near / in) | `viewMargin` |

## Draft → rework names

`unitSphere` → display sphere · `transform` → Tr · `viewSphere` → viewport · `renderScreen(FPV)` → quad · `updateTangent` → `quadCamera` (out) · `updateFreeScreen` → `quadCamera` (near / in) · `detectInOutNear` → `HoloSphere.status` · `height`, `cosA` → `coneHeight`, `coneCos` · `cameraFPV` / `cameraTPV` → camera / third-person mode · `simulationScene` → remote scene · `DisplayWindow` pop-ups → `RemoteInset`.
