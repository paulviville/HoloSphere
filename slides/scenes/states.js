/**
 * states — an eye walking into the sphere. Left: third-person view with the tangent cone and
 * circle (orange), the quad and its off-axis frustum (purple). Right: what the eye sees.
 * The eye moves on a line towards the centre, yawed slightly so the near / in quads follow the
 * eye camera rather than the sphere.
 *
 * Options: { readout: "elementId", yaw (deg), play }
 * Events: distance(L in radii, stops autoplay) · play(bool)
 */
import { THREE, COLORS, SphereView, FrustumLines } from "./common.js";

export default async function create(ctx) {
	const o = ctx.options ?? {};
	const view = await new SphereView(ctx, { pedestal: false, frameSize: 1024, camera: { position: [2.7, 2.1, 2.2], target: [0.1, 0.8, 0.55], fov: 40 } }).init();
	const { holoSphere, display, scene } = view;
	const centre = holoSphere.displayPosition;
	const radius = holoSphere.displayRadius;

	const frustum = new FrustumLines(COLORS.quad);
	scene.add(frustum.group);
	const eyeMarker = new THREE.Mesh(new THREE.SphereGeometry(0.025, 20, 14), new THREE.MeshBasicMaterial({ color: COLORS.ink }));
	scene.add(eyeMarker);
	display.eyeMarker.visible = false;

	const eyeCamera = new THREE.PerspectiveCamera(50, 1, 0.01, 50);
	const dir = new THREE.Vector3(0.25, 0.15, 1).normalize(); // centre -> eye path
	const yaw = THREE.MathUtils.degToRad(o.yaw ?? 12);
	const readout = o.readout ? document.getElementById(o.readout) : null;

	let L = 3, playing = o.play ?? true, t = 0;
	const lAt = (time) => 1.95 + 1.45 * Math.cos(time * 0.35); // 0.5 … 3.4 radii

	function placeEye() {
		eyeCamera.position.copy(centre).addScaledVector(dir, L * radius);
		eyeCamera.lookAt(centre);
		eyeCamera.rotateY(L < Math.SQRT2 ? yaw : 0);
		eyeCamera.updateMatrixWorld();
		eyeMarker.position.copy(eyeCamera.position);
	}

	const third = view.camera;
	let width = 1, height = 1;
	return {
		scene,
		camera: third,
		resize(w, h) { width = w; height = h; },
		update(dt) {
			if (playing) { t += dt; L = lAt(t); }
			placeEye();
		},
		render(r, { width: w, height: h }) {
			// Two separate framed panes: third person (left), the eye's view (right, smaller, centred).
			const border = Math.max(1, Math.round(h / 360));
			const gap = Math.round(w * 0.03);
			const left = { x: border, y: border, w: Math.round(w * 0.6) - 2 * border, h: h - 2 * border };
			const rw = w - left.w - 2 * border - gap - 2 * border, rh = Math.round(h * 0.78);
			const right = { x: w - rw - border, y: Math.round((h - rh) / 2), w: rw, h: rh };

			eyeCamera.aspect = right.w / right.h;
			eyeCamera.updateProjectionMatrix();
			view.requestFrame(r, eyeCamera);
			if (readout) readout.textContent = `L = ${L.toFixed(2)} · ${view.status}`;

			const autoClear = r.autoClear; r.autoClear = false;
			const clearColor = r.getClearColor(new THREE.Color()), clearAlpha = r.getClearAlpha();
			const fill = (x, y, ww, hh, color) => { r.setScissor(x, y, ww, hh); r.setViewport(x, y, ww, hh); r.setClearColor(color, 1); r.clear(); };
			fill(0, 0, w, h, COLORS.surface);
			for (const p of [left, right]) fill(p.x - border, p.y - border, p.w + 2 * border, p.h + 2 * border, 0xd6d4cf); // frames
			const pane = (p) => { fill(p.x, p.y, p.w, p.h, COLORS.background); };

			// Left: third person, helpers on.
			third.aspect = left.w / left.h; third.updateProjectionMatrix();
			display.helpers.visible = true;
			display.update(third.position);
			frustum.update(holoSphere, view.frame);
			frustum.group.visible = eyeMarker.visible = true;
			pane(left);
			r.render(scene, third);

			// Right: the eye's view.
			display.helpers.visible = false;
			frustum.group.visible = eyeMarker.visible = false;
			display.update(eyeCamera.position);
			pane(right);
			r.render(scene, eyeCamera);
			r.setClearColor(clearColor, clearAlpha);
			r.autoClear = autoClear;
			r.setScissor(0, 0, w, h); r.setViewport(0, 0, w, h);
		},
		events: {
			distance(v) { playing = false; L = Number(v); },
			play(v) { playing = v === undefined ? !playing : !!v; },
		},
	};
}
