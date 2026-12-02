/**
 * HoloSphere — the coordinate framework linking the local scene and the remote scene through a
 * unit sphere (radius 1, centred at the origin) in MODEL space, placed twice:
 *   - Tl (local transform):  model -> local.  Places the DISPLAY (position + radius).
 *   - Tr (remote transform): model -> remote. Places the VIEWPORT (position + rotation + radius).
 *
 * Conversions (column vectors, p' = M p):
 *   Local-to-Model  = Tl^-1        Model-to-Local  = Tl
 *   Remote-to-Model = Tr^-1        Model-to-Remote = Tr
 *   Local-to-Remote = Tr · Tl^-1   Remote-to-Local = Tl · Tr^-1
 *
 * One quad per eye carries the remote image. Its placement depends on the eye's distance L to the
 * centre, in model units (sphere radius = 1):
 *   out  (L >= √2): the quad is tangent to the sphere at the point nearest the eye and sized to the
 *                   sphere's outline seen from the eye (the tangent circle projected on the quad).
 *   near (1 <= L < √2): the tangent quad would span more than 90° from the eye; the quad follows the
 *                   eye camera instead, slightly larger than its field of view, at the distance of
 *                   the sphere's surface.
 *   in   (L < 1):   the eye is inside the sphere; the quad follows the eye camera, close to the eye.
 * The off-axis camera of the quad is computed in remote space; it starts on the quad and stops at
 * the back of the sphere.
 *
 * Filtering (model space) keeps a texel if it is inside the sphere, or — eye outside — inside the
 * cone from the eye to the tangent circle and in front of the tangent circle's plane (the gap
 * between the quad and the sphere, which may hide content of the sphere).
 */
import * as THREE from "../three/three.module.js";

export const SQRT2 = Math.SQRT2;
const UP = new THREE.Vector3(0, 1, 0);
const FALLBACK = new THREE.Vector3(0, 0, -1); // quad "up" reference at the poles

/**
 * Off-axis (generalized perspective) camera for a planar screen, after Kooima (2008).
 * Same construction as HoloCube; the far plane is given as a distance along the screen normal.
 * @param {THREE.Vector3} eye
 * @param {THREE.Vector3[]} corners  [bottom-left, bottom-right, top-left] of the screen
 * @param {number} far              distance from the eye to the far plane, along the normal
 */
export function offAxisCamera(eye, corners, far) {
	const right = new THREE.Vector3().subVectors(corners[1], corners[0]).normalize();
	const up = new THREE.Vector3().subVectors(corners[2], corners[0]).normalize();
	const normal = new THREE.Vector3().crossVectors(right, up).normalize();
	const v0 = corners[0].clone().sub(eye);
	const v1 = corners[1].clone().sub(eye);
	const v2 = corners[2].clone().sub(eye);
	const near = -v0.dot(normal);
	const l = right.dot(v0), r = right.dot(v1), b = up.dot(v0), t = up.dot(v2);
	const projection = new THREE.Matrix4().set(
		(2 * near) / (r - l), 0, (r + l) / (r - l), 0,
		0, (2 * near) / (t - b), (t + b) / (t - b), 0,
		0, 0, -(far + near) / (far - near), -(2 * far * near) / (far - near),
		0, 0, -1, 0,
	);
	const rotation = new THREE.Matrix4().set(
		right.x, right.y, right.z, 0,
		up.x, up.y, up.z, 0,
		normal.x, normal.y, normal.z, 0,
		0, 0, 0, 1,
	);
	const view = rotation.multiply(new THREE.Matrix4().makeTranslation(-eye.x, -eye.y, -eye.z));
	return { view, projection, near, far };
}

export default class HoloSphere {
	#display = { position: new THREE.Vector3(), radius: 1 };
	#viewport = { position: new THREE.Vector3(), rotation: new THREE.Quaternion(), radius: 1 };
	#Tl = new THREE.Matrix4();
	#TlInverse = new THREE.Matrix4();
	#Tr = new THREE.Matrix4();
	#TrInverse = new THREE.Matrix4();

	/** Quad size relative to the eye camera's field of view in the near / in states. */
	viewMargin = 1.15;
	/**
	 * Quad distance in the in state, in model units (sphere radii). 0 = as close as the eye camera's
	 * near plane allows, which is also where the near-state quad ends up when the eye reaches the
	 * surface: the quad does not jump at L = 1 (the draft used 0.1).
	 */
	insideQuadDistance = 0;
	/** The view quad stays at least this factor beyond the eye camera's near plane (else it is clipped). */
	nearPlaneMargin = 1.5;

