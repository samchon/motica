import * as THREE from "three";

import type { ISkinReadbackPiece } from "./ISkinReadbackPiece";
import type { PosedSkinnedMesh } from "./PosedSkinnedMesh";
import { dualQuaternionSkinningVertex } from "./dualQuaternionSkinningVertex";

/**
 * Route Three's skin and morph chunks to one pixel per vertex index.
 *
 * WebGL2 gl_VertexID includes the index lookup, so repeated triangle corners
 * land on the same pixel. Points reuse Three's cached morph texture and
 * skeleton uniforms without changing the live mesh or drawing its material.
 */
export function createSkinReadbackPiece(
  part: string,
  mesh: PosedSkinnedMesh,
  side: number,
): ISkinReadbackPiece {
  const source: string = /* glsl */ `
    #include <common>
    #include <morphtarget_pars_vertex>
    #include <skinning_pars_vertex>
    varying vec3 localPosition;
    uniform int side;
    void main() {
      #include <skinbase_vertex>
      #include <begin_vertex>
      #include <morphtarget_vertex>
      #include <skinning_vertex>
      localPosition = transformed;
      vec2 pixel = vec2(gl_VertexID % side, gl_VertexID / side);
      gl_Position = vec4((pixel + 0.5) * (2.0 / float(side)) - 1.0, 0.0, 1.0);
      gl_PointSize = 1.0;
    }
  `;
  const material: THREE.ShaderMaterial = new THREE.ShaderMaterial({
    uniforms: { side: { value: side } },
    vertexShader: mesh.method === "dual-quaternion"
      ? dualQuaternionSkinningVertex(source)
      : source,
    fragmentShader: /* glsl */ `
      varying vec3 localPosition;
      void main() {
        gl_FragColor = vec4(localPosition, 1.0);
      }
    `,
    blending: THREE.NoBlending,
    depthTest: false,
    depthWrite: false,
    toneMapped: false,
  });
  const points: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial> =
    new THREE.Points(mesh.geometry, material);
  Object.assign(points, {
    isSkinnedMesh: true,
    skeleton: mesh.skeleton,
    bindMatrix: mesh.bindMatrix,
    bindMatrixInverse: mesh.bindMatrixInverse,
    frustumCulled: false,
  });
  return {
    part,
    mesh,
    points,
    positions: new Float32Array(3 * mesh.geometry.getAttribute("position").count),
  };
}
