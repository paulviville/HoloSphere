/**
 * HoloSphere — bootstrap and frame loop.
 *
 * Per rendered frame:
 *   1. for each eye, compute the quad and its off-axis camera (HoloSphere.quadCamera: out / near / in),
 *   2. request one frame per eye from the frame source (local or remote),
 *   3. update the displays (quad from each frame's own camera, spherical filter uniforms),
 *   4. pick along the pointer / controller ray, update annotations,
 *   5. render the local scene, then the remote-view inset (desktop).
 * See docs/ARCHITECTURE.md.
 */
import * as THREE from "./three/three.module.js";
import { VRButton } from "./three/webxr/VRButton.js";
import HoloSphere from "./src/HoloSphere.js";
import HoloSphereDisplay from "./src/HoloSphereDisplay.js";
import FaceFrame from "./src/frames/FaceFrame.js";
import LocalFrameSource from "./src/frames/LocalFrameSource.js";
import RemoteFrameSource from "./src/frames/RemoteFrameSource.js";
import Picker from "./src/Picker.js";
import SpatialAnnotations from "./src/SpatialAnnotations.js";
import RemoteInset from "./src/debug/RemoteInset.js";
import { createRemoteScene } from "./src/scene/remoteScene.js";
import { createGui, addFrameSourceGui, params } from "./src/input/gui.js";
import { createXrInput } from "./src/input/xr.js";
import { createDesktopInput } from "./src/input/desktop.js";
import { STAGES, stageById } from "./src/render/stages.js";
import { setupFigure } from "./src/figures/figureMode.js";

/// Renderer, local scene, local camera
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.autoClear = false;
renderer.setPixelRatio(window.devicePixelRatio);
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.xr.enabled = true;
document.body.appendChild(renderer.domElement);
document.body.appendChild(VRButton.createButton(renderer));

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xffffff);
scene.add(new THREE.GridHelper(10, 20, 0xb5b4ae, 0xdedcd6));
scene.add(new THREE.HemisphereLight(0xffffff, 0x9a9a9a, 2.0));

const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.01, 100);
camera.position.set(1.3, 1.3, 1.9);

window.addEventListener("resize", () => {
	if (renderer.xr.isPresenting) return;
	camera.aspect = window.innerWidth / window.innerHeight;
	camera.updateProjectionMatrix();
	renderer.setSize(window.innerWidth, window.innerHeight);
});

/// HoloSphere, remote content, frames (one per eye)
const holoSphere = new HoloSphere();
const remote = await createRemoteScene("./");
const frameSources = {
	local: new LocalFrameSource(renderer, remote.scene, { width: 2048, height: 2048 }),
	remote: new RemoteFrameSource({ displayType: 1 }), // protocol DISPLAY_TYPES: sphere
};

const EYES = ["left", "right"];
const frames = Object.fromEntries(EYES.map((eye) => [eye, new FaceFrame(eye, "x")]));
const displays = Object.fromEntries(EYES.map((eye) => [eye, new HoloSphereDisplay(holoSphere, frames[eye])]));
scene.add(displays.left.sphere, displays.left.faces);

// Pedestal: local decor only, fixed on the floor (independent of the display); the default display
// (centre 0.75, radius 0.5) rests on it, as in the draft.
const pedestal = new THREE.Group();
const pedestalGeometry = new THREE.CylinderGeometry(0.5, 1.0, 0.5, 8, 1);
pedestal.add(
	new THREE.Mesh(pedestalGeometry, new THREE.MeshLambertMaterial({ color: 0x5f5e5a })),
	new THREE.LineSegments(new THREE.EdgesGeometry(pedestalGeometry), new THREE.LineBasicMaterial({ color: 0x2a78d6 })),
);
pedestal.scale.setScalar(0.5);
pedestal.position.set(0, 0.125, 0);
scene.add(pedestal);

/// Picking, pointer, annotations
const picker = new Picker(renderer, { width: 1024, height: 1024 });
const pointer = new THREE.Mesh(new THREE.SphereGeometry(0.012, 24, 16), new THREE.MeshBasicMaterial({ color: 0xff0000 }));
pointer.visible = false;
scene.add(pointer);
const annotations = new SpatialAnnotations(holoSphere);
scene.add(annotations.group);
let lastHit;
const addAnnotationAtHit = () => { if (lastHit) annotations.add(lastHit); };

/// Inputs, GUI
const desktop = createDesktopInput(camera, renderer.domElement, { onSelect: addAnnotationAtHit, target: params.display.position.clone() });

