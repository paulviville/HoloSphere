// Plots for the HoloSphere benchmarks:  node docs/benchmarks/plot.mjs  (run from HoloSphere/)
//   gap-volume.json  -> gap-volume.svg   (filter gap volume vs eye distance)
//   smoothness.json  -> smoothness.svg   (frame-to-frame image change along an approach into the sphere)
// Prints the smoothness summary (jump index at the state thresholds) as a markdown table.
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const dir = dirname(fileURLToPath(import.meta.url));
const INK = { primary: "#1f1f1e", secondary: "#5f5e5a", muted: "#8a8984", grid: "#e6e5e0", axis: "#bdbcb6", surface: "#fcfcfb", band: "#f3f2ef" };
const BLUE = "#2a78d6", ORANGE = "#eb6834";
const FONT = 'font-family="system-ui, -apple-system, Segoe UI, sans-serif"';
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;");

function frame(W, H, title, subtitle) {
	return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" ${FONT}>
<rect width="${W}" height="${H}" fill="${INK.surface}"/>
<text x="64" y="32" font-size="17" font-weight="600" fill="${INK.primary}">${esc(title)}</text>
<text x="64" y="52" font-size="12.5" fill="${INK.secondary}">${esc(subtitle)}</text>
`;
}

function axes({ x0, y0, w, h, xs, ys, xTicks, yTicks, xLabel, yLabel, xFmt = (v) => v, yFmt = (v) => v }) {
	let s = "";
	for (const v of yTicks) {
		const y = ys(v);
		s += `<line x1="${x0}" y1="${y}" x2="${x0 + w}" y2="${y}" stroke="${v === yTicks[0] ? INK.axis : INK.grid}"/>`;
		s += `<text x="${x0 - 8}" y="${y + 4}" font-size="11.5" text-anchor="end" fill="${INK.muted}">${yFmt(v)}</text>`;
	}
	for (const v of xTicks) s += `<text x="${xs(v)}" y="${y0 + h + 18}" font-size="11.5" text-anchor="middle" fill="${INK.muted}">${xFmt(v)}</text>`;
	s += `<text x="${x0 + w / 2}" y="${y0 + h + 40}" font-size="12" text-anchor="middle" fill="${INK.secondary}">${esc(xLabel)}</text>`;
	s += `<text x="${x0 - 46}" y="${y0 + h / 2}" font-size="12" text-anchor="middle" fill="${INK.secondary}" transform="rotate(-90 ${x0 - 46} ${y0 + h / 2})">${esc(yLabel)}</text>`;
	return s;
}

const path = (pts) => pts.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)},${y.toFixed(1)}`).join(" ");

/// Gap volume
{
	const data = JSON.parse(readFileSync(join(dir, "gap-volume.json"), "utf8"));
	const W = 860, H = 440, x0 = 78, y0 = 80, w = 740, h = 290;
	const xs = (L) => x0 + ((L - 1) / 9) * w, ys = (p) => y0 + h - (p / 25) * h;
	let s = frame(W, H, "Filter gap volume vs eye distance", "Volume kept outside the sphere (inside the tangent cone, between the quad and the tangent circle's plane), as a share of the sphere's volume.");
	s += `<rect x="${xs(1)}" y="${y0}" width="${xs(Math.SQRT2) - xs(1)}" height="${h}" fill="${INK.band}"/>`;
	s += `<text x="${(xs(1) + xs(Math.SQRT2)) / 2}" y="${y0 + 16}" font-size="11.5" text-anchor="middle" fill="${INK.secondary}">near</text>`;
	s += `<text x="${xs(Math.SQRT2) + 8}" y="${y0 + 16}" font-size="11.5" fill="${INK.secondary}">out (L ≥ √2)</text>`;
	s += axes({ x0, y0, w, h, xs, ys, xTicks: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], yTicks: [0, 5, 10, 15, 20, 25], xLabel: "eye distance to the centre L (sphere radii)", yLabel: "gap volume (% of the sphere)", yFmt: (v) => `${v} %` });
	s += `<line x1="${x0}" y1="${ys(25)}" x2="${x0 + w}" y2="${ys(25)}" stroke="${INK.muted}" stroke-dasharray="5 4"/>`;
	s += `<text x="${x0 + w - 4}" y="${ys(25) + 15}" font-size="11.5" text-anchor="end" fill="${INK.secondary}">limit 25 % (far away)</text>`;
	s += `<path d="${path(data.curve.map((r) => [xs(r.L), ys(r.gapPercentOfSphere)]))}" fill="none" stroke="${BLUE}" stroke-width="2"/>`;
	for (const r of data.rows.filter((r) => [2, 3, 4, 6, 10].includes(r.L))) {
		const x = xs(r.L), y = ys(r.gapPercentOfSphere);
		s += `<circle cx="${x}" cy="${y}" r="4.5" fill="${BLUE}" stroke="${INK.surface}" stroke-width="2"><title>L = ${r.L}: ${r.gapPercentOfSphere.toFixed(2)} % of the sphere (Monte Carlo ${((100 * r.monteCarlo) / ((4 / 3) * Math.PI)).toFixed(2)} %), depth at the rim ${r.thickness.toFixed(2)} radius</title></circle>`;
		s += `<text x="${x + 6}" y="${y - 9}" font-size="11.5" fill="${INK.primary}">${r.gapPercentOfSphere.toFixed(1)} %</text>`;
	}
	s += `<text x="${x0}" y="${H - 10}" font-size="11.5" fill="${INK.secondary}">gap = π (L − 1)² / (3 L (L + 1)) radius³ = (L − 1)² / (4 L (L + 1)) of the sphere; checked by Monte Carlo with the shader's keep test (±0.1 %).</text>`;
	writeFileSync(join(dir, "gap-volume.svg"), s + "</svg>\n");
}