	constructor() { this.#update(); }

	/// Display (local placement, Tl): position and radius
	set displayPosition(v) { this.#display.position.copy(v); this.#update(); }
	get displayPosition() { return this.#display.position.clone(); }
	set displayRadius(r) { this.#display.radius = r; this.#update(); }
	get displayRadius() { return this.#display.radius; }

	/// Viewport (remote placement, Tr): position, rotation and radius
	set viewportPosition(v) { this.#viewport.position.copy(v); this.#update(); }
	get viewportPosition() { return this.#viewport.position.clone(); }
	set viewportRotation(q) { this.#viewport.rotation.copy(q); this.#update(); }
	get viewportRotation() { return this.#viewport.rotation.clone(); }
	set viewportRadius(r) { this.#viewport.radius = r; this.#update(); }
	get viewportRadius() { return this.#viewport.radius; }

	get Tl() { return this.#Tl.clone(); }
	get TlInverse() { return this.#TlInverse.clone(); }
	get Tr() { return this.#Tr.clone(); }
	get TrInverse() { return this.#TrInverse.clone(); }

	#update() {
		const d = this.#display, v = this.#viewport;
		this.#Tl.compose(d.position, new THREE.Quaternion(), new THREE.Vector3().setScalar(d.radius));
		this.#TlInverse.copy(this.#Tl).invert();
		this.#Tr.compose(v.position, v.rotation, new THREE.Vector3().setScalar(v.radius));
		this.#TrInverse.copy(this.#Tr).invert();
	}

	/// Point conversions (modify and return the given vector)
	localToModel(p) { return p.applyMatrix4(this.#TlInverse); }
	modelToLocal(p) { return p.applyMatrix4(this.#Tl); }
	remoteToModel(p) { return p.applyMatrix4(this.#TrInverse); }
	modelToRemote(p) { return p.applyMatrix4(this.#Tr); }
	localToRemote(p) { return this.modelToRemote(this.localToModel(p)); }
	remoteToLocal(p) { return this.modelToLocal(this.remoteToModel(p)); }

	/** Strictly inside the unit sphere. */
	static isInside(m) { return m.lengthSq() < 1; }

	/** "out" | "near" | "in" for a model-space eye. */
	static status(modelEye) {
		const L = modelEye.length();
		return L < 1 ? "in" : L < SQRT2 ? "near" : "out";
	}

	/**
	 * Tangent cone of the sphere seen from a model-space eye outside it: half-angle α with
	 * sin α = 1/L (stored as cos α), and the distance from the eye to the tangent circle's plane.
	 */
	static cone(modelEye) {
		const L = modelEye.length();
		if (L <= 1) return { L, cos: -1, height: 0, outside: false };
		return { L, cos: Math.sqrt(1 - 1 / (L * L)), height: L - 1 / L, outside: true };
	}

	/**
	 * The quad and its off-axis camera for one eye.
	 * @param {THREE.Camera} eyeCamera  the eye (local space): its world matrix and projection are
	 *                                  used in the near and in states
	 * @returns {{ status, cornersModel: THREE.Vector3[], view, projection, near, far, axis: "x", sign: 1, visible: true }}
	 *   cornersModel = [bottom-left, bottom-right, top-left, top-right]; view/projection in remote space.
	 */
	quadCamera(eyeCamera) {
		eyeCamera.updateMatrixWorld();
		const eyeLocal = new THREE.Vector3().setFromMatrixPosition(eyeCamera.matrixWorld);
		const e = this.localToModel(eyeLocal.clone());
		const L = e.length();
		const status = HoloSphere.status(e);
		// View quad (near / in): at the sphere's surface (near) or as close as allowed (in), but never
		// in front of the eye camera's near plane, where the local render would clip it away.
		const p = eyeCamera.projectionMatrix.elements;
		const cameraNear = p[14] / (p[10] - 1);                                   // local units
		const minDistance = (cameraNear * this.nearPlaneMargin) / this.#display.radius; // model units
		const corners = status === "out"
			? this.#tangentQuad(e, L)
			: this.#viewQuad(eyeCamera, Math.max(status === "near" ? L - 1 : this.insideQuadDistance, minDistance));

		const eyeRemote = this.modelToRemote(e.clone());
		const remoteCorners = corners.slice(0, 3).map((c) => this.modelToRemote(c.clone()));
		// Far plane: the back of the sphere, L + 1 model units from the eye along the normal.
		const far = (L + 1) * this.#viewport.radius;
		return { status, cornersModel: corners, ...offAxisCamera(eyeRemote, remoteCorners, far), axis: "x", sign: 1, visible: true };
	}

	/** Tangent quad at the point nearest the eye, covering the sphere's outline. Model space. */
	#tangentQuad(e, L) {
		const n = e.clone().divideScalar(L);                 // centre -> eye, unit
		const right = new THREE.Vector3().crossVectors(UP, n);
		if (right.lengthSq() < 1e-6) right.crossVectors(FALLBACK, n); // eye above / below a pole
		right.normalize();
		const up = new THREE.Vector3().crossVectors(n, right);
		const H = Math.sqrt(1 - 1 / (L * L));                // tangent circle radius
		const h = (H * (L - 1)) / (L - 1 / L);               // its projection on the quad (half size)
		const B = n;                                         // tangent point (front pole)
		const corner = (sx, sy) => B.clone().addScaledVector(right, sx * h).addScaledVector(up, sy * h);
		return [corner(-1, -1), corner(1, -1), corner(-1, 1), corner(1, 1)];
	}

	/**
	 * Quad attached to the eye camera, `viewMargin` × its field of view, at `distance` model units
	 * in front of the eye. Model space.
	 */
	#viewQuad(eyeCamera, distance) {
		const k = this.viewMargin;
		const depth = distance * this.#display.radius; // local units
		const inverse = eyeCamera.projectionMatrixInverse;
		const corner = (x, y) => {
			const p = new THREE.Vector3(x * k, y * k, -1).applyMatrix4(inverse); // view space, on the camera's near plane
			p.multiplyScalar(depth / -p.z).applyMatrix4(eyeCamera.matrixWorld);
			return this.localToModel(p);
		};
		return [corner(-1, -1), corner(1, -1), corner(-1, 1), corner(1, 1)];
	}
}
