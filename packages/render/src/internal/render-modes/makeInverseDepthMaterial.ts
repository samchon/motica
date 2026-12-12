import * as THREE from "three";

/**
 * A depth material writing the reciprocal of camera-space distance, the
 * disparity quantity a relative-inverse depth frame normalizes. The vertex
 * stage includes three's morph and skinning chunks in the order of its own
 * depth shader (a plain rigid mesh compiles them out), so the depth of a posed
 * skinned character with correctives is the deformed surface's, morph before
 * skin, not the bind pose's. Both stages include three's clipping chunks, so a
 * clipping plane given to the material cuts the pass as it cuts a built-in
 * material.
 *
 * The value is positive for every fragment in front of the camera, so a
 * cleared zero pixel reads as infinitely far and needs no coverage mask. The
 * pass composits through a float target; the reciprocal is never quantized to
 * eight bits.
 */
export function makeInverseDepthMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    clipping: true,
    vertexShader: `
      #include <common>
      #include <morphtarget_pars_vertex>
      #include <skinning_pars_vertex>
      #include <clipping_planes_pars_vertex>
      varying float vViewZ;
      void main() {
        #include <skinbase_vertex>
        #include <morphinstance_vertex>
        #include <begin_vertex>
        #include <morphtarget_vertex>
        #include <skinning_vertex>
        vec4 worldPosition = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          worldPosition = instanceMatrix * worldPosition;
        #endif
        vec4 mvPosition = modelViewMatrix * worldPosition;
        vViewZ = -mvPosition.z;
        gl_Position = projectionMatrix * mvPosition;
        #include <clipping_planes_vertex>
      }`,
    fragmentShader: `
      varying float vViewZ;
      #include <clipping_planes_pars_fragment>
      void main() {
        #include <clipping_planes_fragment>
        float inverse = 1.0 / max(vViewZ, 1e-6);
        gl_FragColor = vec4(vec3(inverse), 1.0);
      }`,
  });
}