/// Smoothness
{
	const data = JSON.parse(readFileSync(join(dir, "smoothness.json"), "utf8"));
	const sweeps = [["centre", "looking at the centre", BLUE], ["offCentre", "looking 25° off-centre", ORANGE]];
	const W = 900, H = 470, x0 = 78, y0 = 96, w = 780, h = 290, yMax = 30;
	const xs = (L) => x0 + ((3 - L) / 2.6) * w, ys = (v) => y0 + h - (Math.min(v, yMax) / yMax) * h;
	let s = frame(W, H, "Smoothness of the out → near → in transitions", `Eye moving straight into the sphere in steps of 0.01 radius; mean change between consecutive frames (|Δ| per channel, /255). ${data.canvas.join("×")} px, ${data.frameSize}² frames.`);
	const band = (a, b, label, fill) => {
		s += `<rect x="${xs(a)}" y="${y0}" width="${xs(b) - xs(a)}" height="${h}" fill="${fill}"/>`;
		s += `<text x="${(xs(a) + xs(b)) / 2}" y="${y0 - 8}" font-size="12" text-anchor="middle" fill="${INK.secondary}">${label}</text>`;
	};
	band(3, Math.SQRT2, "out", "none");
	band(Math.SQRT2, 1, "near", INK.band);
	band(1, 0.4, "in", "none");
	s += `<rect x="${xs(0.46)}" y="${y0}" width="${xs(0.4) - xs(0.46)}" height="${h}" fill="#fdeee6"/>`;
	s += `<text x="${xs(0.43)}" y="${y0 + 16}" font-size="11" text-anchor="middle" fill="${INK.secondary}">eye in the mask</text>`;
	s += axes({ x0, y0, w, h, xs, ys, xTicks: [3, 2.5, 2, 1.5, 1, 0.5], yTicks: [0, 10, 20, 30], xLabel: "eye distance to the centre L (sphere radii) — the eye moves left to right", yLabel: "change between frames (/255)" });
	for (const L of [Math.SQRT2, 1]) s += `<line x1="${xs(L)}" y1="${y0}" x2="${xs(L)}" y2="${y0 + h}" stroke="${INK.muted}" stroke-dasharray="4 4"/>`;
	let lx = x0 + 10;
	for (const [key, label, color] of sweeps) {
		const rows = data.sweeps[key].rows.filter((r) => r.change !== null);
		s += `<path d="${path(rows.map((r) => [xs(r.L), ys(r.change)]))}" fill="none" stroke="${color}" stroke-width="2" stroke-linejoin="round"/>`;
		for (const r of rows.filter((r, i) => i % 10 === 0)) s += `<circle cx="${xs(r.L)}" cy="${ys(r.change)}" r="7" fill="transparent"><title>${esc(label)}, L = ${r.L} (${r.state}): change ${r.change}, ${r.changedPercent} % of pixels changed, hologram covers ${r.coveragePercent} % of the view, frame ${r.frameMs} ms</title></circle>`;
		s += `<g transform="translate(${lx},${y0 + 40})"><line x1="0" y1="0" x2="22" y2="0" stroke="${color}" stroke-width="2"/><text x="30" y="4" font-size="12" fill="${INK.primary}">${esc(label)}</text></g>`;
		lx += 30 + label.length * 6.6 + 24;
	}
	s += `<text x="${x0}" y="${H - 10}" font-size="11.5" fill="${INK.secondary}">No jump at L = √2 or L = 1: the change at the threshold is within 2.5 % of its neighbours (jump index 1.005–1.024). Values above 30 are clipped (eye passing through the mask).</text>`;
	writeFileSync(join(dir, "smoothness.svg"), s + "</svg>\n");

	// Summary: jump index = change at a step / median change of the 3 steps before and after.
	const jump = (rows) => rows.map((r, i) => {
		if (i < 4 || i > rows.length - 4) return null;
		const n = [...rows.slice(i - 3, i), ...rows.slice(i + 1, i + 4)].map((x) => x.change).sort((a, b) => a - b);
		return { L: r.L, index: r.change / ((n[2] + n[3]) / 2) };
	}).filter(Boolean);
	console.log("| Sweep | jump at √2 | jump at 1 | max elsewhere (L ≥ 0.5) | frame ms (median / max) |\n|---|---|---|---|---|");
	for (const [key, label] of sweeps) {
		const rows = data.sweeps[key].rows;
		const j = jump(rows);
		const maxIn = (lo, hi) => Math.max(...j.filter((x) => x.L >= lo && x.L <= hi).map((x) => x.index));
		const elsewhere = Math.max(...j.filter((x) => x.L >= 0.5 && !(x.L >= 1.37 && x.L <= 1.46) && !(x.L >= 0.96 && x.L <= 1.04)).map((x) => x.index));
		const ms = rows.slice(1).map((r) => r.frameMs).sort((a, b) => a - b);
		console.log(`| ${label} | ${maxIn(1.39, 1.44).toFixed(3)} | ${maxIn(0.98, 1.02).toFixed(3)} | ${elsewhere.toFixed(3)} | ${ms[ms.length >> 1]} / ${ms[ms.length - 1]} |`);
	}
}

