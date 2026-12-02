/**
 * Figure mode: `?figure=<id>` loads `figures/<id>.json`, sets the whole state from it and hides the UI,
 * so a paper figure can be reproduced exactly. Press P (or call `holoSphereApp.figure.capture()`) to save
 * the image: with `tools/serve.mjs --save` it is written to `figures/out/<id>.png`, otherwise downloaded.
 * Same mechanism as HoloCube's figure mode.
 *
 * Preset fields (all optional except id):
 *   id, title, paper            identification (paper = section / figure reference)
 *   size: [w, h]                image size in pixels (pixel ratio 1)
 *   camera: { position, target, fov }   the camera rendering the local scene
 *   eye: { position, target, fov }      eye the frame is requested for (default: the camera). With an
 *                               eye ≠ camera the image shows a frame rendered for another viewpoint:
 *                               third-person views of the quad camera, or late frames (latency).
 *   display: { position, radius }                       Tl
 *   viewport: { position, radius, rotation: [ax, ay, az, angle] }   Tr
 *   stage (src/render/stages.js id), frameResolution (local frame source)
 *   show: { sphere, helpers, frustum, eye, grid, pedestal, pointer }   overlays
 *   probe: { position, radius, color }   a local sphere crossing the display (occlusion)
 *   background                  local scene background colour
 */
import * as THREE from "../../three/three.module.js";

const v3 = (a) => new THREE.Vector3(...a);
const axisAngle = (r) => new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(r[0], r[1], r[2]).normalize(), r[3]);

const NDC_CORNERS = [];
for (const z of [-1, 1]) for (const y of [-1, 1]) for (const x of [-1, 1]) NDC_CORNERS.push(new THREE.Vector3(x, y, z));
const EDGES = [0, 1, 2, 3, 0, 2, 1, 3, 4, 5, 6, 7, 4, 6, 5, 7, 0, 4, 1, 5, 2, 6, 3, 7];

function lookCamera({ position, target, fov = 50 }, aspect) {
	const c = new THREE.PerspectiveCamera(fov, aspect, 0.01, 100);
	c.position.copy(v3(position));
	c.lookAt(v3(target));
	c.updateMatrixWorld();
	return c;
}

