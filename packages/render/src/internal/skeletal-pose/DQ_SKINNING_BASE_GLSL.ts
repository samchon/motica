/**
 * The once-per-vertex dual quaternion blend and each influence's stretch,
 * added after the skinning base.
 */
export const DQ_SKINNING_BASE_GLSL: string = /* glsl */ `
#ifdef USE_SKINNING

	vec4 automovieSkinRotation;
	vec4 automovieSkinDual;
	automovieBlendDualQuaternion( boneMatX, boneMatY, boneMatZ, boneMatW, skinWeight, automovieSkinRotation, automovieSkinDual );
	mat4 automovieStretchX = automovieStretch( skinIndex.x, boneMatX );
	mat4 automovieStretchY = automovieStretch( skinIndex.y, boneMatY );
	mat4 automovieStretchZ = automovieStretch( skinIndex.z, boneMatZ );
	mat4 automovieStretchW = automovieStretch( skinIndex.w, boneMatW );

#endif
`;
