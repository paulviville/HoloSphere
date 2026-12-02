// Diagrams of the HoloSphere article (generated, not drawn by hand: edit this script and regenerate).
//   node figures/diagrams/geometry.mjs      (from HoloSphere/)  ->  figures/out/
//     fig-spaces.svg        §2  the three spaces and the six conversions
//     fig-tangent-quad.svg  §3  tangent quad, cone and tangent circle (side cross-section)
//     fig-states.svg        §3  quad and off-axis frustum in the out / threshold / near / in states
//     fig-kept-region.svg   §4  region kept by the filter in the out / near / in states
// Geometry uses the same formulas as src/HoloSphere.js (model space: unit sphere, eye at distance L).
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const OUT = join(dirname(fileURLToPath(import.meta.url)), "..", "out");
mkdirSync(OUT, { recursive: true });

const INK = "#1f1f1e", INK2 = "#5f5e5a", MUTED = "#8a8984", SURFACE = "#fcfcfb", FAINT = "#e6e5e0";
const BLUE = "#2a78d6", ORANGE = "#eb6834", PURPLE = "#7048e8";
const FONT = "system-ui, -apple-system, Segoe UI, Helvetica, Arial, sans-serif";

/// Formulas (src/HoloSphere.js)
const VIEW_MARGIN = 1.15;                       // HoloSphere.viewMargin
const EYE_FOV = 50;                             // desktop camera, degrees
const D_MIN = (1.5 * 0.01) / 0.5;               // nearPlaneMargin × camera near (0.01 m) / display radius (0.5 m)
const cone = (L) => ({ sin: 1 / L, H: Math.sqrt(1 - 1 / (L * L)), tan: 1 / Math.sqrt(L * L - 1), plane: 1 / L });
const halfQuad = (L) => { const { H } = cone(L); return (H * (L - 1)) / (L - 1 / L); };
const viewTan = VIEW_MARGIN * Math.tan(((EYE_FOV / 2) * Math.PI) / 180);

