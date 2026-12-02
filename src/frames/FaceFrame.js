/**
 * FaceFrame — the latest RGB-D image received for one eye, together with the camera (view +
 * projection, remote space) it was rendered with. Same class as HoloCube's; the HoloSphere has one
 * frame per eye, identified on the wire as axis "x", sign +1 (see src/remote/protocol.js, display type).
 *
 * Keeping the camera with the image is what keeps late frames consistent: the quad is placed on the
 * frame camera's near plane and texels are unprojected with that camera.
 */
import * as THREE from "../../three/three.module.js";

export const FACE_IDS = { x: 0, y: 1, z: 2 };

export default class FaceFrame {
	/** @type {THREE.Texture} */ color = null;
	/** @type {THREE.Texture} depth in window coordinates [0, 1], 1 = far plane / background */ depth = null;
	view = new THREE.Matrix4();
	projection = new THREE.Matrix4();
	invView = new THREE.Matrix4();
	invProjection = new THREE.Matrix4();
	axis;
	sign = 1;
	/** false: nothing to show (no frame yet) */
	visible = true;
	frameId = -1;
	/** performance.now() when the request was sent / when the frame was received */
	requestTime = 0;
	receiveTime = 0;

	constructor(eye, axis) {
		this.eye = eye;
		this.axis = axis;
	}

	/** Store the camera that produced the current image. */
	setCamera(view, projection) {
		this.view.copy(view);
		this.projection.copy(projection);
		this.invView.copy(view).invert();
		this.invProjection.copy(projection).invert();
	}
}
