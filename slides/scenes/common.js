/**
 * Shared code for the HoloSphere slide scenes (reveal-three modules). Same structure as HoloCube's deck.
 *
 * - getRemote(): the remote scene (Venice mask), loaded once for the whole deck.
 * - getGroup(name): a HoloSphere shared by several canvases (one Tl / Tr, annotations in remote
 *   space, the eye and frame of every local view so a remote view can draw their quad cameras).
 * - SphereView: a local scene with a HoloSphere display running the real pipeline (../../src/):
 *   quad camera for the eye, in-process frame, spherical filter + depth embedding, optional
 *   picking (Shift+click annotates), annotations, moving local probe spheres.
 * - RemoteView: the remote scene with the viewport sphere, each user's quad camera and the annotations.
 *
 * The plugin shares one WebGLRenderer between all canvases and sets the viewport / scissor before
 * render(); the frame source restores the default target, which restores that viewport.
 */
import * as THREE from "../../three/three.module.js";
import { OrbitControls } from "../../three/controls/OrbitControls.js";
import HoloSphere from "../../src/HoloSphere.js";
import HoloSphereDisplay from "../../src/HoloSphereDisplay.js";
import FaceFrame from "../../src/frames/FaceFrame.js";
import LocalFrameSource from "../../src/frames/LocalFrameSource.js";
import Picker from "../../src/Picker.js";
import { createRemoteScene } from "../../src/scene/remoteScene.js";
import { stageById } from "../../src/render/stages.js";

export { THREE, HoloSphere };

export const COLORS = { local: 0x2a78d6, remote: 0xeb6834, ink: 0x1f1f1e, quad: 0x7048e8, cone: 0xd9480f, marker: 0xc92a2a, userB: 0x7048e8, background: 0xffffff, surface: 0xfcfcfb };

let remotePromise = null;
export function getRemote() {
	remotePromise ??= createRemoteScene(new URL("../../", import.meta.url).href);
	return remotePromise;
}

/// Shared HoloSphere groups
const DISPLAY = { position: [0, 0.75, 0], radius: 0.5 };
const groups = new Map();
export function getGroup(name, { display = DISPLAY, viewport = {} } = {}) {
	if (!groups.has(name)) {
		const holoSphere = new HoloSphere();
		holoSphere.displayPosition = new THREE.Vector3(...(display.position ?? DISPLAY.position));
		holoSphere.displayRadius = display.radius ?? DISPLAY.radius;
		if (viewport.radius) holoSphere.viewportRadius = viewport.radius;
		groups.set(name, { name, holoSphere, annotations: [], eyes: new Map(), home: { displayRadius: holoSphere.displayRadius, viewportRadius: holoSphere.viewportRadius } });
	}
	return groups.get(name);
}

/** Smoothly animate numeric values (fragment-driven changes). */
export function tween(from, to, seconds, apply) {
	const start = performance.now();
	const step = () => {
		const t = Math.min(1, (performance.now() - start) / (seconds * 1000));
		const k = t * t * (3 - 2 * t);
		const v = {};
		for (const key of Object.keys(to)) v[key] = from[key] + (to[key] - from[key]) * k;
		apply(v);
		if (t < 1) requestAnimationFrame(step);
	};
	step();
}

const NDC = [];
for (const z of [-1, 1]) for (const y of [-1, 1]) for (const x of [-1, 1]) NDC.push(new THREE.Vector3(x, y, z));
const EDGES = [0, 1, 2, 3, 0, 2, 1, 3, 4, 5, 6, 7, 4, 6, 5, 7, 0, 4, 1, 5, 2, 6, 3, 7];

/** Frustum of a frame's camera (quad to far plane, plus rays from the eye), in local or remote space. */
export class FrustumLines {
	group = new THREE.Group();
	constructor(color = COLORS.quad, opacity = 1) {
		const make = (n, o) => {
			const g = new THREE.BufferGeometry();
			g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
			const l = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color, transparent: o < 1, opacity: o }));
			l.frustumCulled = false;
			this.group.add(l);
			return l;
		};
		this.section = make(EDGES.length, opacity);
		this.rays = make(8, opacity * 0.4);
	}
	update(holoSphere, frame, space = "local") {
		if (!frame.invView) return;
		const toRemote = frame.invView.clone().multiply(frame.invProjection);
		const p = new THREE.Vector3();
		const place = (i) => {
			p.copy(NDC[i]).applyMatrix4(toRemote);
			return space === "local" ? holoSphere.remoteToLocal(p) : p;
		};
		const s = this.section.geometry.attributes.position;
		EDGES.forEach((c, i) => { place(c); s.setXYZ(i, p.x, p.y, p.z); });
		s.needsUpdate = true;
		const eye = new THREE.Vector3().setFromMatrixPosition(frame.invView);
		if (space === "local") holoSphere.remoteToLocal(eye);
		const r = this.rays.geometry.attributes.position;
		[0, 1, 2, 3].forEach((c, i) => { r.setXYZ(2 * i, eye.x, eye.y, eye.z); place(c); r.setXYZ(2 * i + 1, p.x, p.y, p.z); });
		r.needsUpdate = true;
	}
}

