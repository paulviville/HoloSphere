/**
 * Shared GLSL: reconstruct a remote texel in model and local space, and the spherical filter.
 *
 *   remote clip --invFaceProjection--> remote view --invFaceView--> remote --TrInverse--> model --Tl--> local
 *
 * Uniforms:
 *   tDepth             remote depth buffer, window depth in [0, 1] (1 = far plane = background)
 *   invFaceProjection  inverse projection of the camera the frame was rendered with
 *   invFaceView        inverse view of that camera
 *   TrInverse          Remote-to-Model (current)
 *   Tl                 Model-to-Local (current)
 *   frameEye           the frame's eye in model space (from its camera, so late frames stay consistent)
 *   coneCos, coneHeight  tangent cone of the sphere from frameEye: cos of its half-angle, and the
 *                      distance from the eye to the tangent circle's plane
 *   sphereOnly         the frame's eye was inside the sphere: keep only what is inside
 */
export const reconstructVertex = /* glsl */ `
	varying vec2 vUv;

	void main () {
		vUv = uv;
		gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 );
	}
`;

export const reconstructUniforms = /* glsl */ `
	uniform mat4 projectionMatrix; // injected by three.js in the vertex stage only (viewMatrix is in both)
	uniform sampler2D tDepth;
	uniform mat4 invFaceProjection;
	uniform mat4 invFaceView;
	uniform mat4 TrInverse;
	uniform mat4 Tl;
	uniform vec3 frameEye;
	uniform float coneCos;
	uniform float coneHeight;
	uniform bool sphereOnly;
`;

export const reconstructFunctions = /* glsl */ `
	// Spherical filter (model space): inside the unit sphere, or — eye outside — inside the tangent
	// cone and in front of the tangent circle's plane (the gap between the quad and the sphere).
	bool keepTexel ( vec3 m ) {
		if ( dot( m, m ) < 1.0 ) return true;
		if ( sphereOnly ) return false;
		vec3 axis = normalize( -frameEye );       // eye -> centre
		vec3 toPoint = m - frameEye;
		float along = dot( toPoint, axis );        // distance along the cone axis
		return along < coneHeight && along > coneCos * length( toPoint );
	}

	// Remote texel (uv + window depth) -> model space.
	vec3 texelToModel ( vec2 uv, float windowDepth ) {
		vec4 remoteClip = vec4( vec3( uv, windowDepth ) * 2.0 - 1.0, 1.0 );
		vec4 remoteView = invFaceProjection * remoteClip;
		remoteView /= remoteView.w;
		vec4 remote = invFaceView * remoteView;
		return ( TrInverse * remote ).xyz;
	}

	vec3 modelToLocal ( vec3 m ) {
		return ( Tl * vec4( m, 1.0 ) ).xyz;
	}

	// Local space -> window depth of the local camera rendering this fragment.
	float localWindowDepth ( vec3 local ) {
		vec4 localClip = projectionMatrix * viewMatrix * vec4( local, 1.0 );
		return ( localClip.z / localClip.w ) * 0.5 + 0.5;
	}

	// The quad is double sided; seen from behind its u axis is mirrored.
	vec2 faceUv ( vec2 uv ) {
		return gl_FrontFacing ? uv : vec2( 1.0 - uv.x, uv.y );
	}
`;

export function reconstructUniformValues() {
	return {
		tDepth: { value: null },
		invFaceProjection: { value: null },
		invFaceView: { value: null },
		TrInverse: { value: null },
		Tl: { value: null },
		frameEye: { value: null },
		coneCos: { value: 1 },
		coneHeight: { value: 0 },
		sphereOnly: { value: true },
	};
}
