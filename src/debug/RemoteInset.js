/**
 * RemoteInset — a corner view of the remote scene (desktop debug view, replaces the draft's pop-up
 * windows), bottom-left: the viewport sphere (Tr), the eye's camera frustum (from the left eye's frame) and the
 * annotations, seen from a camera slowly orbiting the viewport.
 */
import * as THREE from "../../three/three.module.js";

const NDC = [];
for (const z of [-1, 1]) for (const y of [-1, 1]) for (const x of [-1, 1]) NDC.push(new THREE.Vector3(x, y, z));
const EDGES = [0, 1, 2, 3, 0, 2, 1, 3, 4, 5, 6, 7, 4, 6, 5, 7, 0, 4, 1, 5, 2, 6, 3, 7];

export default class RemoteInset {
	#overlay = new THREE.Scene();
	#camera = new THREE.PerspectiveCamera(45, 1, 0.01, 200);
	#viewport;
	#frustum;
	#eye;
	#markers = new THREE.Group();
	#angle = 0.8;

	constructor(holoSphere, remoteScene, frame, annotations) {
		this.holoSphere = holoSphere;
		this.remoteScene = remoteScene;
		this.frame = frame;
		this.annotations = annotations;

		this.#viewport = new THREE.Mesh(
			new THREE.SphereGeometry(1, 32, 16),
			new THREE.MeshBasicMaterial({ color: 0xeb6834, wireframe: true, transparent: true, opacity: 0.25 }),
		);
		this.#viewport.matrixAutoUpdate = false;
		const g = new THREE.BufferGeometry();
		g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(EDGES.length * 3), 3));
		this.#frustum = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0x2a78d6 }));
		this.#frustum.frustumCulled = false;
		this.#eye = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), new THREE.MeshBasicMaterial({ color: 0x2a78d6 }));
		this.#overlay.add(this.#viewport, this.#frustum, this.#eye, this.#markers);
	}

	#update(dt) {
		const h = this.holoSphere;
		const r = h.viewportRadius;
		this.#viewport.matrix.copy(h.Tr);
		this.#angle += dt * 0.15;
		const c = h.viewportPosition;
		this.#camera.position.set(c.x + Math.cos(this.#angle) * 5 * r, c.y + 2.2 * r, c.z + Math.sin(this.#angle) * 5 * r);
		this.#camera.lookAt(c);

		const f = this.frame;
		this.#frustum.visible = this.#eye.visible = f.depth !== null;
		if (f.depth) {
			const toRemote = f.invView.clone().multiply(f.invProjection);
			const p = new THREE.Vector3();
			const s = this.#frustum.geometry.attributes.position;
			EDGES.forEach((corner, i) => { p.copy(NDC[corner]).applyMatrix4(toRemote); s.setXYZ(i, p.x, p.y, p.z); });
			s.needsUpdate = true;
			this.#eye.position.setFromMatrixPosition(f.invView);
			this.#eye.scale.setScalar(0.05 * r);
		}

		const list = this.annotations.remotePositions;
		while (this.#markers.children.length < list.length) this.#markers.add(new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), new THREE.MeshBasicMaterial({ color: 0xc92a2a })));
		this.#markers.children.forEach((m, i) => { m.position.copy(list[i]); m.scale.setScalar(0.03 * r); });
	}

	/** Draw into the bottom-left corner of the current (default) framebuffer. */
	render(renderer, dt) {
		this.#update(dt);
		const size = renderer.getDrawingBufferSize(new THREE.Vector2()).divideScalar(renderer.getPixelRatio());
		const w = Math.round(size.x * 0.3), h = Math.round(w * 0.75), m = 12;
		const x = m, y = m;
		this.#camera.aspect = w / h;
		this.#camera.updateProjectionMatrix();
		renderer.setScissorTest(true);
		renderer.setScissor(x, y, w, h);
		renderer.setViewport(x, y, w, h);
		renderer.clear();
		renderer.render(this.remoteScene, this.#camera);
		renderer.render(this.#overlay, this.#camera);
		renderer.setScissorTest(false);
		renderer.setViewport(0, 0, size.x, size.y);
	}
}
