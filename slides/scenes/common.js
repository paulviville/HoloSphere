/**
 * Shared code for the HoloSphere slide scenes (reveal-three modules).
 *
 * - getRemote(): the remote scene (Venice mask), loaded once for the whole deck.
 * - SphereView: a local scene with a HoloSphere display running the real pipeline (../../src/):
 *   quad camera for an eye, in-process frame, spherical filter + depth embedding. The eye is the
 *   view camera (first person) or a separate eye camera (third person, with helpers and frustum).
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
import { createRemoteScene } from "../../src/scene/remoteScene.js";
import { stageById } from "../../src/render/stages.js";

export { THREE, HoloSphere };

export const COLORS = { local: 0x2a78d6, remote: 0xeb6834, ink: 0x1f1f1e, quad: 0x7048e8, cone: 0xd9480f, background: 0xffffff, surface: 0xfcfcfb };

let remotePromise = null;
export function getRemote() {
	remotePromise ??= createRemoteScene(new URL("../../", import.meta.url).href);
	return remotePromise;
}

const NDC = [];
for (const z of [-1, 1]) for (const y of [-1, 1]) for (const x of [-1, 1]) NDC.push(new THREE.Vector3(x, y, z));
const EDGES = [0, 1, 2, 3, 0, 2, 1, 3, 4, 5, 6, 7, 4, 6, 5, 7, 0, 4, 1, 5, 2, 6, 3, 7];

/** Frustum of a frame's camera (quad to far plane, plus rays from the eye), in local space. */
export class FrustumLines {
	group = new THREE.Group();
	constructor(color = COLORS.quad) {
		const make = (n, opacity) => {
			const g = new THREE.BufferGeometry();
			g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
			const l = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color, transparent: opacity < 1, opacity }));
			l.frustumCulled = false;
			this.group.add(l);
			return l;
		};
		this.section = make(EDGES.length, 1);
		this.rays = make(8, 0.4);
	}
	update(holoSphere, frame) {
		if (!frame.invView) return;
		const toRemote = frame.invView.clone().multiply(frame.invProjection);
		const p = new THREE.Vector3();
		const place = (i) => holoSphere.remoteToLocal(p.copy(NDC[i]).applyMatrix4(toRemote));
		const s = this.section.geometry.attributes.position;
		EDGES.forEach((c, i) => { place(c); s.setXYZ(i, p.x, p.y, p.z); });
		s.needsUpdate = true;
		const eye = holoSphere.remoteToLocal(new THREE.Vector3().setFromMatrixPosition(frame.invView));
		const r = this.rays.geometry.attributes.position;
		[0, 1, 2, 3].forEach((c, i) => { r.setXYZ(2 * i, eye.x, eye.y, eye.z); place(c); r.setXYZ(2 * i + 1, p.x, p.y, p.z); });
		r.needsUpdate = true;
	}
}

/**
 * SphereView — options: camera {position, target, fov}, autoOrbit (rad/s), interactive, stage,
 * grid, pedestal, probe {position, radius}, frameSize, display {position, radius}, viewport {radius}.
 */
export class SphereView {
	constructor(ctx, options = {}) {
		this.options = options;
		this.holoSphere = new HoloSphere();
		const d = options.display ?? {};
		this.holoSphere.displayPosition = new THREE.Vector3(...(d.position ?? [0, 0.75, 0]));
		this.holoSphere.displayRadius = d.radius ?? 0.5;
		if (options.viewport?.radius) this.holoSphere.viewportRadius = options.viewport.radius;
		this.frameSize = options.frameSize ?? 1024;
		this.frameId = 0;
		this.autoOrbit = options.autoOrbit ?? 0;

		const scene = (this.scene = new THREE.Scene());
		scene.background = new THREE.Color(COLORS.background);
		scene.add(new THREE.HemisphereLight(0xffffff, 0x9a9a9a, 2.0));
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

		this.probe = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), new THREE.MeshStandardMaterial({ color: 0xe8590c, roughness: 0.45 }));
		this.probe.visible = !!options.probe;
		if (options.probe) { this.probe.position.set(...options.probe.position); this.probe.scale.setScalar(options.probe.radius ?? 0.07); }
		scene.add(this.probe);

		const cam = options.camera ?? {};
		this.camera = new THREE.PerspectiveCamera(cam.fov ?? 45, 16 / 9, 0.01, 50);
		this.camera.position.set(...(cam.position ?? [1.3, 1.3, 1.9]));
		this.target = new THREE.Vector3(...(cam.target ?? [0, 0.75, 0]));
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

	setStage(id) { this.display.stage = stageById(id).value; }

	resize(w, h) { this.camera.aspect = w / h; this.camera.updateProjectionMatrix(); }

	update(dt) {
		if (this.autoOrbit) {
			const offset = this.camera.position.clone().sub(this.target);
			offset.applyAxisAngle(new THREE.Vector3(0, 1, 0), this.autoOrbit * dt);
			this.camera.position.copy(this.target).add(offset);
			this.camera.lookAt(this.target);
		}
		this.controls?.update();
	}

	/** Request the frame for an eye camera (default: the view camera) and update the display. */
	requestFrame(renderer, eyeCamera = this.camera) {
		this.frameSource ??= new LocalFrameSource(renderer, this.remote.scene, { width: this.frameSize, height: this.frameSize });
		eyeCamera.updateMatrixWorld();
		const qc = this.holoSphere.quadCamera(eyeCamera);
		this.status = qc.status;
		this.frameSource.request(this.frame, qc, ++this.frameId);
		return qc;
	}

	render(renderer) {
		this.camera.updateMatrixWorld();
		this.requestFrame(renderer);
		this.display.update(this.camera.position);
		renderer.render(this.scene, this.camera);
	}

	/** reveal-three instance */
	instance() {
		return {
			scene: this.scene,
			camera: this.camera,
			resize: (w, h) => this.resize(w, h),
			update: (dt) => this.update(dt),
			render: (r) => this.render(r),
			events: {
				stage: (id) => this.setStage(id),
				orbit: (v) => { this.autoOrbit = v === true ? 0.18 : v === false ? 0 : v; },
				viewportRadius: (r) => { this.holoSphere.viewportRadius = r; },
				probe: (on) => { this.probe.visible = !!on; },
			},
		};
	}
}
