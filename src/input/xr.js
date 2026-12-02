/**
 * WebXR controller input (controller 0).
 *  - trigger release:       add an annotation at the picked point
 *  - thumbstick vertical:   viewport radius (zoom in the remote scene)
 *  - thumbstick horizontal: display radius (size of the hologram)
 *  - squeeze + thumbstick:  pan the viewport
 */
import * as THREE from "../../three/three.module.js";

export function createXrInput(renderer, scene, holoSphere, { onSelect, onChange }) {
	const controller = renderer.xr.getController(0);
	const ray = new THREE.Line(
		new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0, -5)]),
		new THREE.LineBasicMaterial({ color: 0xffffff }),
	);
	controller.add(ray);
	scene.add(controller);

	let squeezing = false;

	controller.addEventListener("selectstart", () => ray.material.color.set(0xff0000));
	controller.addEventListener("selectend", () => {
		ray.material.color.set(0xffffff);
		onSelect?.();
	});
	controller.addEventListener("squeezestart", () => { squeezing = true; });
	controller.addEventListener("squeezeend", () => { squeezing = false; });

	return {
		controller,

		/** Controller ray in local space. */
		getRay(origin, direction) {
			controller.getWorldPosition(origin);
			controller.getWorldDirection(direction).normalize().negate();
		},

		/** Poll the thumbstick. Call once per frame while presenting. */
		update() {
			const source = renderer.xr.getSession()?.inputSources[0];
			const axes = source?.gamepad?.axes;
			if (!axes || axes.length < 4 || (Math.abs(axes[2]) < 0.1 && Math.abs(axes[3]) < 0.1)) return;
			if (squeezing) {
				const pan = new THREE.Vector3(-axes[2], axes[3], 0).multiplyScalar(0.02 * holoSphere.viewportRadius);
				holoSphere.viewportPosition = holoSphere.viewportPosition.add(pan.applyQuaternion(holoSphere.viewportRotation));
			} else if (Math.abs(axes[3]) > Math.abs(axes[2])) {
				holoSphere.viewportRadius = THREE.MathUtils.clamp(holoSphere.viewportRadius * (1 + axes[3] * 0.02), 0.05, 50);
			} else {
				holoSphere.displayRadius = THREE.MathUtils.clamp(holoSphere.displayRadius * (1 + axes[2] * 0.02), 0.05, 5);
			}
			onChange?.();
		},
	};
}