export async function setupFigure(app, id) {
	const response = await fetch(`./figures/${encodeURIComponent(id)}.json`, { cache: "no-store" });
	if (!response.ok) throw new Error(`figure preset figures/${id}.json not found`);
	const preset = await response.json();
	const { renderer, scene, camera, holoSphere, params, displays, frames, frameSources, gui, desktop, pedestal } = app;

	/// UI off, fixed size
	gui.hide();
	document.getElementById("VRButton")?.remove();
	document.querySelectorAll("a, button").forEach((e) => { if (/VR/.test(e.textContent)) e.remove(); });
	const [width, height] = preset.size ?? [1600, 1000];
	renderer.setPixelRatio(1);
	renderer.setSize(width, height);
	camera.aspect = width / height;
	window.addEventListener("resize", () => { renderer.setSize(width, height); camera.aspect = width / height; camera.updateProjectionMatrix(); });
	params.remoteView = false;

	/// Camera
	const c = preset.camera ?? {};
	if (c.fov) camera.fov = c.fov;
	camera.updateProjectionMatrix();
	if (c.position) camera.position.copy(v3(c.position));
	if (c.target) desktop.controls.target.copy(v3(c.target));
	desktop.controls.update();
	desktop.enabled = false;

	/// HoloSphere state
	const d = preset.display ?? {}, v = preset.viewport ?? {};
	if (d.position) holoSphere.displayPosition = v3(d.position);
	if (d.radius) holoSphere.displayRadius = d.radius;
	if (v.position) holoSphere.viewportPosition = v3(v.position);
	if (v.radius) holoSphere.viewportRadius = v.radius;
	if (v.rotation) holoSphere.viewportRotation = axisAngle(v.rotation);
	gui.syncFrom();
	app.setStage(preset.stage ?? "embedded");
	if (preset.frameResolution) Object.assign(frameSources.local, { width: preset.frameResolution, height: preset.frameResolution });
	params.source = "local";
	params.frameEye = preset.eye ? lookCamera(preset.eye, width / height) : null;
	if (preset.background) scene.background = new THREE.Color(preset.background);

	/// Overlays
	const show = { sphere: true, helpers: false, frustum: false, eye: false, grid: true, pedestal: true, pointer: false, ...preset.show };
	displays.left.sphere.visible = true; // carries the helpers; the translucent mesh is hidden below if asked
	displays.left.sphere.children[0].visible = show.sphere;
	displays.left.helpers.visible = show.helpers;
	scene.children.filter((o) => o.type === "GridHelper").forEach((g) => (g.visible = show.grid));
	pedestal.visible = show.pedestal;

	const overlay = new THREE.Group();
	scene.add(overlay);
	if (show.eye) {
		const eye = new THREE.Mesh(new THREE.SphereGeometry(0.02, 24, 24), new THREE.MeshBasicMaterial({ color: 0x1f1f1e }));
		eye.position.copy((params.frameEye ?? camera).position);
		overlay.add(eye);
	}

	// Frustum of the frame's off-axis camera, remote -> local: near-to-far section (solid) and the rays
	// from the eye to the quad corners (faint).
	let section, apex;
	if (show.frustum) {
		section = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0x7048e8 }));
		section.geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(EDGES.length * 3), 3));
		apex = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0x7048e8, transparent: true, opacity: 0.4 }));
		apex.geometry.setAttribute("position", new THREE.BufferAttribute(new Float32Array(8 * 3), 3));
		section.frustumCulled = apex.frustumCulled = false;
		overlay.add(section, apex);
	}
	const updateFrustum = () => {
		const frame = frames.left;
		if (!frame.invView) return;
		const toRemote = frame.invView.clone().multiply(frame.invProjection);
		const p = new THREE.Vector3();
		const toLocal = (i) => holoSphere.remoteToLocal(p.copy(NDC_CORNERS[i]).applyMatrix4(toRemote));
		const s = section.geometry.attributes.position;
		EDGES.forEach((corner, i) => { toLocal(corner); s.setXYZ(i, p.x, p.y, p.z); });
		s.needsUpdate = true;
		const eye = holoSphere.remoteToLocal(new THREE.Vector3().setFromMatrixPosition(frame.invView));
		const a = apex.geometry.attributes.position;
		[0, 1, 2, 3].forEach((corner, i) => { a.setXYZ(2 * i, eye.x, eye.y, eye.z); toLocal(corner); a.setXYZ(2 * i + 1, p.x, p.y, p.z); });
		a.needsUpdate = true;
	};

	if (preset.probe) {
		const probe = new THREE.Mesh(
			new THREE.SphereGeometry(preset.probe.radius ?? 0.08, 48, 48),
			new THREE.MeshStandardMaterial({ color: preset.probe.color ?? 0xe8590c, roughness: 0.5 }),
		);
		probe.position.copy(v3(preset.probe.position));
		overlay.add(probe);
	}

	app.pointer.visible = false;
	app.onFrame.push(() => {
		if (show.frustum) updateFrustum();
		if (!show.pointer) app.pointer.visible = false;
	});

	/// Capture
	const capture = async ({ save = true } = {}) => {
		for (let i = 0; i < 3; i++) app.step(); // frame requested, display updated, picking done
		const url = renderer.domElement.toDataURL("image/png"); // right after the render, same task
		if (!save) return url;
		const blob = await (await fetch(url)).blob();
		try {
			const r = await fetch(`/__save?file=${encodeURIComponent(`figures/out/${preset.id}.png`)}`, { method: "POST", body: blob });
			if (r.ok) return `figures/out/${preset.id}.png`;
		} catch { /* no save endpoint: download instead */ }
		const a = Object.assign(document.createElement("a"), { href: url, download: `${preset.id}.png` });
		a.click();
		return `downloaded ${preset.id}.png`;
	};
	window.addEventListener("keydown", (e) => { if (e.key === "p" || e.key === "P") capture().then((r) => console.log(r)); });

	app.figure = { id: preset.id, preset, capture };
	return app.figure;
}
