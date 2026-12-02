# HoloSphere: a Spherical Holographic Viewport for Remote Rendering You Can Walk Into

*Paul Viville, Erwan Duhamel [CHECK: author list]*

> **Draft status.** Companion to the HoloCube article (HoloCube `docs/paper/holocube.md`, cited below as [HoloCube]); shared material is summarized and referenced rather than repeated. Built from the author's draft (`Test-HoloSphere`) and explanations, the reworked implementation in this repository and measurements taken with it. `[CITE: …]` marks a reference to find; `[CHECK]` marks a statement that depends on something not verified yet. Notation: [notation.md](notation.md); draft → rework: [discrepancies.md](discrepancies.md); measurements: [benchmarks](../benchmarks/README.md); figures: [figures/README.md](../../figures/README.md). Section numbers are provisional.

## Abstract

HoloCube embeds a remotely rendered scene in a local immersive environment through a box-shaped display: off-axis frames are requested for each visible face of the box, and their depth is used to clip the remote content to the box, composite it with correct occlusion, and support picking and annotations. We present HoloSphere, a spherical variant. The display is a sphere; a single quad per eye, tangent to the sphere and sized to its outline as seen from the eye, carries one off-axis RGB-D frame. The sphere is not textured: it only defines the filtering volume. Compared with the cube, the sphere needs one frame per eye instead of up to three, its outline does not depend on the viewing direction, and the user can walk into it: the quad follows the sphere from outside, then the eye camera when close to or inside the sphere, with three states (out, near, in) separated by closed-form thresholds on the eye distance. The price is filtering: the filter keeps, besides the sphere, a region between the quad and the sphere, whose volume we give in closed form (up to 25 % of the sphere's volume far away). We describe the geometry, the filter, a browser implementation reusing the HoloCube pipeline (WebGL, WebXR, WebRTC), and measurements of the gap volume and of the smoothness of the state transitions. At equal frame rate and frame resolution, the sphere needs one image per eye where the cube needs up to three, hence up to three times less data and rendering.

## 1 Introduction

Remote rendering lets lightweight immersive devices show large or expensive scenes, but streaming a full immersive view is fragile: the display needs high frame rates and low motion-to-photon latency, while network and rendering delays are variable [HoloCube; CITE: remote rendering for VR, cybersickness and latency]. HoloCube [HoloCube] confines the remote content to a bounded object, a box placed in a locally rendered scene, so that a slow or late stream only affects the content of the box while head tracking, local geometry and tools stay local.

HoloCube's box has three consequences that motivate a spherical display.

- **Frames.** Up to three faces of a box are visible from outside, each needing its own off-axis frame per eye: up to six frames per stereo frame.
- **Outline.** The silhouette of the box, hence the shape and the number of the frames, changes with the viewing direction.
- **Inside.** A box seen from inside would need up to six faces; HoloCube is only viewed from outside, and no satisfactory transition between outside and inside views was found [HoloCube §8].

A sphere looks the same from every direction: its outline from an eye is a circle, which a single planar quad tangent to the sphere can frame. One frame per eye covers the whole display, and the same quad can be attached to the eye camera when the eye approaches or enters the sphere. HoloSphere was listed as future work of HoloCube [HoloCube §10]; this article describes it.

The display, the remote transport, the depth embedding, picking and annotations are those of HoloCube. What changes is the geometry of the quad (§3), and the filter, which can no longer match the volume exactly (§4).

**Contributions.**
- A spherical holographic viewport in which one tangent quad per eye carries the remote frame, with closed-form placement and off-axis camera (§3).
- Three eye states (out, near, in) with closed-form thresholds, allowing the user to walk into the display without discontinuity (§3.3, §7).
- A spherical filter for depth-embedded remote content, and a closed form of the volume it keeps outside the sphere (§4).
- A browser implementation sharing HoloCube's remote-rendering pipeline, and measurements of the gap volume and of transition smoothness (§6, §7).

**Related work.** [TODO: section to write; see HoloCube's list.] Head-coupled perspective displays [CITE: Ware et al. 1993, fish tank VR]; generalized off-axis projection [CITE: Kooima 2008]; spherical perspective-corrected displays [CITE: spherical fish tank VR / Spheree, Ferreira et al.; Zhou et al., Snowglobe] [CHECK: references]; depth-image-based rendering [CITE: DIBR].

## 2 Definitions

We use HoloCube's definitions [HoloCube §2]: model, local and remote spaces, view and clip spaces, window depth, off-axis projection. Model space now holds the **unit sphere** (centre $`C`$ at the origin, radius 1). The **display** is the sphere placed in local space by the local transform $`T_l`$; the **viewport** is the sphere placed in remote space by the remote transform $`T_r`$. The six conversions are those of HoloCube (Figure 1): Local-to-Model $`T_l^{-1}`$, Model-to-Local $`T_l`$, Remote-to-Model $`T_r^{-1}`$, Model-to-Remote $`T_r`$, Local-to-Remote $`T_r T_l^{-1}`$, Remote-to-Local $`T_l T_r^{-1}`$.

Unlike the cube, the transforms are restricted:

```math
T_l = \mathrm{T}(p_d)\,\mathrm{S}(r_d), \qquad T_r = \mathrm{T}(p_v)\,\mathrm{R}(q_v)\,\mathrm{S}(r_v). \qquad\text{(1)}
```

The display has a position $`p_d`$ and a radius $`r_d`$; a rotation of the display would not change what is seen, since the quad is placed from the eye and the sphere is symmetric. The viewport has a position, a rotation and a radius: moving, rotating and scaling it pans, tilts and zooms the view of the remote scene. Non-uniform scales are excluded, so the viewport stays a sphere. [CHECK: the author's draft only allowed rescaling with the radius; display position and viewport position / rotation were added in the rework.]

We write $`e`$ for an eye position in model space and $`L = \lVert e \rVert`$ for its distance to the centre, in sphere radii. A **frame** is the colour and depth image rendered for one eye, with the camera it was rendered with.

![Figure 1](../../figures/out/fig-spaces.svg)

*Figure 1. The three spaces and the six conversions. The display and the viewport are the same unit sphere, placed by $`T_l`$ (position, radius) and $`T_r`$ (position, rotation, radius) (`fig-spaces`).*

## 3 Geometry

### 3.1 The tangent quad

Seen from an eye outside the sphere ($`L > 1`$), the lines of sight that graze the sphere form a **tangent cone** with apex $`e`$ and axis $`e \to C`$. They touch the sphere along the **tangent circle**. With $`\alpha`$ the half-angle of the cone (Figure 2):

```math
\sin\alpha = \frac1L, \qquad H = \cos\alpha = \sqrt{1 - \frac1{L^2}}, \qquad \lVert C - c \rVert = \frac1L, \qquad \lVert e - c \rVert = L - \frac1L, \qquad\text{(2)}
```

where $`H`$ is the radius of the tangent circle and $`c`$ its centre. Everything the eye can see of the sphere is inside the cone.

The quad is the square tangent to the sphere at the point nearest the eye, $`B = C + \hat n`$ with $`\hat n = e / L`$, perpendicular to $`\hat n`$, and just large enough to contain the cone's section. Its distance to the eye is $`L - 1`$, so its half-size is

```math
h = (L - 1)\tan\alpha = \frac{H\,(L - 1)}{L - 1/L}. \qquad\text{(3)}
```

The quad's in-plane axes are $`\hat r = \hat y \times \hat n`$ (normalized) and $`\hat u = \hat n \times \hat r`$, with $`\hat y`$ the world up axis; when the eye is above or below a pole ($`\hat y \parallel \hat n`$), $`\hat r`$ falls back to $`-\hat z \times \hat n`$. The quad is square: the sphere's outline is a circle, so a square is the smallest rectangle aligned with these axes that contains it. Only the inscribed disc carries content (§4).

![Figure 2](../../figures/out/fig-tangent-quad.svg)

*Figure 2. Side cross-section through the eye and the centre, $`L = 2.4`$. The quad touches the sphere at $`B`$; its edges lie on the tangent cone, so the camera through the quad sees the whole sphere and nothing wider (`fig-tangent-quad`).*

### 3.2 The off-axis camera

As for each face of HoloCube, the remote frame is rendered with a generalized off-axis perspective camera whose image plane is the quad [CITE: Kooima 2008; HoloCube §3.3]. Its view matrix places the eye at the origin with the quad's axes $`(\hat r, \hat u, \hat n)`$; its projection has the asymmetric frustum through the quad's corners, with the near plane on the quad. The far plane is the back of the sphere, at distance $`L + 1`$ from the eye along the quad's normal. Both are computed in remote space, from the eye and the quad corners converted by Model-to-Remote, so the near and far distances are $`(L-1)\,r_v`$ and $`(L+1)\,r_v`$.

The request sent to the renderer is the same as HoloCube's: the view and projection matrices in remote space, plus identifiers (§6).

### 3.3 Out, near and in

The tangent quad spans the full cone, $`2\alpha`$, as seen from the eye. As the eye approaches the sphere, $`\alpha \to 90°`$ and $`h \to \infty`$ relative to the distance: the quad fills the field of view and beyond. The angle $`2\alpha`$ reaches $`90°`$ at

```math
L = \sqrt2, \qquad\text{(4)}
```

which separates three **states** (Figure 3):

| State | Eye distance | Quad | Filter (§4) |
|---|---|---|---|
| out | $`L \ge \sqrt2`$ | tangent quad (Eq. 3) | sphere, or tangent cone in front of the tangent plane |
| near | $`1 \le L < \sqrt2`$ | view quad at distance $`\max(L - 1, d_{\min})`$ | same, cone recomputed for the eye |
| in | $`L < 1`$ | view quad at distance $`d_{\min}`$ | sphere only |

In the near and in states, the quad is a **view quad** attached to the eye camera: its corners are those of the eye camera's view, enlarged by a margin $`k`$ (# HoloSphere: a Spherical Holographic Viewport for Remote Rendering You Can Walk Into

*Paul Viville, Erwan Duhamel [CHECK: author list]*

> **Draft status.** Companion to the HoloCube article (HoloCube `docs/paper/holocube.md`, cited below as [HoloCube]); shared material is summarized and referenced rather than repeated. Built from the author's draft (`Test-HoloSphere`) and explanations, the reworked implementation in this repository and measurements taken with it. `[CITE: …]` marks a reference to find; `[CHECK]` marks a statement that depends on something not verified yet. Notation: [notation.md](notation.md); draft → rework: [discrepancies.md](discrepancies.md); measurements: [benchmarks](../benchmarks/README.md); figures: [figures/README.md](../../figures/README.md). Section numbers are provisional.

## Abstract

HoloCube embeds a remotely rendered scene in a local immersive environment through a box-shaped display: off-axis frames are requested for each visible face of the box, and their depth is used to clip the remote content to the box, composite it with correct occlusion, and support picking and annotations. We present HoloSphere, a spherical variant. The display is a sphere; a single quad per eye, tangent to the sphere and sized to its outline as seen from the eye, carries one off-axis RGB-D frame. The sphere is not textured: it only defines the filtering volume. Compared with the cube, the sphere needs one frame per eye instead of up to three, its outline does not depend on the viewing direction, and the user can walk into it: the quad follows the sphere from outside, then the eye camera when close to or inside the sphere, with three states (out, near, in) separated by closed-form thresholds on the eye distance. The price is filtering: the filter keeps, besides the sphere, a region between the quad and the sphere, whose volume we give in closed form (up to 25 % of the sphere's volume far away). We describe the geometry, the filter, a browser implementation reusing the HoloCube pipeline (WebGL, WebXR, WebRTC), and measurements of the gap volume and of the smoothness of the state transitions. At equal frame rate and frame resolution, the sphere needs one image per eye where the cube needs up to three, hence up to three times less data and rendering.

## 1 Introduction

Remote rendering lets lightweight immersive devices show large or expensive scenes, but streaming a full immersive view is fragile: the display needs high frame rates and low motion-to-photon latency, while network and rendering delays are variable [HoloCube; CITE: remote rendering for VR, cybersickness and latency]. HoloCube [HoloCube] confines the remote content to a bounded object, a box placed in a locally rendered scene, so that a slow or late stream only affects the content of the box while head tracking, local geometry and tools stay local.

HoloCube's box has three consequences that motivate a spherical display.

- **Frames.** Up to three faces of a box are visible from outside, each needing its own off-axis frame per eye: up to six frames per stereo frame.
- **Outline.** The silhouette of the box, hence the shape and the number of the frames, changes with the viewing direction.
- **Inside.** A box seen from inside would need up to six faces; HoloCube is only viewed from outside, and no satisfactory transition between outside and inside views was found [HoloCube §8].

A sphere looks the same from every direction: its outline from an eye is a circle, which a single planar quad tangent to the sphere can frame. One frame per eye covers the whole display, and the same quad can be attached to the eye camera when the eye approaches or enters the sphere. HoloSphere was listed as future work of HoloCube [HoloCube §10]; this article describes it.

The display, the remote transport, the depth embedding, picking and annotations are those of HoloCube. What changes is the geometry of the quad (§3), and the filter, which can no longer match the volume exactly (§4).

**Contributions.**
- A spherical holographic viewport in which one tangent quad per eye carries the remote frame, with closed-form placement and off-axis camera (§3).
- Three eye states (out, near, in) with closed-form thresholds, allowing the user to walk into the display without discontinuity (§3.3, §7).
- A spherical filter for depth-embedded remote content, and a closed form of the volume it keeps outside the sphere (§4).
- A browser implementation sharing HoloCube's remote-rendering pipeline, and measurements of the gap volume and of transition smoothness (§6, §7).

**Related work.** [TODO: section to write; see HoloCube's list.] Head-coupled perspective displays [CITE: Ware et al. 1993, fish tank VR]; generalized off-axis projection [CITE: Kooima 2008]; spherical perspective-corrected displays [CITE: spherical fish tank VR / Spheree, Ferreira et al.; Zhou et al., Snowglobe] [CHECK: references]; depth-image-based rendering [CITE: DIBR].

## 2 Definitions

We use HoloCube's definitions [HoloCube §2]: model, local and remote spaces, view and clip spaces, window depth, off-axis projection. Model space now holds the **unit sphere** (centre $`C`$ at the origin, radius 1). The **display** is the sphere placed in local space by the local transform $`T_l`$; the **viewport** is the sphere placed in remote space by the remote transform $`T_r`$. The six conversions are those of HoloCube (Figure 1): Local-to-Model $`T_l^{-1}`$, Model-to-Local $`T_l`$, Remote-to-Model $`T_r^{-1}`$, Model-to-Remote $`T_r`$, Local-to-Remote $`T_r T_l^{-1}`$, Remote-to-Local $`T_l T_r^{-1}`$.

Unlike the cube, the transforms are restricted:

```math
T_l = \mathrm{T}(p_d)\,\mathrm{S}(r_d), \qquad T_r = \mathrm{T}(p_v)\,\mathrm{R}(q_v)\,\mathrm{S}(r_v). \qquad\text{(1)}
```

The display has a position $`p_d`$ and a radius $`r_d`$; a rotation of the display would not change what is seen, since the quad is placed from the eye and the sphere is symmetric. The viewport has a position, a rotation and a radius: moving, rotating and scaling it pans, tilts and zooms the view of the remote scene. Non-uniform scales are excluded, so the viewport stays a sphere. [CHECK: the author's draft only allowed rescaling with the radius; display position and viewport position / rotation were added in the rework.]

We write $`e`$ for an eye position in model space and $`L = \lVert e \rVert`$ for its distance to the centre, in sphere radii. A **frame** is the colour and depth image rendered for one eye, with the camera it was rendered with.

![Figure 1](../../figures/out/fig-spaces.svg)

*Figure 1. The three spaces and the six conversions. The display and the viewport are the same unit sphere, placed by $`T_l`$ (position, radius) and $`T_r`$ (position, rotation, radius) (`fig-spaces`).*

## 3 Geometry

### 3.1 The tangent quad

Seen from an eye outside the sphere ($`L > 1`$), the lines of sight that graze the sphere form a **tangent cone** with apex $`e`$ and axis $`e \to C`$. They touch the sphere along the **tangent circle**. With $`\alpha`$ the half-angle of the cone (Figure 2):

```math
\sin\alpha = \frac1L, \qquad H = \cos\alpha = \sqrt{1 - \frac1{L^2}}, \qquad \lVert C - c \rVert = \frac1L, \qquad \lVert e - c \rVert = L - \frac1L, \qquad\text{(2)}
```

where $`H`$ is the radius of the tangent circle and $`c`$ its centre. Everything the eye can see of the sphere is inside the cone.

The quad is the square tangent to the sphere at the point nearest the eye, $`B = C + \hat n`$ with $`\hat n = e / L`$, perpendicular to $`\hat n`$, and just large enough to contain the cone's section. Its distance to the eye is $`L - 1`$, so its half-size is

```math
h = (L - 1)\tan\alpha = \frac{H\,(L - 1)}{L - 1/L}. \qquad\text{(3)}
```

The quad's in-plane axes are $`\hat r = \hat y \times \hat n`$ (normalized) and $`\hat u = \hat n \times \hat r`$, with $`\hat y`$ the world up axis; when the eye is above or below a pole ($`\hat y \parallel \hat n`$), $`\hat r`$ falls back to $`-\hat z \times \hat n`$. The quad is square: the sphere's outline is a circle, so a square is the smallest rectangle aligned with these axes that contains it. Only the inscribed disc carries content (§4).

![Figure 2](../../figures/out/fig-tangent-quad.svg)

*Figure 2. Side cross-section through the eye and the centre, $`L = 2.4`$. The quad touches the sphere at $`B`$; its edges lie on the tangent cone, so the camera through the quad sees the whole sphere and nothing wider (`fig-tangent-quad`).*

### 3.2 The off-axis camera

As for each face of HoloCube, the remote frame is rendered with a generalized off-axis perspective camera whose image plane is the quad [CITE: Kooima 2008; HoloCube §3.3]. Its view matrix places the eye at the origin with the quad's axes $`(\hat r, \hat u, \hat n)`$; its projection has the asymmetric frustum through the quad's corners, with the near plane on the quad. The far plane is the back of the sphere, at distance $`L + 1`$ from the eye along the quad's normal. Both are computed in remote space, from the eye and the quad corners converted by Model-to-Remote, so the near and far distances are $`(L-1)\,r_v`$ and $`(L+1)\,r_v`$.

The request sent to the renderer is the same as HoloCube's: the view and projection matrices in remote space, plus identifiers (§6).

### 3.3 Out, near and in

The tangent quad spans the full cone, $`2\alpha`$, as seen from the eye. As the eye approaches the sphere, $`\alpha \to 90°`$ and $`h \to \infty`$ relative to the distance: the quad fills the field of view and beyond. The angle $`2\alpha`$ reaches $`90°`$ at

```math
L = \sqrt2, \qquad\text{(4)}
```

which separates three **states** (Figure 3):

| State | Eye distance | Quad | Filter (§4) |
|---|---|---|---|
| out | $`L \ge \sqrt2`$ | tangent quad (Eq. 3) | sphere, or tangent cone in front of the tangent plane |
| near | $`1 \le L < \sqrt2`$ | view quad at distance $`\max(L - 1, d_{\min})`$ | same, cone recomputed for the eye |
| in | $`L < 1`$ | view quad at distance $`d_{\min}`$ | sphere only |

In the near and in states, the quad is a **view quad** attached to the eye camera: its corners are those of the eye camera's view, enlarged by a margin $`k`$ k = 1.15`$, as in the author's draft) [CHECK: rationale for the margin], at a distance $`d`$ along the camera's axis. With $`P_{\text{cam}}`$ the eye camera's projection and $`M_{\text{cam}}`$ its pose, each corner is the point at depth $`d`$ on the ray through the normalized device coordinates $`(\pm k, \pm k)`$:

```math
q_{\pm\pm} = M_{\text{cam}}\,\frac{d}{-w_z}\,w, \qquad w = P_{\text{cam}}^{-1}\,(\pm k,\, \pm k,\, -1,\, 1)^\top \ \text{(after division by } w_w\text{)}. \qquad\text{(5)}
```

Near the sphere, $`d = L - 1`$ keeps the quad at the distance of the sphere's surface along the axis when the eye looks at the centre, which matches the tangent quad's distance at $`L = \sqrt2`$. Inside, the quad only needs to be in front of the eye. In both cases, it must not be closer than the local camera's near plane, or the local render would clip it away; we use

```math
d_{\min} = 1.5\,\frac{n_{\text{cam}}}{r_d}, \qquad\text{(6)}
```

with $`n_{\text{cam}}`$ the local camera's near distance (in local units) and $`r_d`$ the display radius. With this bound, the near quad reaches $`d_{\min}`$ as $`L \to 1`$ and the in quad starts there: the transition at $`L = 1`$ is continuous. [CHECK: the draft used 0.1 radius inside and no lower bound outside; an earlier version of the rework clamped the near quad to 0.01 radius, which put it in front of the camera's near plane at $`L \approx 1`$. The smoothness measurement found it (§7.2).] The far plane stays at $`L + 1`$, the back of the sphere along the camera axis.

![Figure 3](../../figures/out/fig-states.svg)

*Figure 3. The quad (purple) and its off-axis frustum in the four cases: out ($`L = 2.5`$), threshold ($`L = \sqrt2`$: the tangent quad spans 90°), near ($`L = 1.2`$) and in ($`L = 0.6`$); eye camera yawed 18° in the last two (`fig-states`).*

The state only changes the quad's placement: the off-axis camera, the request, the frame, and the display shader are the same in all three. Figure 4 shows the result for one eye.

![Figure 4](../../figures/out/fig-overview-3d.png)

*Figure 4. Third-person view of one eye's quad: tangent cone and circle (orange) and the frustum of the off-axis camera up to the back of the sphere (purple), with the remote frame composited in the display (`fig-overview-3d`).*

### 3.4 The quad from the frame's camera

The quad is not placed from the current eye but from the camera stored in the frame: its four corners are the near-plane corners of the frame's camera, brought from remote space to local space with Remote-to-Local (with the current $`T_r`$ and $`T_l`$). A late frame thus stays on the quad it was rendered for, and its texels are reconstructed with the camera they were rendered with (§4.4).

## 4 Filtering and Occlusion

The display shader is HoloCube's, with a different keep test. For a texel with texture coordinates $`(u,v)`$ and window depth $`z`$, the position is reconstructed in remote space with the inverse frame camera and brought to model space [HoloCube Eq. 5]:

```math
x = P^{-1}\begin{pmatrix}2u-1\\2v-1\\2z-1\\1\end{pmatrix},\qquad p_m = T_r^{-1}\,V^{-1}\,\frac{x}{x_w}. \qquad\text{(7)}
```

Background texels ($`z = 1`$, the far plane) are discarded. The colour is converted from the frame's colour space to the output colour space. [CHECK: the draft multiplied the colour by 2 instead.]

### 4.1 The spherical filter

For the cube, the face frames tile the box's visible surface and the keep test $`\lVert p_m\rVert_\infty < \tfrac12`$ matches the volume exactly [HoloCube §4.1]. For the sphere, the quad sits in front of most of the sphere: between the quad and the sphere's front surface lies a region outside the sphere but inside the camera's frustum. Discarding the remote content found there would be exact, but would also uncover whatever it hides: the frame holds a single depth per texel, so the content of the sphere behind a discarded texel is not in the frame, and a hole would appear where the content should be occluded. We therefore keep it:

```math
\text{keep}(p_m) \iff \lVert p_m \rVert < 1 \;\vee\; \Big( L > 1 \;\wedge\; s < L - \tfrac1L \;\wedge\; s > \cos\alpha\,\lVert p_m - e\rVert \Big), \qquad s = (p_m - e)\cdot\frac{-e}{L}, \qquad\text{(8)}
```

where $`e`$ is the eye of the **frame** (not the current eye) in model space and $`s`$ the distance along the cone axis. A texel is kept if it is inside the sphere, or, the eye being outside, if it is inside the tangent cone and in front of the tangent circle's plane. Texels nearer than the quad are never rendered (the quad is the near plane); texels outside the cone, or behind the tangent plane and outside the sphere, are discarded. Inside the sphere ($`L < 1`$) there is no cone and the test is the sphere alone. In the near state the cone is recomputed from the frame's eye, and the quad, on the eye camera, bounds the kept region (Figure 5). [CHECK: the draft kept the cone of the last "out" frame in the near and in states.]

![Figure 5](../../figures/out/fig-kept-region.svg)

*Figure 5. Region kept by Eq. (8), side cross-sections in the out, near and in states. Blue: inside the sphere. Hatched: kept although outside the sphere (the gap). Circles: examples of remote content kept or removed (`fig-kept-region`).*

### 4.2 The gap

Call **gap** the region kept by Eq. (8) outside the sphere. With the eye outside and the quad tangent at $`B`$ (out state, or near state looking at the centre), the gap is the frustum of the cone between the quad and the tangent plane, minus the cap of the sphere in front of that plane. The frustum, between distances $`L - 1`$ and $`L - 1/L`$ from the eye, has volume $`\tfrac{\pi}{3}\tan^2\alpha\,\big[(L - \tfrac1L)^3 - (L-1)^3\big]`$; the cap, of height $`1 - \tfrac1L`$, lies entirely inside the cone. Their difference simplifies to

```math
V_{\text{gap}}(L) = \frac{\pi\,(L-1)^2}{3\,L\,(L+1)}\;r^3 \;=\; \frac{(L-1)^2}{4\,L\,(L+1)}\;V_{\text{sphere}}, \qquad\text{(9)}
```

with $`r`$ the radius in the space considered. The gap vanishes when the eye touches the sphere and tends to a quarter of the sphere's volume far away, where the cone becomes a cylinder and the gap the cylinder of radius 1 and height 1 in front of the centre minus a hemisphere. Its depth along the axis at the rim of the quad is $`1 - 1/L`$ radius.

| $`L`$ | 1.1 | $`\sqrt2`$ | 2 | 3 | 4 | 5 | 10 | 50 |
|---|---|---|---|---|---|---|---|---|
| gap (% of the sphere) | 0.11 | 1.26 | 4.17 | 8.33 | 11.25 | 13.33 | 18.41 | 23.54 |
| depth at the rim (radius) | 0.09 | 0.29 | 0.50 | 0.67 | 0.75 | 0.80 | 0.90 | 0.98 |

Equation (9) agrees with a Monte Carlo estimate using the shader's keep test (2 million samples per $`L`$) within 0.03 % of the sphere's volume (Figure 6). For a viewer at a typical distance of two to five radii from the display, the gap is 4–13 % of the sphere's volume, concentrated near its silhouette as seen from the eye.

![Figure 6](../benchmarks/gap-volume.svg)

*Figure 6. Gap volume against the eye distance, as a share of the sphere's volume (Eq. 9).*

The gap matters when remote content extends beyond the viewport toward the eye: that content is shown although it is outside the display (Figure 7). Seen from the frame's eye, it projects inside the sphere's outline, so it does not stick out of the silhouette; it does, however, appear in front of the sphere's surface, and differs between viewers placed differently (§8).

![Figure 7](../../figures/out/fig-gap-content.png)

*Figure 7. Remote content kept in the gap, tinted orange by a debug stage: eye on the axis at $`L = 3`$, viewport radius reduced to 0.8 so that the mask extends beyond it (`fig-gap-content`).*

### 4.3 Depth embedding

As in HoloCube, kept texels are drawn at the depth of their reconstructed position in local space, $`p_l = T_l\,p_m`$, rather than at the depth of the quad, so that local and remote geometry occlude each other correctly [HoloCube §4.2]. Figure 8 shows the stages of the display shader with a local sphere crossing the display.

| ![](../../figures/out/fig-stage-raw.png) | ![](../../figures/out/fig-stage-filtered.png) | ![](../../figures/out/fig-stage-embedded.png) | ![](../../figures/out/fig-stage-positions.png) |
|---|---|---|---|
| *(a) Raw frame on the quad.* | *(b) Filtered (Eq. 8), at the quad's depth.* | *(c) Filtered and depth-embedded.* | *(d) Reconstructed $`p_m`$ as colour.* |

*Figure 8. Display stages; orange: a local sphere crossing the display (`fig-stage-*`).*

### 4.4 Late frames

Equations (7) and (8) use the camera and the eye stored in the frame, and the quad is placed from that camera (§3.4). A late frame is therefore still filtered with the cone it was rendered for, and still drawn on its own quad, at the right depth. Seen from the current eye, it shows the content in the perspective of the older eye, displaced on its quad (Figure 9), as HoloCube's faces do [HoloCube §4.3]. Unlike the cube's faces, the quad of a late frame is not the quad the current eye would use: if the eye moved far enough, part of the sphere's outline is not covered until the next frame arrives. [CHECK: quantify against latency and head speed.]

| ![](../../figures/out/fig-latency-reference.png) | ![](../../figures/out/fig-latency-stale.png) |
|---|---|
| *Figure 9a. Frame rendered for the current viewpoint.* | *Figure 9b. Same viewpoint, frame rendered for a viewpoint 35° away, on its own quad (`fig-latency-stale`).* |

## 5 Interactions

Picking, pointers and annotations are HoloCube's [HoloCube §5]. The picking buffer stores the reconstructed local positions of the texels kept by Eq. (8); a ray with a beam radius selects the hit closest to its origin. In the reworked implementation, the ray comes from the mouse on desktop and from the controller in XR; the draft read the picking buffer under the mouse pixel instead. Annotations are stored in remote space and shown when their model-space position is inside the sphere ($`\lVert a_m\rVert < 1`$): unlike texels, annotations in the gap are hidden. The gap depends on each viewer's eye (§8): an annotation shown in one user's gap would float without its content for another user whose cone does not contain it. Annotations are shared, so they follow the part of the filter that every viewer shares, the sphere.

## 6 Remote Rendering

The transport, the renderer and the encodings are HoloCube's [HoloCube §6]: a WebRTC data channel per client, a three.js renderer page, colour as images or video streams, depth quantized linearly between the near and far planes (12 bits by default), delta-coded and deflated, decoded in workers. The same renderer serves both displays.

- **Request.** One per eye: the view and projection matrices of the quad camera in remote space, eye, frame identifier and time. A display-type field distinguishes spheres from cubes; the face identifiers are fixed for the sphere.
- **Frame.** The colour and depth images and the camera actually used to render them.

Since the quad changes continuously with the eye, a video encoder never sees the image change completely, as it does when a cube face changes side; key frames come from the interval and from client requests.

Measured once, on one machine with the renderer and a desktop client in the same browser, $`1024^2`$ frames, JPEG colour, linear 12-bit depth, requests capped at 30 per second, textured Venice mask: about 24–26 frames per second for the single eye, a round trip of about 80–90 ms, and about 276 kB per frame. This is not a benchmark and is not comparable with HoloCube's measurements (different content and session). [CHECK: run HoloCube's codec × resolution benchmark for the sphere.]

## 7 Results

### 7.1 Gap volume

See §4.2, Eq. (9) and Figure 6. Scripts and data: `docs/benchmarks/gap-volume.mjs`, `gap-volume.json`.

### 7.2 Smoothness of the transitions

The states change the quad's placement abruptly by construction (tangent quad to view quad at $`\sqrt2`$, view quad distance at 1), so we checked that the displayed image does not jump. The eye moved straight into the display, from $`L = 3`$ to $`L = 0.4`$, in steps of 0.01 radius (261 frames per sweep), with local frames of $`2048^2`$, a $`960\times540`$ canvas, a display radius of 0.5 m and the Venice mask; once looking at the centre and once yawed 25°. For each step we recorded the mean absolute colour change from the previous image (per channel, /255), the frame time and the share of the view covered by the display. A **jump index** compares the change at a step with the median change of the three steps before and after (1: no discontinuity).

| Sweep | at $`\sqrt2`$ (out → near) | at 1 (near → in) | max elsewhere ($`L \ge 0.5`$) | frame time, median / max |
|---|---|---|---|---|
| looking at the centre | 1.008 | 1.005 | 1.102 | 10.6 / 17.8 ms |
| yawed 25° | 1.024 | 1.009 | 1.033 | 10.4 / 16.2 ms |

Neither threshold produces a visible jump: the change there is within 2.5 % of its neighbours, less than the variation elsewhere along the path. The covered share is continuous across $`L = 1`$ (72.4, 73.1, 73.9 % around it, centre sweep). Below $`L \approx 0.46`$ the eye passes through the mask itself and the changes are large, unrelated to the states (Figure 10).

The first run of this measurement found a blank display at $`L = 1.01`$–$`1.00`$: the near quad, then clamped to 0.01 radius (5 mm), was in front of the local camera's near plane (10 mm), and the in quad jumped to 0.1 radius. Equation (6) fixes both; the table is after the fix.

![Figure 10](../benchmarks/smoothness.svg)

*Figure 10. Change between consecutive frames along the approach, for both sweeps; dashed: the state thresholds.*

One effect is not captured at this canvas size: at $`\sqrt2`$ the quad changes from the tangent quad, which spans 90° from the eye, to the view quad, which spans about 56° ($`k = 1.15`$ times a 50° field of view), so the frame's texels become about 1.6 times denser. [CHECK: visible in a headset?]

[TODO: headset measurements, real network, late-frame coverage, render cost per frame compared with the cube.]

## 8 HoloSphere and HoloCube

| | HoloCube | HoloSphere |
|---|---|---|
| Frames per eye | 1 to 3 (visible faces) | 1 |
| Data per eye, equal frame rate and resolution | 1 to 3 images | 1 image |
| Outline | depends on the viewing direction | circle from every direction |
| Viewing from inside | no | yes (near and in states) |
| Display transform $`T_l`$ | position, rotation, scale | position, radius |
| Viewport transform $`T_r`$ | position, rotation, scale | position, rotation, radius |
| Filter | exact: the box | sphere plus the gap (Eq. 9; 0 to 25 %) |
| Kept region, across viewers | the same box for everyone | depends on each viewer's eye |
| Useful texels (out state) | the faces' visible part | the disc inscribed in the tangent quad, $`\pi/4`$ of its area, at most [CHECK: measure on content] |

The main trade-off is collaboration. With the cube, every collaborator sees exactly the same volume of the remote scene, whatever their position, since the filter is the box. With the sphere, each collaborator's gap depends on their own eye: content near the display's boundary can be visible to one user and not to another. We consider this acceptable for the reduction in data: at equal frame rate and frame resolution, one image per eye instead of up to three, so up to three times less data transferred and fewer rendering requests. Annotations, which are shared, are only shown inside the sphere, so all users see the same ones (§5).

## 9 Limitations

- **Gap.** Content outside the viewport, in the gap, is shown (§4.2); exact filtering would open holes in occluded content. When the remote scene is confined to the viewport (for example a single object scaled into it), the gap is empty.
- **Near-state sliver.** When the eye is close to the sphere and looks away from its centre, the view quad, at $`L - 1`$ along the camera axis, can cut a thin slice of the sphere in front of it. [CHECK: open; acceptable?]
- **Resolution.** As for the cube, texels are stretched with the display; the texel density also changes at the $`\sqrt2`$ threshold (§7.2).
- **Late frames.** A late frame keeps its own quad, which may not cover the outline seen from the current eye (§4.4).
- **Depth.** Without remote depth, neither the filter nor the embedding is possible [HoloCube §8].
- **Display rotation.** The display has no rotation; the viewport does.

## 10 Future Work

- **Point clouds.** Accumulating the reconstructed texels of successive frames into a persistent point cloud, which could fill the outline between frames and decouple the display from the stream's frame rate. [CHECK: prototypes exist in the author's draft; not used here.]
- **Gap reduction.** Bounding the kept region with the previous frames' depth, or with a second depth layer.
- **Adaptive resolution and quad size**, from the projected size of the sphere.
- **Evaluation.** Bandwidth at equal quality against the cube, late-frame coverage, render cost, headset and network measurements, and a user study of the collaboration trade-off.

## References

[HoloCube] P. Viville et al., *Holocube: a Holographic Viewport for Latency-Tolerant Remote Rendering in Immersive Environments*. [CHECK: venue]

[TODO: collect from the `[CITE: …]` markers.]