const markerGeometry = new THREE.SphereGeometry(1, 16, 12);
const markerMaterial = new THREE.MeshBasicMaterial({ color: COLORS.marker });

/** Annotation markers, shown in local space (hidden outside the sphere) or in remote space. */
class Markers {
	group = new THREE.Group();
	constructor(radius) { this.radius = radius; }
	update(annotations, holoSphere, space) {
		while (this.group.children.length < annotations.length) this.group.add(new THREE.Mesh(markerGeometry, markerMaterial));
		this.group.children.forEach((m, i) => {
			const a = annotations[i];
			m.visible = !!a;
			if (!a) return;
			if (space === "local") {
				const model = holoSphere.remoteToModel(a.clone());
				m.visible = HoloSphere.isInside(model);
				m.position.copy(holoSphere.modelToLocal(model));
				m.scale.setScalar(this.radius * holoSphere.displayRadius);
			} else {
				m.position.copy(a);
				m.scale.setScalar(this.radius * holoSphere.viewportRadius);
			}
		});
	}
}

/**
 * SphereView — options: group, camera {position, target, fov}, autoOrbit (rad/s), interactive,
 * picking, stage, grid, pedestal, probes [{position, radius, motion: [dx, dy, dz], speed}],
 * frameSize, color (this user's colour in remote views), annotations [[x, y, z] remote].
 */
export class SphereView {
	static #count = 0;

