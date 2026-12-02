/**
 * HoloSphereDisplay — the visible objects of the HoloSphere for one eye:
 *   - `sphere`:  translucent sphere marking the display volume (drawn from inside when the eye is in),
 *   - `faces`:   the quad carrying the remote frame (named like HoloCube's so the Picker works as is),
 *   - `helpers`: debug geometry of the frame's eye: tangent circle, tangent cone, quad outline.
 *
 * The quad is placed from the frame's own camera (its near-plane corners), not from the current
 * eye: a late frame stays on the quad it was rendered for, and its texels are reconstructed with
 * the same camera.
 */
import * as THREE from "../three/three.module.js";
import HoloSphere from "./HoloSphere.js";
import QuadMaterial from "./materials/QuadMaterial.js";
import PickingMaterial from "./materials/PickingMaterial.js";

const NDC_CORNERS = [[-1, -1], [1, -1], [-1, 1], [1, 1]]; // bottom-left, bottom-right, top-left, top-right

export default class HoloSphereDisplay {
	#holoSphere;
	#frame;
	#materials = { display: new QuadMaterial(), picking: new PickingMaterial() };
	#quad;
	#sphereMesh;

	sphere = new THREE.Group();
	faces = new THREE.Group();
	helpers = new THREE.Group();

	/**
	 * @param {import("./HoloSphere.js").default} holoSphere
	 * @param {import("./frames/FaceFrame.js").default} frame  the eye's frame
	 */
	constructor(holoSphere, frame, { color = 0x2a78d6 } = {}) {
		this.#holoSphere = holoSphere;
		this.#frame = frame;

		this.#sphereMesh = new THREE.Mesh(
			new THREE.SphereGeometry(1, 48, 32),
			new THREE.MeshLambertMaterial({ color: 0xdddddd, transparent: true, opacity: 0.15, depthWrite: false }),
		);
		const equator = new THREE.LineLoop(
			new THREE.BufferGeometry().setFromPoints(new THREE.EllipseCurve(0, 0, 1, 1).getPoints(96).map((p) => new THREE.Vector3(p.x, 0, p.y))),
			new THREE.LineBasicMaterial({ color }),
		);
		this.sphere.add(this.#sphereMesh, equator);

		// The quad: a unit plane whose matrix maps it onto the frame's near-plane corners.
		this.#quad = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), this.#materials.display);
		this.#quad.matrixAutoUpdate = false;
		this.#quad.frustumCulled = false;
		this.faces.add(this.#quad);

		// Helpers (model space, inside the sphere group): tangent circle, cone, quad outline.
		this.tangentCircle = new THREE.LineLoop(
			new THREE.BufferGeometry().setFromPoints(new THREE.EllipseCurve(0, 0, 1, 1).getPoints(96).map((p) => new THREE.Vector3(p.x, p.y, 0))),
			new THREE.LineBasicMaterial({ color: 0xd9480f }),
		);
		this.cone = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0xd9480f, transparent: true, opacity: 0.5 }));
		this.quadOutline = new THREE.LineLoop(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0x7048e8 }));
		this.eyeMarker = new THREE.Mesh(new THREE.SphereGeometry(0.04, 16, 12), new THREE.MeshBasicMaterial({ color: 0x1f1f1e }));
		this.helpers.add(this.tangentCircle, this.cone, this.quadOutline, this.eyeMarker);
		this.helpers.visible = false;
		this.sphere.add(this.helpers);
	}

	set picking(enabled) { this.#quad.material = enabled ? this.#materials.picking : this.#materials.display; }

	/** Pipeline stage (src/render/stages.js `value`). */
	set stage(value) { this.#materials.display.uniforms.stage.value = value; }

	setFaceLayer(layer) {
		this.faces.layers.set(layer);
		this.#quad.layers.set(layer);
	}

	setPickingRay(origin, direction, radius) {
		const u = this.#materials.picking.uniforms;
		u.rayOrigin.value.copy(origin);
		u.rayDirection.value.copy(direction).normalize();
		u.rayRadius.value = radius;
	}

	/**
	 * Sync with Tl / Tr and the current frame. Call once per rendered frame.
	 * @param {THREE.Vector3} [viewerLocal]  current viewer position: the sphere is drawn from inside when it is in
	 */
	update(viewerLocal) {
		const h = this.#holoSphere;
		this.sphere.position.copy(h.displayPosition);
		this.sphere.scale.setScalar(h.displayRadius);
		if (viewerLocal) {
			const inside = HoloSphere.isInside(h.localToModel(viewerLocal.clone()));
			this.#sphereMesh.material.side = inside ? THREE.BackSide : THREE.FrontSide;
		}

		const frame = this.#frame;
		this.#quad.visible = frame.visible && frame.depth !== null;
		if (!this.#quad.visible) return;

		// The frame's eye and near-plane corners, remote -> model -> local.
		const toRemote = frame.invView.clone().multiply(frame.invProjection);
		const cornersModel = NDC_CORNERS.map(([x, y]) => h.remoteToModel(new THREE.Vector3(x, y, -1).applyMatrix4(toRemote)));
		const cornersLocal = cornersModel.map((c) => h.modelToLocal(c.clone()));
		const eyeModel = h.remoteToModel(new THREE.Vector3().setFromMatrixPosition(frame.invView));

		const [bl, br, tl, tr] = cornersLocal;
		const xAxis = br.clone().sub(bl), yAxis = tl.clone().sub(bl);
		const zAxis = new THREE.Vector3().crossVectors(xAxis, yAxis).normalize();
		const centre = bl.clone().add(tr).multiplyScalar(0.5);
		this.#quad.matrix.makeBasis(xAxis, yAxis, zAxis).setPosition(centre);
		this.#quad.matrixWorldNeedsUpdate = true;

		const cone = HoloSphere.cone(eyeModel);
		for (const material of Object.values(this.#materials)) {
			const u = material.uniforms;
			if (u.tColor) u.tColor.value = frame.color;
			u.tDepth.value = frame.depth;
			u.invFaceProjection.value = frame.invProjection;
			u.invFaceView.value = frame.invView;
			u.TrInverse.value = h.TrInverse;
			u.Tl.value = h.Tl;
			u.frameEye.value = eyeModel;
			u.coneCos.value = cone.cos;
			u.coneHeight.value = cone.height;
			u.sphereOnly.value = !cone.outside;
		}

		if (this.helpers.visible) this.#updateHelpers(eyeModel, cone, cornersModel);
	}

	#updateHelpers(eyeModel, cone, cornersModel) {
		this.eyeMarker.position.copy(eyeModel);
		this.eyeMarker.scale.setScalar(1 / this.#holoSphere.displayRadius * 0.6);
		this.quadOutline.geometry.setFromPoints([cornersModel[0], cornersModel[1], cornersModel[3], cornersModel[2]]);
		this.tangentCircle.visible = this.cone.visible = cone.outside;
		if (!cone.outside) return;
		const n = eyeModel.clone().normalize();
		const H = Math.sqrt(1 - 1 / (cone.L * cone.L));
		this.tangentCircle.position.copy(n).multiplyScalar(1 / cone.L);
		this.tangentCircle.lookAt(eyeModel.clone().applyMatrix4(this.sphere.matrixWorld));
		this.tangentCircle.scale.setScalar(H);
		// Cone: lines from the eye to 8 points of the tangent circle.
		const right = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), n);
		if (right.lengthSq() < 1e-6) right.set(1, 0, 0);
		right.normalize();
		const up = new THREE.Vector3().crossVectors(n, right);
		const points = [];
		for (let i = 0; i < 8; i++) {
			const a = (i / 8) * Math.PI * 2;
			points.push(eyeModel, n.clone().multiplyScalar(1 / cone.L).addScaledVector(right, Math.cos(a) * H).addScaledVector(up, Math.sin(a) * H));
		}
		this.cone.geometry.setFromPoints(points);
	}
}