/// SVG helpers
function svg(W, H) {
	const out = [];
	const add = (s) => out.push(s);
	add(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" font-family="${FONT}">`);
	add(`<rect width="${W}" height="${H}" fill="${SURFACE}"/>`);
	add(`<defs>
<pattern id="hatch" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="7" height="7" fill="${ORANGE}" fill-opacity="0.10"/><line x1="0" y1="0" x2="0" y2="7" stroke="${ORANGE}" stroke-width="2.2"/></pattern>
<radialGradient id="ball" cx="0.38" cy="0.35" r="0.75"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#d8d7d2"/></radialGradient>
<marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="context-stroke"/></marker>
<marker id="tick" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="8" markerHeight="8" orient="auto"><path d="M5,0 L5,10" stroke="${INK2}" stroke-width="1.5"/></marker>
</defs>`);
	const text = (x, y, s, { size = 14, anchor = "middle", color = INK, weight = 400, italic = false } = {}) =>
		add(`<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" font-size="${size}" text-anchor="${anchor}" fill="${color}" font-weight="${weight}"${italic ? ' font-style="italic"' : ""}>${s}</text>`);
	return { add, text, done: () => out.join("\n") + "\n</svg>\n" };
}
const sub = (s) => `<tspan baseline-shift="sub" font-size="75%">${s}</tspan>`;
const sup = (s) => `<tspan baseline-shift="super" font-size="70%">${s}</tspan>`;

/** Model-space panel: X/Y map model (x, y) to pixels; y up. */
function panel(s, ox, oy, scale) {
	const X = (x) => ox + x * scale, Y = (y) => oy - y * scale;
	const P = ([x, y]) => `${X(x).toFixed(1)},${Y(y).toFixed(1)}`;
	return {
		X, Y, scale,
		line: (a, b, { color = INK, width = 1.5, dash = null, opacity = 1, marker = "" } = {}) =>
			s.add(`<line x1="${X(a[0]).toFixed(1)}" y1="${Y(a[1]).toFixed(1)}" x2="${X(b[0]).toFixed(1)}" y2="${Y(b[1]).toFixed(1)}" stroke="${color}" stroke-width="${width}"${dash ? ` stroke-dasharray="${dash}"` : ""} stroke-opacity="${opacity}" stroke-linecap="round"${marker}/>`),
		poly: (pts, { fill = "none", stroke = "none", width = 1.5, opacity = 1 } = {}) =>
			s.add(`<polygon points="${pts.map(P).join(" ")}" fill="${fill}" fill-opacity="${opacity}" stroke="${stroke}" stroke-width="${width}" stroke-linejoin="round"/>`),
		sphere: ({ fill = "url(#ball)", stroke = MUTED } = {}) =>
			s.add(`<circle cx="${X(0)}" cy="${Y(0)}" r="${scale}" fill="${fill}" stroke="${stroke}" stroke-width="1.5"/>`),
		dot: (p, r = 5, color = INK) => s.add(`<circle cx="${X(p[0]).toFixed(1)}" cy="${Y(p[1]).toFixed(1)}" r="${r}" fill="${color}"/>`),
		label: (p, str, opts = {}) => s.text(X(p[0]) + (opts.dx ?? 0), Y(p[1]) + (opts.dy ?? 0), str, opts),
		/** Dimension line between two x values at height y (model), with a label below or above. */
		dim: (x1, x2, y, str, { above = false, color = INK2 } = {}) => {
			s.add(`<line x1="${X(x1)}" y1="${Y(y)}" x2="${X(x2)}" y2="${Y(y)}" stroke="${color}" stroke-width="1" marker-start="url(#tick)" marker-end="url(#tick)"/>`);
			s.text((X(x1) + X(x2)) / 2, Y(y) + (above ? -7 : 16), str, { size: 12.5, color, italic: true });
		},
		arc: (c, r, a0, a1, { color = INK, width = 1.2 } = {}) => {
			const pt = (a) => [X(c[0]) + r * Math.cos(a), Y(c[1]) - r * Math.sin(a)];
			const [x0, y0] = pt(a0), [x1, y1] = pt(a1);
			s.add(`<path d="M${x0.toFixed(1)},${y0.toFixed(1)} A${r},${r} 0 0 ${a1 > a0 ? 0 : 1} ${x1.toFixed(1)},${y1.toFixed(1)}" fill="none" stroke="${color}" stroke-width="${width}"/>`);
		},
	};
}

const add2 = (a, b, k = 1) => [a[0] + k * b[0], a[1] + k * b[1]];
const dot2 = (a, b) => a[0] * b[0] + a[1] * b[1];
const perp = (d) => [-d[1], d[0]];
const dir = (deg) => [Math.cos((deg * Math.PI) / 180), Math.sin((deg * Math.PI) / 180)];

/** Keep the part of a polygon where dot(p − origin, n) ≥ offset (Sutherland–Hodgman, one plane). */
function clipPolygon(pts, origin, n, offset) {
	const f = (p) => dot2([p[0] - origin[0], p[1] - origin[1]], n) - offset;
	const out = [];
	for (let i = 0; i < pts.length; i++) {
		const a = pts[i], b = pts[(i + 1) % pts.length], fa = f(a), fb = f(b);
		if (fa >= 0) out.push(a);
		if (fa * fb < 0) { const t = fa / (fa - fb); out.push([a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])]); }
	}
	return out;
}

/**
 * One eye in a 2D cross-section. The eye is at (−L, 0) and looks along `yaw` degrees from the centre
 * direction. Returns the quad segment, the frustum (eye, quad edges, far plane) and the cone.
 */
function eyeSetup(L, yaw = 0) {
	const E = [-L, 0];
	if (L >= Math.SQRT2) {
		// out: tangent quad at the front pole, normal along the axis.
		const h = halfQuad(L);
		const d = [1, 0];
		return { E, d, quad: [[-1, -h], [-1, h]], tan: h / (L - 1), far: L + 1, state: "out" };
	}
	// near / in: quad on the eye camera at L − 1 (near) or d_min (in), never closer than d_min.
	const d = dir(yaw);
	const dist = Math.max(L >= 1 ? L - 1 : 0, D_MIN);
	const c = add2(E, d, dist), p = perp(d);
	return { E, d, quad: [add2(c, p, -dist * viewTan), add2(c, p, dist * viewTan)], tan: viewTan, far: L + 1, dist, state: L >= 1 ? "near" : "in" };
}

