/**
 * QuadMaterial — displays a remote frame on the quad, filtered by the sphere and composited at
 * the reconstructed depth.
 *
 * Stage: display        Paper: HoloSphere §filtering, §depth embedding (same chain as HoloCube Eq. 5–6)
 * Uniforms: stage (int, src/render/stages.js): 0 raw · 1 filtered (quad depth) · 2 embedded (default)
 *           · 3 positions (debug: rgb = p_m · 0.5 + 0.5, model space of the unit sphere)
 *           · 4 gap (debug: embedded, texels kept outside the sphere tinted orange).
 * Output: remote colour converted to the output colour space; stage 3: data, no conversion; stage 4: tint after conversion.
 * Simplifications vs draft: none (the draft's "× 2" colour hack is replaced by the colour-space conversion).
 * XR: works (per-eye projectionMatrix / viewMatrix injected by three.js).
 */
import * as THREE from "../../three/three.module.js";
import { reconstructVertex, reconstructUniforms, reconstructFunctions, reconstructUniformValues } from "./reconstruct.glsl.js";

const fragmentShader = /* glsl */ `
	uniform sampler2D tColor;
	uniform int stage;
	${reconstructUniforms}
	varying vec2 vUv;
	${reconstructFunctions}

	void main () {
		vec2 uv = faceUv( vUv );
		vec3 color = texture2D( tColor, uv ).rgb;

		if ( stage == 0 ) {                          // raw: the frame as a texture on the quad
			gl_FragDepth = gl_FragCoord.z;
			gl_FragColor = vec4( color, 1.0 );
			#include <colorspace_fragment>
			return;
		}

		float depth = texture2D( tDepth, uv ).r;
		if ( depth >= 1.0 ) discard;                 // background (far plane)

		vec3 model = texelToModel( uv, depth );
		if ( !keepTexel( model ) ) discard;          // spherical filter

		vec3 local = modelToLocal( model );
		gl_FragDepth = stage == 1 ? gl_FragCoord.z : localWindowDepth( local );


		gl_FragColor = vec4( color, 1.0 );
		#include <colorspace_fragment>
		if ( stage == 3 ) gl_FragColor = vec4( model * 0.5 + 0.5, 1.0 );
		if ( stage == 4 && dot( model, model ) >= 1.0 ) gl_FragColor.rgb = mix( gl_FragColor.rgb, vec3( 0.92, 0.41, 0.2 ), 0.65 ); // in the gap
	}
`;

export default class QuadMaterial extends THREE.ShaderMaterial {
	constructor() {
		super({
			uniforms: { tColor: { value: null }, stage: { value: 2 }, ...reconstructUniformValues() },
			vertexShader: reconstructVertex,
			fragmentShader,
			side: THREE.DoubleSide,
		});
	}
}
