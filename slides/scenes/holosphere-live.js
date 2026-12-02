/**
 * holosphere-live — the real pipeline in one canvas: local scene, HoloSphere display, the Venice
 * mask rendered in-process for the view camera, filtered and depth-embedded.
 *
 * data-three-options: { stage, autoOrbit, interactive, camera, probe, grid, pedestal, viewport: {radius} }
 * Events: stage(id) · orbit(speed|bool) · viewportRadius(r) · probe(bool)
 */
import { SphereView } from "./common.js";

export default async function create(ctx) {
	const view = await new SphereView(ctx, { autoOrbit: 0.18, ...ctx.options }).init();
	return view.instance();
}