function drawFrustum(pn, eye, { color = PURPLE, fill = true, lines = true } = {}) {
	const { E, d, tan, far } = eye;
	const p = perp(d);
	const farC = add2(E, d, far);
	const f1 = add2(farC, p, -far * tan), f2 = add2(farC, p, far * tan);
	if (fill) pn.poly([eye.quad[0], eye.quad[1], f2, f1], { fill: color, opacity: 0.06 });
	if (!lines) return { f1, f2 };
	pn.line(E, f1, { color, width: 1, opacity: 0.45, dash: "4 4" });
	pn.line(E, f2, { color, width: 1, opacity: 0.45, dash: "4 4" });
	pn.line(f1, f2, { color, width: 1.2, opacity: 0.7, dash: "6 4" });
	return { f1, f2 };
}

/// Fig. spaces (§2)
{
	const W = 1200, H = 640;
	const s = svg(W, H);
	const LOCAL_BG = "#eef4fc", MODEL_BG = "#f3f2ef", REMOTE_BG = "#fdf0ea";
	const T = (k, inv = false) => `T${sub(k)}${inv ? sup("−1") : ""}`;
	const arrow = (x1, y1, x2, y2, color, curve = 0) => {
		const mx = (x1 + x2) / 2, my = (y1 + y2) / 2 + curve;
		s.add(`<path d="M${x1},${y1} Q${mx},${my} ${x2},${y2}" fill="none" stroke="${color}" stroke-width="2" marker-end="url(#arrow)"/>`);
	};
	const box = (x, w, bg, title, subtitle) => {
		s.add(`<rect x="${x}" y="150" width="${w}" height="330" rx="14" fill="${bg}"/>`);
		s.text(x + w / 2, 182, title, { size: 19, weight: 600 });
		s.text(x + w / 2, 204, subtitle, { size: 13.5, color: INK2 });
	};
	const ball = (cx, cy, r, color, fillOpacity = 0.1) =>
		s.add(`<circle cx="${cx}" cy="${cy}" r="${r}" fill="${color}" fill-opacity="${fillOpacity}" stroke="${color}" stroke-width="2"/>`);

	box(40, 320, LOCAL_BG, "Local space", "immersive scene, rendered on the device");
	box(440, 320, MODEL_BG, "Model space", "the unit sphere, radius 1");
	box(840, 320, REMOTE_BG, "Remote space", "remote scene, rendered remotely");

	// Local: floor, pedestal (decor), display, eye
	s.add(`<g stroke="${MUTED}" stroke-width="1" opacity="0.6">`);
	for (let i = 0; i < 6; i++) s.add(`<line x1="${70 + i * 44}" y1="440" x2="${110 + i * 44}" y2="400"/>`);
	s.add(`<line x1="70" y1="440" x2="290" y2="440"/><line x1="110" y1="400" x2="330" y2="400"/></g>`);
	s.add(`<polygon points="186,424 236,424 226,396 196,396" fill="#5f5e5a" opacity="0.55"/>`);
	ball(211, 340, 52, BLUE);
	s.add(`<line x1="211" y1="340" x2="263" y2="340" stroke="${BLUE}" stroke-width="1.2" stroke-dasharray="3 3"/>`);
	s.text(238, 333, "r" + sub("d"), { size: 13, color: BLUE, italic: true });
	s.text(211, 262, `display = ${T("l")} · sphere`, { size: 14, color: BLUE, weight: 600 });
	s.text(211, 280, "position p" + sub("d") + " + radius r" + sub("d"), { size: 12.5, color: INK2 });
	s.add(`<circle cx="88" cy="300" r="9" fill="${INK}"/>`);
	s.text(80, 328, "eye e" + sub("l"), { size: 13.5 });
	s.add(`<line x1="96" y1="304" x2="198" y2="290" stroke="${INK}" stroke-width="1" stroke-dasharray="3 3" opacity="0.6"/>`);
	s.add(`<line x1="96" y1="304" x2="198" y2="390" stroke="${INK}" stroke-width="1" stroke-dasharray="3 3" opacity="0.6"/>`);
	s.text(200, 462, "quad per eye, composited at the content's depth", { size: 12.5, color: INK2 });

	// Model: unit sphere with axes
	const cx = 600, cy = 330;
	ball(cx, cy, 70, INK2, 0.06);
	s.add(`<g stroke="${INK2}" stroke-width="1.2"><line x1="${cx}" y1="${cy}" x2="${cx + 50}" y2="${cy}"/><line x1="${cx}" y1="${cy}" x2="${cx}" y2="${cy - 50}"/><line x1="${cx}" y1="${cy}" x2="${cx - 26}" y2="${cy + 26}"/></g>`);
	s.text(cx + 58, cy + 4, "x", { size: 13, color: INK2, anchor: "start", italic: true });
	s.text(cx + 2, cy - 56, "y", { size: 13, color: INK2, italic: true });
	s.text(cx - 34, cy + 40, "z", { size: 13, color: INK2, italic: true });
	s.text(600, 436, "states from L = ‖e" + sub("m") + "‖ · tangent quad · cone", { size: 12.5, color: INK2 });
	s.text(600, 456, "filter: ‖p" + sub("m") + "‖ &lt; 1, or in the cone in front of the tangent plane", { size: 12.5, color: INK2 });

	// Remote: content, viewport (rotated axes, other radius)
	for (const [x, y, r, inside] of [[985, 345, 16, true], [1012, 322, 11, true], [968, 368, 9, true], [1100, 290, 14, false], [902, 425, 12, false], [1112, 398, 15, false]])
		s.add(`<circle cx="${x}" cy="${y}" r="${r}" fill="${ORANGE}" fill-opacity="${inside ? 0.55 : 0.18}" stroke="${ORANGE}" stroke-opacity="${inside ? 0.9 : 0.35}"${inside ? "" : ' stroke-dasharray="3 3"'}/>`);
	s.text(1150, 438, "outside: clipped", { size: 11.5, color: INK2, anchor: "end", italic: true });
	ball(990, 345, 58, ORANGE, 0.06);
	const rot = (a, l) => [990 + l * Math.cos(a), 345 - l * Math.sin(a)];
	for (const [a, l] of [[0.45, 40], [0.45 + Math.PI / 2, 40]]) { const [x, y] = rot(a, l); s.add(`<line x1="990" y1="345" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}" stroke="${ORANGE}" stroke-width="1.2"/>`); }
	s.text(990, 262, `viewport = ${T("r")} · sphere`, { size: 14, color: ORANGE, weight: 600 });
	s.text(990, 280, "position + rotation + radius", { size: 12.5, color: INK2 });
	s.text(1000, 456, "quad camera (V, P) from e" + sub("r"), { size: 12.5, color: INK2 });
	s.text(1000, 474, "annotations stored here (a" + sub("r") + ")", { size: 12.5, color: INK2 });

	// Conversions
	const midY = 330;
	const pair = (xa, xb, color, k, labels) => {
		arrow(xb, midY - 16, xa, midY - 16, color);
		s.text((xa + xb) / 2, midY - 34, T(k), { size: 17, color, weight: 600 });
		s.text((xa + xb) / 2, midY - 58, labels[0], { size: 11.5, color: INK2 });
		arrow(xa, midY + 16, xb, midY + 16, color);
		s.text((xa + xb) / 2, midY + 48, T(k, true), { size: 17, color, weight: 600 });
		s.text((xa + xb) / 2, midY + 72, labels[1], { size: 11.5, color: INK2 });
	};
	pair(362, 438, BLUE, "l", ["Model-to-Local", "Local-to-Model"]);
	// model <-> remote: arrows point the other way
	arrow(762, midY - 16, 838, midY - 16, ORANGE);
	s.text(800, midY - 34, T("r"), { size: 17, color: ORANGE, weight: 600 });
	s.text(800, midY - 58, "Model-to-Remote", { size: 11.5, color: INK2 });
	arrow(838, midY + 16, 762, midY + 16, ORANGE);
	s.text(800, midY + 48, T("r", true), { size: 17, color: ORANGE, weight: 600 });
	s.text(800, midY + 72, "Remote-to-Model", { size: 11.5, color: INK2 });

	arrow(200, 146, 1000, 146, INK, -110);
	s.text(600, 38, `Local-to-Remote:  ${T("r")} · ${T("l", true)}`, { size: 16, weight: 600 });
	s.text(600, 58, "eye position for the quad camera, picked points to annotations", { size: 12.5, color: INK2 });
	arrow(1000, 484, 200, 484, INK, 110);
	s.text(600, 596, `Remote-to-Local:  ${T("l")} · ${T("r", true)}`, { size: 16, weight: 600 });
	s.text(600, 616, "reconstructed texels and annotations back into the local scene", { size: 12.5, color: INK2 });
	writeFileSync(join(OUT, "fig-spaces.svg"), s.done());
}

