import type * as THREE from "three";

import type { IDrawDownsampler } from "./IDrawDownsampler";
import type { IDrawPixelPackContext } from "./IDrawPixelPackContext";

/**
 * Create a lazy WebGL2 GPU 1x / 2x2 filter and async PBO readback helper for
 * one draw renderer.
 *
 * Allocates no GPU objects until the first draw readback and requires a
 * WebGL2 context, whose `PIXEL_PACK_BUFFER` and `fenceSync` carry the readback.
 */
export function createDrawDownsampler(
  renderer: IDownsamplerRenderer,
): IDrawDownsampler {
  const context: WebGLRenderingContext | IDrawPixelPackContext =
    renderer.getContext();
  const pack: IDrawPixelPackContext | undefined =
    renderer.capabilities?.isWebGL2 === true && "fenceSync" in context
      ? context
      : undefined;
  const enabled: boolean =
    pack !== undefined &&
    typeof renderer.copyFramebufferToTexture === "function";
  return {
    enabled,
    context: enabled ? pack : undefined,
    sourceWidth: 0,
    sourceHeight: 0,
    targetWidth: 0,
    targetHeight: 0,
    source: undefined,
    target: undefined,
    geometry: undefined,
    material: undefined,
    scene: undefined,
    camera: undefined,
    packs: [],
    packBytes: 0,
    disposed: false,
  };
}

interface IDownsamplerCapabilities {
  readonly isWebGL2?: boolean;
}

interface IDownsamplerRenderer
  extends Pick<THREE.WebGLRenderer, "copyFramebufferToTexture"> {
  readonly capabilities?: IDownsamplerCapabilities;
  getContext(): WebGLRenderingContext | IDrawPixelPackContext;
}
