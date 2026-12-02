// Gap volume of the HoloSphere filter: the region kept although it is outside the sphere — inside the
// tangent cone, in front of the tangent circle's plane, and behind the quad (the camera's near plane).
//   node docs/benchmarks/gap-volume.mjs > docs/benchmarks/gap-volume.json
//
// Model space: unit sphere at the origin, eye on the +z axis at distance L, looking at the centre
// (out state: quad tangent at the front pole; near state with the camera aimed at the centre: same plane).
// Distances d are measured from the eye along the axis eye -> centre.
//   quad (near plane)        d1 = L - 1
//   tangent circle's plane   d2 = L - 1/L
//   cone half-angle          tan α = 1 / sqrt(L² - 1)
//   cone frustum between d1 and d2:  V_f = π tan²α (d2³ - d1³) / 3
//   sphere cap in front of d2 (height c = 1 - 1/L, entirely inside the cone):  V_c = π c² (3 - c) / 3
//   gap = V_f - V_c, which simplifies to  π (L - 1)² / (3 L (L + 1)),
//   i.e. a fraction (L - 1)² / (4 L (L + 1)) of the sphere volume (-> 1/4 when L -> ∞).
// Checked with Monte Carlo sampling using the shader's keep test (keepTexel) plus the near plane.

const sphereVolume = (4 / 3) * Math.PI;

export function gapAnalytic(L) {
	if (L <= 1) return { gap: 0, cone: 0, cap: 0 };
	const tan2 = 1 / (L * L - 1);
	const d1 = L - 1, d2 = L - 1 / L;
	const cone = (Math.PI * tan2 * (d2 ** 3 - d1 ** 3)) / 3;
	const c = 1 - 1 / L;
	const cap = (Math.PI * c * c * (3 - c)) / 3;
	const closedForm = (Math.PI * (L - 1) ** 2) / (3 * L * (L + 1));
	return { gap: cone - cap, cone, cap, closedForm };
}

/** Same test as reconstruct.glsl.js › keepTexel, plus "behind the quad" (rendered at all). */
function keptOutside(p, L) {
	const eye = [0, 0, L];
	if (p[0] ** 2 + p[1] ** 2 + p[2] ** 2 < 1) return false; // inside the sphere: not the gap
	const axis = [0, 0, -1];
	const to = [p[0] - eye[0], p[1] - eye[1], p[2] - eye[2]];
	const along = to[0] * axis[0] + to[1] * axis[1] + to[2] * axis[2];
	const len = Math.hypot(...to);
	const cos = Math.sqrt(1 - 1 / (L * L));
	const inCone = along < L - 1 / L && along > cos * len;
	return inCone && along > L - 1; // behind the quad
}

// Deterministic PRNG (mulberry32) so the check is reproducible.
function rng(seed) {
	return () => {
		seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
		let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
		t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
		return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
	};
}

export function gapMonteCarlo(L, samples = 2_000_000, seed = 1) {
	if (L <= 1) return 0;
	const random = rng(seed);
	// Bounding box of the gap: |x|,|y| <= 1 (cone radius at d2 is H < 1), z in [1/L, 1].
	const zMin = 1 / L, zMax = 1, boxVolume = 4 * (zMax - zMin);
	let hits = 0;
	for (let i = 0; i < samples; i++) {
		const p = [random() * 2 - 1, random() * 2 - 1, zMin + random() * (zMax - zMin)];
		if (keptOutside(p, L)) hits++;
	}
	return (boxVolume * hits) / samples;
}

const rows = [];
for (const L of [1.05, 1.1, 1.2, 1.3, Math.SQRT2, 1.5, 1.75, 2, 2.5, 3, 4, 5, 6, 8, 10, 20, 50]) {
	const a = gapAnalytic(L);
	rows.push({ L: +L.toFixed(4), gap: a.gap, closedForm: a.closedForm, gapPercentOfSphere: (100 * a.gap) / sphereVolume, thickness: 1 - 1 / L, monteCarlo: gapMonteCarlo(L) });
}
const curve = [];
for (let L = 1.0; L <= 10.0001; L += 0.02) curve.push({ L: +L.toFixed(2), gapPercentOfSphere: (100 * gapAnalytic(L).gap) / sphereVolume });
const limit = (100 * (Math.PI / 3)) / sphereVolume; // L -> ∞: cylinder of radius 1 and height 1 minus a hemisphere = π/3
process.stdout.write(JSON.stringify({ rows, curve, limitPercent: limit }, null, 1));