/// Fig. tangent quad (§3)
{
	const W = 1100, H = 720, L = 2.4;
	const s = svg(W, H);
	const pn = panel(s, 120 + L * 170, 330, 170);
	const { H: Hc, tan, plane } = cone(L);
	const h = halfQuad(L);
	const E = [-L, 0], C = [0, 0], B = [-1, 0], Tp = [-plane, Hc], Tm = [-plane, -Hc];
	const farUp = [1, tan * (L + 1)], farDown = [1, -tan * (L + 1)];

	// Frustum beyond the quad (the cone lines extended to the far plane)
	pn.poly([[-1, -h], [-1, h], farUp, farDown], { fill: PURPLE, opacity: 0.05 });
	pn.line(Tp, farUp, { color: PURPLE, width: 1, opacity: 0.4, dash: "4 4" });
	pn.line(Tm, farDown, { color: PURPLE, width: 1, opacity: 0.4, dash: "4 4" });
	pn.line(farUp, farDown, { color: PURPLE, width: 1.2, opacity: 0.6, dash: "6 4" });
	pn.label([1, tan * (L + 1)], "far plane (L + 1)", { dx: 8, dy: 4, size: 12.5, color: PURPLE, anchor: "start" });

	pn.sphere();
	pn.line(E, [1.15, 0], { color: MUTED, width: 1, dash: "2 4" });
	// Cone
	pn.line(E, Tp, { color: ORANGE, width: 1.8 });
	pn.line(E, Tm, { color: ORANGE, width: 1.8 });
	pn.line(Tp, Tm, { color: ORANGE, width: 1.8, dash: "6 4" });
	pn.label([-plane, Hc], "tangent circle (radius H)", { dx: -6, dy: -12, size: 12.5, color: ORANGE, anchor: "end" });
	// Radius to the tangent point, right angle
	pn.line(C, Tp, { color: INK2, width: 1 });
	pn.label([-plane / 2, Hc / 2], "1", { dx: 9, dy: 0, size: 13, color: INK2, italic: true });
	{
		const u = [Tp[0] - E[0], Tp[1] - E[1]], lu = Math.hypot(...u);
		const v = [C[0] - Tp[0], C[1] - Tp[1]], lv = Math.hypot(...v);
		const k = 0.07, a = add2(Tp, [-u[0] / lu, -u[1] / lu], k), b = add2(a, [v[0] / lv, v[1] / lv], k), c = add2(Tp, [v[0] / lv, v[1] / lv], k);
		s.add(`<polyline points="${[a, b, c].map((p) => `${pn.X(p[0])},${pn.Y(p[1])}`).join(" ")}" fill="none" stroke="${INK2}" stroke-width="1"/>`);
	}
	// Quad
	pn.line([-1, -h], [-1, h], { color: PURPLE, width: 4 });
	pn.label([-1, h], "quad (half-size h)", { dx: -8, dy: -10, size: 13, color: PURPLE, weight: 600, anchor: "end" });
	// Angle
	pn.arc(E, 70, 0, Math.atan(tan));
	pn.label(E, "α", { dx: 80, dy: -8, size: 15, italic: true });
	// Points
	pn.dot(E, 7);
	pn.label(E, "eye", { dy: 28, size: 13.5 });
	pn.dot(C, 4, INK2);
	pn.label(C, "centre", { dx: 6, dy: 18, size: 12.5, color: INK2, anchor: "start" });
	pn.dot(B, 4, PURPLE);
	pn.label(B, "B", { dx: 9, dy: 16, size: 13, color: PURPLE, italic: true, anchor: "start" });
	pn.dot(Tp, 3.5, ORANGE);
	// Dimensions (below the sphere)
	pn.dim(-L, -1, -1.2, "L − 1");
	pn.dim(-L, -plane, -1.36, "L − 1/L");
	pn.dim(-plane, 0, -1.2, "1/L");
	pn.dim(-L, 0, -1.52, "L");
		s.text(W / 2, 30, "Tangent quad: side cross-section through the eye and the centre (model space, L = 2.4)", { size: 16, weight: 600 });
	s.text(W / 2, H - 46, "sin α = 1/L &#160; &#160; &#160; H = cos α = √(1 − 1/L²) &#160; &#160; &#160; h = (L − 1) tan α = H (L − 1) / (L − 1/L)", { size: 14.5, italic: true });
	s.text(W / 2, H - 22, "The quad touches the sphere at B and exactly frames the cone: the off-axis camera through its edges sees the whole sphere and nothing wider.", { size: 12.5, color: INK2 });
	writeFileSync(join(OUT, "fig-tangent-quad.svg"), s.done());
}