	constructor(ctx, options = {}) {
		this.id = `view-${++SphereView.#count}`;
		this.options = options;
		this.group = getGroup(options.group ?? this.id, options);
		this.holoSphere = this.group.holoSphere;
		this.frameSize = options.frameSize ?? 1024;
		this.frameId = 0;
		this.autoOrbit = options.autoOrbit ?? 0;
		this.time = 0;
		if (options.annotations) this.group.annotations = options.annotations.map((a) => new THREE.Vector3(...a));

		const scene = (this.scene = new THREE.Scene());
		scene.background = new THREE.Color(COLORS.background);
		scene.add(new THREE.HemisphereLight(0xffffff, 0x9a9a9a, 2.0));
		const sun = new THREE.DirectionalLight(0xffffff, 1.2);
		sun.position.set(2, 4, 3);
		scene.add(sun);
		this.grid = new THREE.GridHelper(10, 20, 0xb5b4ae, 0xdedcd6);
		this.grid.visible = options.grid ?? true;
		scene.add(this.grid);

		this.frame = new FaceFrame("left", "x");
		this.display = new HoloSphereDisplay(this.holoSphere, this.frame);
		scene.add(this.display.sphere, this.display.faces);
		this.setStage(options.stage ?? "embedded");

		// Decorative pedestal, as in the app (not attached to the display).
		const pg = new THREE.CylinderGeometry(0.5, 1.0, 0.5, 8, 1);
		this.pedestal = new THREE.Group();
		this.pedestal.add(new THREE.Mesh(pg, new THREE.MeshLambertMaterial({ color: 0x5f5e5a })), new THREE.LineSegments(new THREE.EdgesGeometry(pg), new THREE.LineBasicMaterial({ color: COLORS.local })));
		this.pedestal.scale.setScalar(0.5);
		this.pedestal.position.set(0, 0.125, 0);
		this.pedestal.visible = options.pedestal ?? true;
		scene.add(this.pedestal);

		// Local probe spheres (occlusion), optionally moving.
		const probeColors = [0xe8590c, 0x2b8a3e, 0x1c7ed6];
		this.probes = (options.probes ?? []).map((p, i) => {
			const mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), new THREE.MeshStandardMaterial({ color: p.color ?? probeColors[i % 3], roughness: 0.45 }));
			mesh.scale.setScalar(p.radius ?? 0.07);
			mesh.position.set(...p.position);
			scene.add(mesh);
			return { mesh, home: new THREE.Vector3(...p.position), motion: new THREE.Vector3(...(p.motion ?? [0, 0, 0])), speed: p.speed ?? 0.8, phase: i * 2.1 };
		});

		this.markers = new Markers(0.05);
		scene.add(this.markers.group);
		this.pointer = new THREE.Mesh(new THREE.SphereGeometry(0.012, 16, 12), new THREE.MeshBasicMaterial({ color: COLORS.marker }));
		this.pointer.visible = false;
		scene.add(this.pointer);

		const cam = options.camera ?? {};
		this.camera = new THREE.PerspectiveCamera(cam.fov ?? 45, 16 / 9, 0.01, 50);
		this.camera.position.set(...(cam.position ?? [1.3, 1.3, 1.9]));
		this.target = new THREE.Vector3(...(cam.target ?? [0, 0.75, 0]));
		this.camera.lookAt(this.target);
		this.home = this.camera.position.clone();
		if (options.interactive) {
			this.controls = new OrbitControls(this.camera, ctx.canvas);
			this.controls.target.copy(this.target);
			this.controls.enableDamping = true;
			this.controls.update();
			ctx.canvas.style.cursor = "grab";
		}
		if (options.picking) {
			const canvas = ctx.canvas;
			const ndc = (e) => {
				const r = canvas.getBoundingClientRect();
				return new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
			};
			canvas.addEventListener("pointermove", (e) => { this.mouse = ndc(e); });
			canvas.addEventListener("pointerleave", () => { this.mouse = null; });
			canvas.addEventListener("pointerdown", (e) => { if (e.shiftKey) this.annotateRequested = true; });
		}
	}

	async init() {
		this.remote = await getRemote();
		return this;
	}

	setStage(id) { this.display.stage = stageById(id).value; }

	resize(w, h) { this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); }

	update(dt) {
		this.time += dt;
		if (this.autoOrbit) {
			const offset = this.camera.position.clone().sub(this.target);
			offset.applyAxisAngle(new THREE.Vector3(0, 1, 0), this.autoOrbit * dt);
			this.camera.position.copy(this.target).add(offset);
			this.camera.lookAt(this.target);
		}
		for (const p of this.probes) p.mesh.position.copy(p.home).addScaledVector(p.motion, Math.sin(this.time * p.speed + p.phase));
		this.controls?.update();
	}

	/** Request the frame for an eye camera (default: the view camera). */
	requestFrame(renderer, eyeCamera = this.camera) {
		this.frameSource ??= new LocalFrameSource(renderer, this.remote.scene, { width: this.frameSize, height: this.frameSize });
		eyeCamera.updateMatrixWorld();
		const qc = this.holoSphere.quadCamera(eyeCamera);
		this.status = qc.status;
		this.frameSource.request(this.frame, qc, ++this.frameId);
		this.group.eyes.set(this.id, { position: eyeCamera.position.clone(), color: this.options.color ?? COLORS.local, frame: this.frame });
		return qc;
	}

	render(renderer) {
		this.camera.updateMatrixWorld();
		this.requestFrame(renderer);
		this.display.update(this.camera.position);
		this.markers.update(this.group.annotations, this.holoSphere, "local");

		this.pointer.visible = false;
		if (this.options.picking && this.mouse) {
			const rc = new THREE.Raycaster();
			rc.setFromCamera(this.mouse, this.camera);
			this.picker ??= new Picker(renderer, { width: 512, height: 512 });
			this.display.setPickingRay(rc.ray.origin, rc.ray.direction, 0.006);
			const hit = this.picker.pick(this.display, this.camera, rc.ray.origin);
			if (hit) {
				this.pointer.position.copy(hit);
				this.pointer.visible = true;
				if (this.annotateRequested) this.group.annotations.push(this.holoSphere.localToRemote(hit.clone()));
			}
		}
		this.annotateRequested = false;
		renderer.render(this.scene, this.camera);
	}

	dispose() {
		this.frameSource?.dispose();
		this.controls?.dispose();
		this.group.eyes.delete(this.id);
	}

	/** reveal-three instance; `events` are merged with the common ones. */
	instance(events = {}) {
		const view = this, h = this.holoSphere;
		const zoomTo = (zoom, seconds = 1.2) => {
			const from = view.group.home.viewportRadius / h.viewportRadius;
			tween({ zoom: from }, { zoom }, seconds, ({ zoom: z }) => { h.viewportRadius = view.group.home.viewportRadius / z; });
		};
		return {
			scene: view.scene,
			camera: view.camera,
			resize: (w, hh) => view.resize(w, hh),
			update: (dt) => view.update(dt),
			render: (r) => view.render(r),
			dispose: () => view.dispose(),
			leave: () => view.group.eyes.delete(view.id),
			view,
			events: {
				stage: (id) => view.setStage(id),
				orbit: (v) => { view.autoOrbit = v === true ? 0.18 : v === false ? 0 : v; },
				zoomTo: ({ zoom, seconds }) => zoomTo(zoom, seconds),
				zoom: ({ value }) => { h.viewportRadius = view.group.home.viewportRadius / Number(value); },
				size: ({ value }) => { h.displayRadius = Number(value); },
				pan: ({ value }) => { const p = h.viewportPosition; h.viewportPosition = new THREE.Vector3(Number(value), p.y, p.z); },
				annotations: (list) => { view.group.annotations = (list ?? []).map((a) => new THREE.Vector3(...a)); },
				clearAnnotations: () => { view.group.annotations.length = 0; },
				resetView: () => {
					view.camera.position.copy(view.home);
					view.controls?.target.copy(view.target);
					h.displayRadius = view.group.home.displayRadius;
					h.viewportRadius = view.group.home.viewportRadius;
					h.viewportPosition = new THREE.Vector3();
				},
				...events,
			},
		};
	}
}