// Third person: the eye used for the frames is frozen; the camera moves around it.
const frozenEye = new THREE.PerspectiveCamera();
const setThirdPerson = (on) => {
	if (on) { camera.updateMatrixWorld(); frozenEye.copy(camera); frozenEye.updateMatrixWorld(); }
	displays.left.helpers.visible = on || params.helpers;
};
const gui = createGui(holoSphere, {
	onHelpers: (on) => { displays.left.helpers.visible = on || params.thirdPerson; },
	onThirdPerson: setThirdPerson,
});
addFrameSourceGui(gui, frameSources.remote);
const xr = createXrInput(renderer, scene, holoSphere, { onSelect: addAnnotationAtHit, onChange: () => gui.syncFrom() });

/// Pipeline stage (GUI, keys 1–4)
const setStage = (id) => {
	params.stage = stageById(id).id;
	for (const eye of EYES) displays[eye].stage = stageById(id).value;
	gui.controllersRecursive().forEach((c) => c.updateDisplay());
};
gui.add(params, "stage", Object.fromEntries(STAGES.map((s) => [s.label, s.id]))).name("pipeline stage").onChange(setStage);
window.addEventListener("keydown", (e) => {
	if (e.target instanceof HTMLInputElement) return;
	const s = STAGES.find((st) => st.key === e.key);
	if (s) setStage(s.id);
});

const inset = new RemoteInset(holoSphere, remote.scene, frames.left, annotations);

renderer.xr.addEventListener("sessionstart", () => {
	// Place the XR origin so the user starts where the desktop camera was.
	const offset = new XRRigidTransform(camera.position.clone().negate());
	renderer.xr.setReferenceSpace(renderer.xr.getReferenceSpace().getOffsetReferenceSpace(offset));
	desktop.enabled = false;
	// Each eye sees only its own quad.
	scene.add(displays.right.faces);
	displays.left.setFaceLayer(1);
	displays.right.setFaceLayer(2);
});
renderer.xr.addEventListener("sessionend", () => {
	scene.remove(displays.right.faces);
	displays.left.setFaceLayer(0);
	desktop.enabled = true;
});

/// Frame loop
let frameId = 0;
const rayOrigin = new THREE.Vector3();
const rayDirection = new THREE.Vector3();
const clock = new THREE.Clock();

function requestFrame(eye, eyeCamera) {
	const quadCamera = holoSphere.quadCamera(eyeCamera);
	if (eye === "left") params.status = quadCamera.status;
	frameSources[params.source].request(frames[eye], quadCamera, frameId);
}

function animate() {
	++frameId;
	const dt = clock.getDelta();
	const presenting = renderer.xr.isPresenting;
	const outputTarget = renderer.getRenderTarget(); // XR framebuffer while presenting
	renderer.xr.enabled = false;

	let pickCamera, viewer;
	if (presenting) {
		const [leftEye, rightEye] = renderer.xr.getCamera().cameras;
		requestFrame("left", leftEye);
		requestFrame("right", rightEye);
		xr.getRay(rayOrigin, rayDirection);
		xr.update();
		pickCamera = leftEye;
		viewer = leftEye.position;
	} else {
		camera.updateMatrixWorld();
		const eyeCamera = params.frameEye ?? (params.thirdPerson ? frozenEye : camera);
		if (params.requestFrames) requestFrame("left", eyeCamera);
		if (params.rayOverride) { rayOrigin.copy(params.rayOverride.origin); rayDirection.copy(params.rayOverride.direction); }
		else desktop.getRay(rayOrigin, rayDirection);
		pickCamera = camera;
		viewer = camera.position;
	}

	for (const eye of EYES) displays[eye].update(viewer);
	annotations.update();

	displays.left.setPickingRay(rayOrigin, rayDirection, params.rayRadius);
	lastHit = picker.pick(displays.left, pickCamera, rayOrigin);
	pointer.visible = lastHit !== undefined;
	if (lastHit) pointer.position.copy(lastHit);
	for (const hook of onFrame) hook({ lastHit, rayOrigin, rayDirection });

	renderer.xr.enabled = true;
	renderer.setRenderTarget(outputTarget);
	renderer.clear();
	renderer.render(scene, camera);
	if (!presenting && params.remoteView) inset.render(renderer, dt);
}

const onFrame = []; // per-frame hooks (figures)
renderer.setAnimationLoop(animate);

// Exposed for debugging and figure scripts.
window.holoSphereApp = {
	renderer, scene, camera, holoSphere, frames, displays, picker, annotations, params, remote, frameSources,
	gui, desktop, pointer, pedestal, onFrame, setStage, inset,
	step: animate, // render one frame now
};

const figureId = new URLSearchParams(location.search).get("figure");
if (figureId) await setupFigure(window.holoSphereApp, figureId);