/// Fig. states (§3)
{
	const W = 1440, H = 540, scale = 88;
	const s = svg(W, H);
	const cases = [
		{ L: 2.5, yaw: 0, title: "out · L = 2.5", lines: ["quad tangent at the front pole,", "framing the tangent cone"] },
		{ L: Math.SQRT2, yaw: 0, title: "threshold · L = √2", lines: ["the tangent quad spans 2α = 90°:", "closer, it would grow without bound"] },
		{ L: 1.2, yaw: 18, title: "near · 1 ≤ L &lt; √2", lines: ["quad on the eye camera (1.15 × its view),", "at L − 1 along its axis"] },
		{ L: 0.6, yaw: 18, title: "in · L &lt; 1", lines: ["quad on the eye camera, at d" + sub("min"), "(1.5 × the camera's near plane)"] },
	];
	const pw = W / cases.length;
	cases.forEach((cs, i) => {
		const x0 = i * pw;
		if (i) s.add(`<line x1="${x0}" y1="60" x2="${x0}" y2="${H - 30}" stroke="${FAINT}"/>`);
		const ox = x0 + pw / 2 + ((cs.L - 1) / 2) * scale * 0.9;
		const pn = panel(s, ox, 270, scale);
		const eye = eyeSetup(cs.L, cs.yaw);
		pn.sphere();
		const { f1, f2 } = drawFrustum(pn, eye);
		if (eye.state === "out") {
			const { H: Hc, plane } = cone(cs.L);
			pn.line(eye.E, [-plane, Hc], { color: ORANGE, width: 1.4 });
			pn.line(eye.E, [-plane, -Hc], { color: ORANGE, width: 1.4 });
			pn.line([-plane, Hc], [-plane, -Hc], { color: ORANGE, width: 1.4, dash: "5 4" });
			const a = Math.atan(cone(cs.L).tan);
			pn.arc(eye.E, 34, -a, a, { color: ORANGE });
			pn.label(eye.E, i === 1 ? "2α = 90°" : "2α", { dx: 0, dy: 30, size: 12.5, color: ORANGE, weight: 600 });
		} else {
			pn.line(eye.E, add2(eye.E, eye.d, 0.55), { color: INK, width: 1.2, marker: ' marker-end="url(#arrow)"' });
		}
		pn.line(eye.quad[0], eye.quad[1], { color: PURPLE, width: 3.5 });
		if (eye.state === "in") {
			const q = add2(eye.E, eye.d, eye.dist);
			s.add(`<line x1="${pn.X(q[0])}" y1="${pn.Y(q[1])}" x2="${pn.X(q[0]) + 30}" y2="${pn.Y(q[1]) + 56}" stroke="${PURPLE}" stroke-width="1"/>`);
			pn.label(q, "quad", { dx: 34, dy: 70, size: 12.5, color: PURPLE, weight: 600, anchor: "start" });
		} else {
			pn.label(eye.quad[1], "quad", { dx: 0, dy: -10, size: 12.5, color: PURPLE, weight: 600 });
		}
		pn.label(f2, "far: L + 1", { dx: 4, dy: -6, size: 11.5, color: PURPLE, anchor: "middle" });
		pn.dot(eye.E, 6);
		pn.dot([0, 0], 3, INK2);
		s.text(x0 + pw / 2, 52, cs.title, { size: 16, weight: 600 });
		cs.lines.forEach((l, k) => s.text(x0 + pw / 2, 452 + k * 18, l, { size: 12.5, color: INK2 }));
	});
	s.text(W / 2, H - 14, "Side cross-sections through the eye (black) and the centre, model space (sphere radius 1). Purple: quad and the frustum of its off-axis camera, up to the far plane at L + 1. Near / in: eye camera yawed 18°.", { size: 12, color: INK2 });
	writeFileSync(join(OUT, "fig-states.svg"), s.done());
}

