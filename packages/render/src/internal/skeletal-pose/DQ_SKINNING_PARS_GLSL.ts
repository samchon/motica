/**
 * The dual quaternion skinning functions, added after the skinning parameters.
 *
 * Dual quaternion linear blending is invariant under a common rigid change
 * of coordinates (Kavan et al. 2008, doi:10.1145/1409625.1409627). Use the
 * input vertex p as origin. Each joint (R,t) then translates by R p + t - p.
 * Near a half turn this avoids subtracting large rotated positions from
 * large translations after the single-precision blend. The rotation and
 * translation follow Algorithm 1, also implemented by libigl in
 * https://github.com/libigl/libigl/blob/v2.5.0/include/igl/dqs.cpp.
 */
export const DQ_SKINNING_PARS_GLSL: string = /* glsl */ `
#ifdef USE_SKINNING

	vec4 automovieRotationQuaternion( const in mat3 m ) {
		float trace = m[ 0 ][ 0 ] + m[ 1 ][ 1 ] + m[ 2 ][ 2 ];
		if ( trace > 0.0 ) {
			float s = 0.5 / sqrt( trace + 1.0 );
			return vec4( ( m[ 1 ][ 2 ] - m[ 2 ][ 1 ] ) * s, ( m[ 2 ][ 0 ] - m[ 0 ][ 2 ] ) * s, ( m[ 0 ][ 1 ] - m[ 1 ][ 0 ] ) * s, 0.25 / s );
		}
		if ( m[ 0 ][ 0 ] > m[ 1 ][ 1 ] && m[ 0 ][ 0 ] > m[ 2 ][ 2 ] ) {
			float s = 2.0 * sqrt( 1.0 + m[ 0 ][ 0 ] - m[ 1 ][ 1 ] - m[ 2 ][ 2 ] );
			return vec4( 0.25 * s, ( m[ 1 ][ 0 ] + m[ 0 ][ 1 ] ) / s, ( m[ 2 ][ 0 ] + m[ 0 ][ 2 ] ) / s, ( m[ 1 ][ 2 ] - m[ 2 ][ 1 ] ) / s );
		}
		if ( m[ 1 ][ 1 ] > m[ 2 ][ 2 ] ) {
			float s = 2.0 * sqrt( 1.0 + m[ 1 ][ 1 ] - m[ 0 ][ 0 ] - m[ 2 ][ 2 ] );
			return vec4( ( m[ 1 ][ 0 ] + m[ 0 ][ 1 ] ) / s, 0.25 * s, ( m[ 2 ][ 1 ] + m[ 1 ][ 2 ] ) / s, ( m[ 2 ][ 0 ] - m[ 0 ][ 2 ] ) / s );
		}
		float s = 2.0 * sqrt( 1.0 + m[ 2 ][ 2 ] - m[ 0 ][ 0 ] - m[ 1 ][ 1 ] );
		return vec4( ( m[ 2 ][ 0 ] + m[ 0 ][ 2 ] ) / s, ( m[ 2 ][ 1 ] + m[ 1 ][ 2 ] ) / s, 0.25 * s, ( m[ 0 ][ 1 ] - m[ 1 ][ 0 ] ) / s );
	}

	vec4 automovieQuaternionProduct( const in vec4 a, const in vec4 b ) {
		return vec4( a.w * b.xyz + b.w * a.xyz + cross( a.xyz, b.xyz ), a.w * b.w - dot( a.xyz, b.xyz ) );
	}

	mat4 automovieRigidBone( const in mat4 bone ) {
		mat4 rigid = bone;
		rigid[ 0 ][ 3 ] = 0.0;
		return rigid;
	}

	mat4 automovieStretch( const in float slot, const in mat4 bone ) {
		if ( bone[ 0 ][ 3 ] == 0.0 ) return mat4( 1.0 );
		return getBoneMatrix( slot + bone[ 0 ][ 3 ] );
	}

	void automovieJointDualQuaternion( const in mat4 bone, out vec4 rotation, out vec4 dual ) {
		mat4 joint = bindMatrixInverse * automovieRigidBone( bone ) * bindMatrix;
		rotation = automovieRotationQuaternion( mat3( joint ) );
		vec3 displacement = ( joint * vec4( position, 1.0 ) ).xyz - position;
		dual = 0.5 * automovieQuaternionProduct( vec4( displacement, 0.0 ), rotation );
	}

	void automovieBlendDualQuaternion( const in mat4 bx, const in mat4 by, const in mat4 bz, const in mat4 bw, const in vec4 weights, out vec4 blendRotation, out vec4 blendDual ) {
		vec4 rx; vec4 dx; automovieJointDualQuaternion( bx, rx, dx );
		vec4 ry; vec4 dy; automovieJointDualQuaternion( by, ry, dy );
		vec4 rz; vec4 dz; automovieJointDualQuaternion( bz, rz, dz );
		vec4 rw; vec4 dw; automovieJointDualQuaternion( bw, rw, dw );
		vec4 pivot = rx;
		float best = weights.x;
		if ( weights.y > best ) { best = weights.y; pivot = ry; }
		if ( weights.z > best ) { best = weights.z; pivot = rz; }
		if ( weights.w > best ) { best = weights.w; pivot = rw; }
		float wx = dot( rx, pivot ) < 0.0 ? - weights.x : weights.x;
		float wy = dot( ry, pivot ) < 0.0 ? - weights.y : weights.y;
		float wz = dot( rz, pivot ) < 0.0 ? - weights.z : weights.z;
		float ww = dot( rw, pivot ) < 0.0 ? - weights.w : weights.w;
		blendRotation = wx * rx + wy * ry + wz * rz + ww * rw;
		blendDual = wx * dx + wy * dy + wz * dz + ww * dw;
		float norm = length( blendRotation );
		blendRotation /= norm;
		blendDual /= norm;
	}

	vec3 automovieRotate( const in vec4 q, const in vec3 v ) {
		return v + 2.0 * cross( q.xyz, cross( q.xyz, v ) + q.w * v );
	}

#endif
`;
