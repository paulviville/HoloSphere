/**
 * Desktop input.
 *  - OrbitControls: orbit / zoom / pan the local camera.
 *  - The picking ray goes from the camera through the mouse cursor.
 *  - Shift + click or Space: add an annotation at the picked point.
 */
import * as THREE from "../../three/three.module.js";
import { OrbitControls } from "../../three/controls/OrbitControls.js";

export function createDesktopInput(camera, domElement, { onSelect, target = new THREE.Vector3(0, 1, 0) }) {
	const controls = new OrbitControls(camera, domElement);
	controls.target.copy(target);
	controls.update();

	const pointer = new THREE.Vector2(0, 0);
	const raycaster = new THREE.Raycaster();

	domElement.addEventListener("pointermove", (e) => {
		const rect = domElement.getBoundingClientRect();
		pointer.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
	});
	domElement.addEventListener("pointerdown", (e) => {
		if (e.shiftKey) onSelect?.();
	});
	window.addEventListener("keydown", (e) => {
		if (e.code === "Space" && !(e.target instanceof HTMLInputElement)) onSelect?.(); // as in the draft
	});

	return {
		controls,

		/** Ray from the camera through the cursor, local space. */
		getRay(origin, direction) {
			raycaster.setFromCamera(pointer, camera);
			origin.copy(raycaster.ray.origin);
			direction.copy(raycaster.ray.direction);
		},

		set enabled(value) {
			controls.enabled = value;
		},
	};
}