/// Fig. kept region (§4)
{
	const W = 1320, H = 560, scale = 105;
	const s = svg(W, H);
	const cases = [
		{ L: 2.5, yaw: 0, title: "out · L = 2.5", lines: ["sphere ∪ cone in front of the tangent plane", "gap: " + (100 * (2.5 - 1) ** 2 / (4 * 2.5 * 3.5)).toFixed(1) + " % of the sphere's volume"] },
		{ L: 1.2, yaw: 18, title: "near · L = 1.2", lines: ["same test, cone recomputed for the eye;", "the quad (near plane) bounds the gap"] },
		{ L: 0.6, yaw: 18, title: "in · L = 0.6", lines: ["sphere only", "(no cone: the eye is inside)"] },
	];
	const pw = W / cases.length;
	cases.forEach((cs, i) => {
		const x0 = i * pw;
		if (i) s.add(`<line x1="${x0}" y1="60" x2="${x0}" y2="${H - 70}" stroke="${FAINT}"/>`);
		const ox = x0 + pw / 2 + ((cs.L - 1) / 2) * scale * 0.85;
		const pn = panel(s, ox, 260, scale);
		const eye = eyeSetup(cs.L, cs.yaw);
		drawFrustum(pn, eye, { color: PURPLE, lines: false });
		if (cs.L > 1) {
			// Region in the cone, in front of the tangent plane, beyond the quad (near plane).
			const { H: Hc, plane } = cone(cs.L);
			const triangle = [eye.E, [-plane, Hc], [-plane, -Hc]];
			const near = eye.state === "out" ? cs.L - 1 : eye.dist;
			const gap = clipPolygon(triangle, eye.E, eye.d, near);
			pn.poly(gap, { fill: "url(#hatch)", stroke: ORANGE, width: 1.2 });
			pn.line(eye.E, [-plane, Hc], { color: ORANGE, width: 1, dash: "3 3", opacity: 0.8 });
			pn.line(eye.E, [-plane, -Hc], { color: ORANGE, width: 1, dash: "3 3", opacity: 0.8 });
			pn.line([-plane, Hc], [-plane, -Hc], { color: ORANGE, width: 1, dash: "3 3", opacity: 0.8 });
		}
		pn.sphere({ fill: BLUE, stroke: BLUE });
		s.add(`<circle cx="${pn.X(0)}" cy="${pn.Y(0)}" r="${scale}" fill="${SURFACE}" fill-opacity="0.72"/>`); // lighten the fill
		pn.sphere({ fill: "none", stroke: BLUE });
		drawFrustum(pn, eye, { color: PURPLE, fill: false });
		pn.line(eye.quad[0], eye.quad[1], { color: PURPLE, width: 3.5 });
		pn.dot(eye.E, 6);
		if (i === 0) {
			// Remote content examples
			const blob = (p, kept, text, dx, dy, anchor = "start") => {
				s.add(`<circle cx="${pn.X(p[0])}" cy="${pn.Y(p[1])}" r="7" fill="${kept ? INK : "none"}" stroke="${INK}" stroke-width="1.4"${kept ? "" : ' stroke-dasharray="2 2"'}/>`);
				pn.label(p, text, { dx, dy, size: 11.5, color: INK2, anchor });
			};
			blob([0.25, 0.3], true, "inside: kept", 12, 4);
			blob([-0.93, 0.56], true, "in the gap: kept", -14, -14, "end");
			blob([0.72, 0.98], false, "outside the sphere, behind the tangent plane: removed", 0, -14, "middle");
			blob([-1.35, -0.25], false, "before the quad: not rendered", 0, 26, "middle");
		}
		s.text(x0 + pw / 2, 52, cs.title, { size: 16, weight: 600 });
		cs.lines.forEach((l, k) => s.text(x0 + pw / 2, 440 + k * 18, l, { size: 12.5, color: INK2 }));
	});
	// Legend
	const ly = H - 34;
	s.add(`<rect x="300" y="${ly - 12}" width="22" height="14" fill="${BLUE}" fill-opacity="0.3" stroke="${BLUE}"/>`);
	s.text(330, ly, "kept: inside the sphere", { size: 12.5, anchor: "start" });
	s.add(`<rect x="520" y="${ly - 12}" width="22" height="14" fill="url(#hatch)" stroke="${ORANGE}"/>`);
	s.text(550, ly, "kept although outside the sphere (gap)", { size: 12.5, anchor: "start" });
	s.add(`<line x1="820" y1="${ly - 5}" x2="842" y2="${ly - 5}" stroke="${PURPLE}" stroke-width="3.5"/>`);
	s.text(850, ly, "quad and frustum", { size: 12.5, anchor: "start" });
	s.text(W / 2, H - 10, "Side cross-sections, model space. Everything else in the frustum is discarded.", { size: 12, color: INK2 });
	writeFileSync(join(OUT, "fig-kept-region.svg"), s.done());
}

console.log("written: fig-spaces.svg, fig-tangent-quad.svg, fig-states.svg, fig-kept-region.svg");
