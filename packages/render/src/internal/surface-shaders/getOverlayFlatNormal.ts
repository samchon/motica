import * as THREE from "three";

/**
 * Return the module's one flat normal texel.
 *
 * It gives normal overlays a tangent frame to bend.
 *
 * @returns The shared texture; consumers borrow it and never dispose it.
 */
export function getOverlayFlatNormal(): THREE.DataTexture {
  return FLAT;
}

/**
 * The one flat normal texel, made when the module loads.
 */
const FLAT: THREE.DataTexture = ((): THREE.DataTexture => {
  const texture: THREE.DataTexture = new THREE.DataTexture(
    new Uint8Array([128, 128, 255, 255]),
    1,
    1,
  );
  texture.colorSpace = THREE.NoColorSpace;
  texture.needsUpdate = true;
  return texture;
})();
