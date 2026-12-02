/**
 * remote-view — the remote scene as the renderer sees it: the viewport sphere (Tr), the quad camera
 * of every local view of the group (one colour per user), the annotations in remote space.
 *
 * data-three-options: { group, interactive, camera }
 */
import { RemoteView } from "./common.js";

export default async function create(ctx) {
	const view = await new RemoteView(ctx, ctx.options).init();
	return view.instance();
}
