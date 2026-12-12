/**
 * The morphed position stretched by the weighted mean of its influences'
 * stretches, then moved by the blended unit dual quaternion. The blend
 * uses the input vertex as origin, so only the morph and stretch offset
 * needs rotation before restoring the origin.
 */
export const DQ_SKINNING_POSITION_GLSL: string = /* glsl */ `
#ifdef USE_SKINNING

	if ( dot( skinWeight, vec4( boneMatX[0][3], boneMatY[0][3], boneMatZ[0][3], boneMatW[0][3] ) ) > 0.0 ) {
		vec4 rest = bindMatrix * vec4( transformed, 1.0 );
		vec4 stretched = skinWeight.x * ( automovieStretchX * rest )
			+ skinWeight.y * ( automovieStretchY * rest )
			+ skinWeight.z * ( automovieStretchZ * rest )
			+ skinWeight.w * ( automovieStretchW * rest );
		transformed = ( inverse( bindMatrix ) * stretched ).xyz / stretched.w;
	}
	vec3 automovieDisplacement = automovieRotate( automovieSkinRotation, transformed - position )
		+ 2.0 * ( automovieSkinRotation.w * automovieSkinDual.xyz
			- automovieSkinDual.w * automovieSkinRotation.xyz
			+ cross( automovieSkinRotation.xyz, automovieSkinDual.xyz ) );
	transformed = position + automovieDisplacement;

#endif
`;
