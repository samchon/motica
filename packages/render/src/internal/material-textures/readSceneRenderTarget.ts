import type { IAutoMovieRenderTextureTarget } from "@automovie/interface";
import * as THREE from "three";

import { isData3DTexture } from "../three-kinds/isData3DTexture";
import { isDataArrayTexture } from "../three-kinds/isDataArrayTexture";
import { isWebGLCubeRenderTarget } from "../three-kinds/isWebGLCubeRenderTarget";
import { readTextureUploadFormat } from "./readTextureUploadFormat";

/**
 * Read a host-owned 2D target's complete attachment profile before drawing.
 *
 * Cube targets report six colour and depth faces; array and volume targets
 * report unknown formats. Depth without a custom texture takes the r186
 * D24/D24S8 four-byte bound; custom float depth with stencil takes the
 * eight-byte D32FS8 profile. Native GL truncates a fractional target size, so
 * the reported extents are the truncated pixel counts. The target owns its
 * allocation identity apart from its texture's Source. No target state, pixel
 * or caller lifetime changes.
 *
 * @param owner The owner the record names.
 * @param target The host's target.
 * @param transmissionScope The transmission scope the target serves, if any.
 * @returns The target's extents, formats, mipmapping, samples, depth bytes and
 *   faces.
 */
export function readSceneRenderTarget(
  owner: string,
  target: THREE.RenderTarget,
  transmissionScope?: string,
): IAutoMovieRenderTextureTarget {
  const cube: boolean = isWebGLCubeRenderTarget(target);
  const unsupported: boolean =
    target.depth !== 1 ||
    target.textures.some(
      (texture: THREE.Texture): boolean =>
        isDataArrayTexture(texture) ||
        isData3DTexture(texture),
    );
  const depth: THREE.DepthTexture | null = target.depthTexture;
  const depthBytesPerTexel: number | null = !target.depthBuffer
    ? 0
    : depth === null
      ? 4
      : depth.type === THREE.FloatType
        ? target.stencilBuffer || depth.format === THREE.DepthStencilFormat
          ? 8
          : 4
        : depth.type === THREE.UnsignedIntType ||
            depth.type === THREE.UnsignedInt248Type
          ? 4
          : depth.type === THREE.UnsignedShortType
            ? target.stencilBuffer || depth.format === THREE.DepthStencilFormat
              ? 4
              : 2
            : null;
  return {
    owner,
    transmissionScope,
    width: Math.floor(target.width),
    height: Math.floor(target.height),
    formats: target.textures.map(
      (
        texture: THREE.Texture,
      ): ReturnType<typeof readTextureUploadFormat> =>
        unsupported ? undefined : readTextureUploadFormat(texture),
    ),
    mipmapped: target.textures.some(
      (texture: THREE.Texture): boolean =>
        texture.generateMipmaps || texture.mipmaps.length > 1,
    ),
    samples: target.samples,
    depthBytesPerTexel,
    depthTexture: target.depthBuffer && depth !== null,
    faces: cube ? 6 : 1,
  };
}
