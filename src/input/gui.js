/**
 * GUI panel (lil-gui): display (Tl: position, radius), viewport (Tr: position, rotation, radius),
 * picking, frame requests, pipeline stage, debug views, frame source.
 * Rotations are edited as axis + angle; editing one axis component rescales the two others.
 */
import * as THREE from "../../three/three.module.js";
import { GUI } from "../../three/libs/lil-gui.module.min.js";

const query = new URLSearchParams(location.search);

export const params = {
	display: { position: new THREE.Vector3(0, 0.75, 0), radius: 0.5 },
	viewport: { position: new THREE.Vector3(0, 0, 0), radius: 1, rotation: new THREE.Vector4(0, 1, 0, 0) },
	rayRadius: 0.0015,     // picking beam radius, local units (metres in XR); 3 mm diameter
	requestFrames: true,   // when off, the last frames are kept (simulates a stalled stream)
	stage: "embedded",     // pipeline stage shown (src/render/stages.js)
	helpers: false,        // tangent circle, cone, quad outline, eye of the frame
	thirdPerson: false,    // freeze the eye, move the camera around it
	remoteView: true,      // inset: the remote scene, viewport and the eye's camera (desktop)
	status: "",            // out / near / in (read-only)
	// Frame source. URL parameters: ?source=remote&signal=http://host:8090&room=default
	source: query.get("source") ?? "local",
	signalUrl: query.get("signal") ?? `${location.protocol}//${location.hostname}:8090`,
	room: query.get("room") ?? "default",
};

function renormalizeAxis(axis, edited, others) {
	const fixed = THREE.MathUtils.clamp(axis[edited], -1, 1);
	const remain = Math.sqrt(1 - fixed * fixed);
	const len = Math.hypot(axis[others[0]], axis[others[1]]);
	if (len > 0) { axis[others[0]] *= remain / len; axis[others[1]] *= remain / len; }
	else { axis[others[0]] = remain; axis[others[1]] = 0; }
	axis[edited] = fixed;
}

const quaternionFromAxisAngle = (r) => new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(r.x, r.y, r.z).normalize(), r.w);

/**
 * @param {import("../HoloSphere.js").default} holoSphere
 * @param {{ onStage?: (id: string) => void, onThirdPerson?: (on: boolean) => void, onHelpers?: (on: boolean) => void }} callbacks
 */
export function createGui(holoSphere, callbacks = {}) {
	const apply = () => {
		holoSphere.displayPosition = params.display.position;
		holoSphere.displayRadius = params.display.radius;
		holoSphere.viewportPosition = params.viewport.position;
		holoSphere.viewportRadius = params.viewport.radius;
		holoSphere.viewportRotation = quaternionFromAxisAngle(params.viewport.rotation);
	};

	const gui = new GUI({ width: 300 });

	const display = gui.addFolder("Display (Tl, local)");
	const dp = display.addFolder("position");
	dp.add(params.display.position, "x", -5, 5, 0.01).onChange(apply);
	dp.add(params.display.position, "y", 0, 5, 0.01).onChange(apply);
	dp.add(params.display.position, "z", -5, 5, 0.01).onChange(apply);
	display.add(params.display, "radius", 0.05, 3, 0.01).onChange(apply).listen();

	const viewport = gui.addFolder("Viewport (Tr, remote)");
	const vp = viewport.addFolder("position");
	for (const c of ["x", "y", "z"]) vp.add(params.viewport.position, c, -10, 10, 0.01).onChange(apply).listen();
	viewport.add(params.viewport, "radius", 0.05, 20, 0.01).name("radius (zoom)").onChange(apply).listen();
	const rotation = viewport.addFolder("rotation (axis, angle)");
	const comps = ["x", "y", "z"];
	comps.forEach((c, i) => {
		rotation.add(params.viewport.rotation, c, -1, 1, 0.01).listen().onChange(() => {
			renormalizeAxis(params.viewport.rotation, c, [comps[(i + 1) % 3], comps[(i + 2) % 3]]);
			apply();
		});
	});
	rotation.add(params.viewport.rotation, "w", -Math.PI, Math.PI, 0.01).name("angle").onChange(apply);

	gui.add(params, "status").name("eye state").listen().disable();
	gui.add(params, "rayRadius", 0.0005, 0.1, 0.0005).name("picking radius");
	gui.add(params, "requestFrames").name("request frames");
	const debug = gui.addFolder("Debug views");
	debug.add(params, "helpers").name("helpers (cone, circle, quad)").onChange((v) => callbacks.onHelpers?.(v));
	debug.add(params, "thirdPerson").name("third person (freeze eye)").onChange((v) => callbacks.onThirdPerson?.(v));
	debug.add(params, "remoteView").name("remote view inset");

	apply();
	/** Pull values changed elsewhere (XR thumbsticks) back into the GUI. */
	gui.syncFrom = () => {
		params.display.radius = holoSphere.displayRadius;
		params.viewport.radius = holoSphere.viewportRadius;
		params.viewport.position.copy(holoSphere.viewportPosition);
	};
	return gui;
}

/**
 * "Frame source" folder: local (in-process) or remote (RemoteRenderer over WebRTC), connection, stats.
 * @param {GUI} gui
 * @param {import("../frames/RemoteFrameSource.js").default} remoteSource
 */
export function addFrameSourceGui(gui, remoteSource) {
	const connect = () => remoteSource.connect({ signalUrl: params.signalUrl, room: params.room });
	const folder = gui.addFolder("Frame source");
	folder.add(remoteSource.stats, "state").name("connection").listen().disable();
	folder.add(params, "source", ["local", "remote"]).name("source").onChange((v) => {
		if (v === "remote" && !remoteSource.connected) connect();
	});
	folder.add(params, "signalUrl").name("signaling URL");
	folder.add(params, "room");
	folder.add({ connect }, "connect").name("(re)connect");
	const stats = folder.addFolder("Remote stats (last second)");
	const labels = { state: "state", fps: "frames/s", Mbps: "Mbit/s", rttMs: "round trip (ms)", ageMs: "frame age (ms)", renderMs: "render (ms)", encodeMs: "encode (ms)", decodeMs: "decode (ms)", droppedVideo: "video chunks dropped (total)" };
	for (const [key, label] of Object.entries(labels)) stats.add(remoteSource.stats, key).name(label).listen().disable();
	if (params.source === "remote") connect();
	return folder;
}
