/**
 * local-view — one user's local scene with the HoloSphere display, sharing a group (Tl, Tr,
 * annotations) with other canvases on the slide, typically a remote-view.
 *
 * data-three-options: { group, interactive, picking, autoOrbit, camera, color, stage, frameSize, annotations }
 *   interactive: orbit with the mouse; picking: hover pointer, Shift+click adds an annotation.
 * Events: stage · orbit · zoomTo({zoom}) · zoom({value}) · size({value}) · pan({value})
 *         annotations(list) · clearAnnotations() · resetView()
 */
import { SphereView } from "./common.js";

export default async function create(ctx) {
	const view = await new SphereView(ctx, ctx.options).init();
	return view.instance();
}