/**
 * RemoteView — the remote scene plus an overlay: viewport sphere (Tr), the quad camera of every
 * local view of the group (one colour per user), the stored annotation positions (remote space).
 * The overlay is a diagram only: the remote renderer never draws annotations.
 */
export class RemoteView {
	constructor(ctx, options = {}) {
		this.options = options;
		this.group = getGroup(options.group, options);
		this.overlay = new THREE.Scene();

		this.viewportSphere = new THREE.Group();
		this.viewportSphere.add(
			new THREE.LineSegments(new THREE.WireframeGeometry(new THREE.SphereGeometry(1, 24, 12)), new THREE.LineBasicMaterial({ color: COLORS.remote, transparent: true, opacity: 0.25 })),
			new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24), new THREE.MeshBasicMaterial({ color: COLORS.remote, transparent: true, opacity: 0.06, depthWrite: false })),
		);
		this.viewportSphere.matrixAutoUpdate = false;
		this.overlay.add(this.viewportSphere);

		this.grid = new THREE.GridHelper(6, 24, 0xd6c8bf, 0xe9e1db);
		this.grid.position.y = -1.25;
		this.overlay.add(this.grid);

		this.frusta = new Map();
		this.eyes = new Map();
		this.markers = new Markers(0.05);
		this.overlay.add(this.markers.group);

		const cam = options.camera ?? {};
		this.camera = new THREE.PerspectiveCamera(cam.fov ?? 42, 16 / 9, 0.01, 60);
		this.camera.position.set(...(cam.position ?? [3.4, 2.2, 4.4]));
		this.target = new THREE.Vector3(...(cam.target ?? [0, 0.1, 0]));
		this.camera.lookAt(this.target);
		if (options.interactive) {
			this.controls = new OrbitControls(this.camera, ctx.canvas);
			this.controls.target.copy(this.target);
			this.controls.enableDamping = true;
			this.controls.update();
			ctx.canvas.style.cursor = "grab";
		}
	}

	async init() {
		this.remote = await getRemote();
		return this;
	}

	update() {
		const h = this.group.holoSphere;
		this.viewportSphere.matrix.copy(h.Tr);
		this.markers.update(this.group.annotations, h, "remote");
		for (const [id, eye] of this.group.eyes) {
			if (!this.frusta.has(id)) {
				const lines = new FrustumLines(eye.color, 0.9);
				const sphere = new THREE.Mesh(new THREE.SphereGeometry(0.05, 16, 12), new THREE.MeshBasicMaterial({ color: eye.color }));
				this.frusta.set(id, lines);
				this.eyes.set(id, sphere);
				this.overlay.add(lines.group, sphere);
			}
			this.frusta.get(id).update(h, eye.frame, "remote");
			this.eyes.get(id).position.copy(h.localToRemote(eye.position.clone()));
		}
		for (const id of [...this.frusta.keys()]) {
			if (this.group.eyes.has(id)) continue;
			this.overlay.remove(this.frusta.get(id).group, this.eyes.get(id));
			this.frusta.delete(id);
			this.eyes.delete(id);
		}
		this.controls?.update();
	}

	render(renderer) {
		renderer.render(this.remote.scene, this.camera);
		const autoClear = renderer.autoClear;
		renderer.autoClear = false;
		renderer.render(this.overlay, this.camera);
		renderer.autoClear = autoClear;
	}

	instance() {
		const view = this;
		return {
			scene: view.overlay, // never the shared remote scene: the plugin disposes inst.scene
			camera: view.camera,
			resize: (w, h) => { view.camera.aspect = w / h; view.camera.updateProjectionMatrix(); },
			update: () => view.update(),
			render: (r) => view.render(r),
			dispose: () => view.controls?.dispose(),
			view,
			events: {},
		};
	}
}
