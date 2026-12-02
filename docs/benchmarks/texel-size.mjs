// Texel size of the frame against the eye distance, with the real quad placement (src/HoloSphere.js).
//   node docs/benchmarks/texel-size.mjs > docs/benchmarks/texel-size.json   (from HoloSphere/)
// The frame resolution is constant; the quad (tangent quad outside, view quad near and in) shrinks as the
// eye moves in, so each texel covers less of the content. Per eye distance L (sphere radii):
//   quad side (model units = radii), texel on the quad = side / resolution,
//   texel at the sphere's centre plane = texel on the quad × (distance to the centre / distance to the quad),
//   both also in mm for the deck's display (radius 0.5 m) and 1024² frames (the app uses 2048²).
// Eye: a 50° camera (aspect 1, near 0.01 m) looking at the centre, as in the smoothness benchmark.
import * as THREE from "../../three/three.module.js";
import HoloSphere from "../../src/HoloSphere.js";

const RADIUS_M = 0.5, RESOLUTION = 1024;
const holoSphere = new HoloSphere();
holoSphere.displayPosition = new THREE.Vector3(0, 0, 0);
holoSphere.displayRadius = RADIUS_M;
const eye = new THREE.PerspectiveCamera(50, 1, 0.01, 100);

const rows = [];
for (let L = 6; L >= 0.5 - 1e-9; L -= 0.02) {
	eye.position.set(0, 0, L * RADIUS_M);
	eye.lookAt(0, 0, 0);
	eye.updateMatrixWorld();
	const qc = holoSphere.quadCamera(eye);
	const [bl, br, tl] = qc.cornersModel;
	const side = Math.max(bl.distanceTo(br), bl.distanceTo(tl));          // model units (radii)
	const e = new THREE.Vector3(0, 0, L);
	const quadCentre = bl.clone().add(qc.cornersModel[3]).multiplyScalar(0.5);
	const toQuad = Math.abs(quadCentre.clone().sub(e).dot(new THREE.Vector3(0, 0, -1))); // along the view axis
	const texelQuad = side / RESOLUTION;
	const texelCentre = texelQuad * (L / toQuad);
	rows.push({
		L: +L.toFixed(2), status: qc.status,
		quadSideRadii: +side.toFixed(5), quadDistanceRadii: +toQuad.toFixed(5),
		texelQuadMm: +(texelQuad * RADIUS_M * 1000).toFixed(4),
		texelCentreMm: +(texelCentre * RADIUS_M * 1000).toFixed(4),
	});
}
console.log(JSON.stringify({ radiusM: RADIUS_M, resolution: RESOLUTION, eyeFovDeg: 50, viewMargin: holoSphere.viewMargin, rows }, null, 1));
