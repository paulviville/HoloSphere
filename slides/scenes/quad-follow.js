/**
 * quad-follow — an eye circling the sphere: the quad (purple) follows it, tangent to the sphere
 * and framing the tangent cone (orange); its off-axis frustum ends at the back of the sphere.
 * Geometry only (HoloSphere.quadCamera, identity Tl and Tr: model = local = remote).
 *
 * data-three-options: { readout (element id), orbit (rad/s), distance (radii), height }
 * Events: distance({value}) · height({value}) · orbit(speed)
 */
import { THREE, HoloSphere, COLORS } from "./common.js";

const NDC = [];
for (const z of [-1, 1]) for (const y of [-1, 1]) for (const x of [-1, 1]) NDC.push(new THREE.Vector3(x, y, z));
const EDGES = [0, 1, 2, 3, 0, 2, 1, 3, 4, 5, 6, 7, 4, 6, 5, 7, 0, 4, 1, 5, 2, 6, 3, 7];

const lines = (n, color, opacity = 1) => {
	const g = new THREE.BufferGeometry();
	g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
	const l = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color, transparent: opacity < 1, opacity }));
	l.frustumCulled = false;
	return l;
};

export default function create(ctx) {
	const o = ctx.options ?? {};
	const holoSphere = new HoloSphere(); // unit sphere at the origin
	const scene = new THREE.Scene();
	scene.background = new THREE.Color(COLORS.background);
	scene.add(new THREE.HemisphereLight(0xffffff, 0x9a9a9a, 2.2));

	scene.add(new THREE.Mesh(new THREE.SphereGeometry(1, 64, 32), new THREE.MeshLambertMaterial({ color: 0xdedcd6, transparent: true, opacity: 0.35, depthWrite: false })));
	scene.add(new THREE.LineSegments(new THREE.WireframeGeometry(new THREE.SphereGeometry(1, 24, 12)), new THREE.LineBasicMaterial({ color: 0x8a8984, transparent: true, opacity: 0.18 })));
	const grid = new THREE.GridHelper(10, 20, 0xd8d6d0, 0xebe9e4);
	grid.position.y = -1.3;
	scene.add(grid);

	const quad = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: COLORS.quad, transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false }));
	quad.matrixAutoUpdate = false;
	scene.add(quad);
	const frustum = lines(EDGES.length, COLORS.quad);
	const cone = lines(32, COLORS.cone, 0.7);
	const circle = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(new THREE.EllipseCurve(0, 0, 1, 1).getPoints(96).map((p) => new THREE.Vector3(p.x, p.y, 0))), new THREE.LineBasicMaterial({ color: COLORS.cone }));
	scene.add(frustum, cone, circle);

	const eye = new THREE.Mesh(new THREE.SphereGeometry(0.06, 24, 16), new THREE.MeshBasicMaterial({ color: COLORS.ink }));
	scene.add(eye);

	const camera = new THREE.PerspectiveCamera(40, 16 / 9, 0.05, 100);
	camera.position.set(3.0, 2.3, 3.6);
	camera.lookAt(0, -0.1, 0);

	const eyeCamera = new THREE.PerspectiveCamera(50, 1, 0.05, 100);
	const state = { angle: 0.6, distance: o.distance ?? 2.6, height: o.height ?? 0.6, speed: o.orbit ?? 0.35 };
	const readout = o.readout ? document.getElementById(o.readout) : null;
	const inverse = new THREE.Matrix4(), p = new THREE.Vector3();

	return {
		scene,
		camera,
		update(dt) {
			state.angle += state.speed * dt;
			const dir = new THREE.Vector3(Math.cos(state.angle), state.height, Math.sin(state.angle)).normalize();
			eyeCamera.position.copy(dir).multiplyScalar(state.distance);
			eyeCamera.lookAt(0, 0, 0);
			eyeCamera.updateMatrixWorld();
			eye.position.copy(eyeCamera.position);

			const qc = holoSphere.quadCamera(eyeCamera);
			const [bl, br, tl, tr] = qc.cornersModel;
			const x = br.clone().sub(bl), y = tl.clone().sub(bl);
			quad.matrix.makeBasis(x, y, new THREE.Vector3().crossVectors(x, y).normalize()).setPosition(bl.clone().add(tr).multiplyScalar(0.5));
			quad.matrixWorldNeedsUpdate = true;

			inverse.copy(qc.projection).multiply(qc.view).invert();
			const f = frustum.geometry.attributes.position;
			EDGES.forEach((c, i) => { p.copy(NDC[c]).applyMatrix4(inverse); f.setXYZ(i, p.x, p.y, p.z); });
			f.needsUpdate = true;

			const c = HoloSphere.cone(eyeCamera.position);
			cone.visible = circle.visible = c.outside;
			if (c.outside) {
				const n = eyeCamera.position.clone().normalize();
				const H = Math.sqrt(1 - 1 / (c.L * c.L));
				circle.position.copy(n).multiplyScalar(1 / c.L);
				circle.lookAt(eyeCamera.position);
				circle.scale.setScalar(H);
				const right = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), n).normalize();
				const up = new THREE.Vector3().crossVectors(n, right);
				const g = cone.geometry.attributes.position;
				for (let i = 0; i < 16; i++) {
					const a = (i / 16) * Math.PI * 2;
					p.copy(n).multiplyScalar(1 / c.L).addScaledVector(right, Math.cos(a) * H).addScaledVector(up, Math.sin(a) * H);
					g.setXYZ(2 * i, eye.position.x, eye.position.y, eye.position.z);
					g.setXYZ(2 * i + 1, p.x, p.y, p.z);
				}
				g.needsUpdate = true;
			}
			if (readout) readout.textContent = `L = ${state.distance.toFixed(2)} · ${qc.status}`;
		},
		events: {
			distance: ({ value }) => { state.distance = Number(value); },
			height: ({ value }) => { state.height = Number(value); },
			orbit: (speed) => { state.speed = speed; },
		},
	};
}
