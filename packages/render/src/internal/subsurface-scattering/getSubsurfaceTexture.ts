import * as THREE from "three";

import { SUBSURFACE_TEXTURE_SIZE } from "./SUBSURFACE_TEXTURE_SIZE";
import { subsurfaceTable } from "./subsurfaceTable";

/**
 * Return the module-shared 64-by-32 red half-float subsurface lookup wrapper.
 *
 * Consumers borrow its immutable sampling and content state; module retention
 * has no explicit final disposal boundary.
 *
 * @returns The shared texture.
 */
export function getSubsurfaceTexture(): THREE.DataTexture {
  return SHARED;
}

/**
 * The 64-by-32 red half-float subsurface lookup, made when the module loads.
 */
const SHARED: THREE.DataTexture = ((): THREE.DataTexture => {
  const table: number[][] = subsurfaceTable();
  const data: Uint16Array = new Uint16Array(
    SUBSURFACE_TEXTURE_SIZE.cosines * SUBSURFACE_TEXTURE_SIZE.blurs,
  );
  table.forEach((row: number[], j: number): void =>
    row.forEach((value: number, i: number): void => {
      data[j * SUBSURFACE_TEXTURE_SIZE.cosines + i] =
        THREE.DataUtils.toHalfFloat(value);
    }),
  );
  const texture: THREE.DataTexture = new THREE.DataTexture(
    data,
    SUBSURFACE_TEXTURE_SIZE.cosines,
    SUBSURFACE_TEXTURE_SIZE.blurs,
    THREE.RedFormat,
    THREE.HalfFloatType,
  );
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.needsUpdate = true;
  return texture;
})();
