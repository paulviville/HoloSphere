/**
 * The "remote" scene: content shown inside the HoloSphere viewport (unit sphere, radius 1).
 * Rendered in-process by LocalFrameSource; the RemoteRenderer page has the same mask in its
 * content menu ("veniceMask").
 *
 * Venice mask (Draco-compressed glTF), placed as in the draft: ×40, 1.2 below the centre, turned 90°.
 * @param {string} baseUrl  URL of the folder holding venice_mask.glb
 */
import * as THREE from "../../three/three.module.js";
import { GLTFLoader } from "../../three/loaders/GLTFLoader.js";
import { DRACOLoader } from "../../three/loaders/DRACOLoader.js";

export async function loadVeniceMask(baseUrl, decoderUrl = new URL("../../three/draco/gltf/", import.meta.url).href) {
	const draco = new DRACOLoader().setDecoderPath(decoderUrl);
	const gltf = await new GLTFLoader().setDRACOLoader(draco).loadAsync(`${baseUrl}venice_mask.glb`);
	draco.dispose();
	const mask = gltf.scene;
	mask.name = "veniceMask";
	mask.position.y = -1.2;
	mask.scale.setScalar(40);
	mask.rotation.y = Math.PI / 2;
	return mask;
}

export async function createRemoteScene(baseUrl = "./") {
	const scene = new THREE.Scene();
	scene.background = new THREE.Color(0xf0f0ff);
	const pointLight = new THREE.PointLight(0xffffff, 100);
	pointLight.position.set(5, 4, 5);
	scene.add(new THREE.AmbientLight(0xffffff, 0.5), pointLight);

	const mask = await loadVeniceMask(baseUrl);
	scene.add(mask);
	return { scene, content: { veniceMask: mask } };
}