/// Texel size vs eye distance (texel-size.json, from texel-size.mjs)
{
	const data = JSON.parse(readFileSync(join(dir, "texel-size.json"), "utf8"));
	const W = 900, H = 470, x0 = 78, y0 = 96, w = 780, h = 290;
	const yMin = 0.01, yMax = 2; // mm, log scale
	const xs = (L) => x0 + ((6 - L) / 5.5) * w, ys = (v) => y0 + h - (Math.log10(v / yMin) / Math.log10(yMax / yMin)) * h;
	let s = frame(W, H, "Texel size as the eye moves in", `Fixed ${data.resolution}² frames; the quad shrinks as the eye moves in · radius ${data.radiusM} m · ${data.eyeFovDeg}° eye looking at the centre`);
	const band = (a, b, label, fill) => {
		s += `<rect x="${xs(a)}" y="${y0}" width="${xs(b) - xs(a)}" height="${h}" fill="${fill}"/>`;
		s += `<text x="${(xs(a) + xs(b)) / 2}" y="${y0 - 8}" font-size="12" text-anchor="middle" fill="${INK.secondary}">${label}</text>`;
	};
	band(6, Math.SQRT2, "out (tangent quad)", "none");
	band(Math.SQRT2, 1, "near", INK.band);
	band(1, 0.5, "in", "none");
	s += axes({ x0, y0, w, h, xs, ys, xTicks: [6, 5, 4, 3, 2, 1.5, 1, 0.5], yTicks: [0.01, 0.1, 1], xLabel: "eye distance to the centre L (sphere radii) — the eye moves left to right", yLabel: "texel size (mm, log scale)", yFmt: (v) => `${v} mm` });
	for (const v of [0.02, 0.05, 0.2, 0.5, 2]) s += `<line x1="${x0}" y1="${ys(v)}" x2="${x0 + w}" y2="${ys(v)}" stroke="${INK.grid}" stroke-dasharray="2 4"/>`;
	for (const L of [Math.SQRT2, 1]) s += `<line x1="${xs(L)}" y1="${y0}" x2="${xs(L)}" y2="${y0 + h}" stroke="${INK.muted}" stroke-dasharray="4 4"/>`;
	const series = [["texelQuadMm", "on the quad (= the sphere's front surface, out and near)", BLUE], ["texelCentreMm", "at the sphere's centre plane", ORANGE]];
	for (const [key, , color] of series) {
		// break the line at the out -> near switch (the quad changes)
		const segments = [data.rows.filter((r) => r.status === "out"), data.rows.filter((r) => r.status !== "out")];
		for (const seg of segments) s += `<path d="${path(seg.map((r) => [xs(r.L), ys(r[key])]))}" fill="none" stroke="${color}" stroke-width="2"/>`;
		for (const L of [6, 3, 1.42, 1.4, 1, 0.5]) {
			const r = data.rows.find((q) => Math.abs(q.L - L) < 0.011);
			s += `<circle cx="${xs(r.L)}" cy="${ys(r[key])}" r="3.5" fill="${color}" stroke="${INK.surface}" stroke-width="1.5"><title>L = ${r.L} (${r.status}): ${r[key]} mm</title></circle>`;
			s += `<text x="${xs(r.L) + 6}" y="${ys(r[key]) - 7}" font-size="11" fill="${color}">${r[key] < 0.1 ? r[key].toFixed(3) : r[key].toFixed(2)}</text>`;
		}
	}
	let lx = x0;
	for (const [, label, color] of series) {
		s += `<line x1="${lx}" y1="${H - 18}" x2="${lx + 22}" y2="${H - 18}" stroke="${color}" stroke-width="2"/><text x="${lx + 28}" y="${H - 14}" font-size="12" fill="${INK.secondary}">${esc(label)}</text>`;
		lx += 400;
	}
	writeFileSync(join(dir, "texel-size.svg"), s + "</svg>\n");
}
