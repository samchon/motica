import * as THREE from "three";

import { bindCollisionGeometry } from "../collision-inspection/bindCollisionGeometry";

/**
 * Give a projected piece its own mutable attributes, sharing all immutable buffers.
 *
 * Three r187 WebGLMorphtargets uploads a texture only when the number of
 * targets changes. A relative morph of weight one added to the position is
 * equivalent, and WebGLAttributes supports partial uploads on that buffer.
 */
export function createContactGeometry(
  source: THREE.BufferGeometry,
  normals: boolean,
): THREE.BufferGeometry {
  const geometry: THREE.BufferGeometry = new THREE.BufferGeometry();
  geometry.setIndex(source.index);
  for (const [name, attribute] of Object.entries(source.attributes))
    geometry.setAttribute(
      name,
      name === "position" || (normals && name === "normal")
        ? attribute.clone()
        : attribute,
    );
  geometry.morphAttributes = source.morphAttributes;
  geometry.morphTargetsRelative = source.morphTargetsRelative;
  geometry.userData = { ...source.userData };
  bindCollisionGeometry(geometry);
  // The renderer releases all attached attributes on disposal. Detach buffers
  // whose lifetime follows the prepared model before the renderer receives it.
  geometry.addEventListener("dispose", (): void => {
    geometry.setIndex(null);
    for (const name of Object.keys(geometry.attributes))
      if (geometry.getAttribute(name) === source.getAttribute(name))
        geometry.deleteAttribute(name);
  });
  return geometry;
}
