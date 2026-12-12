import type * as THREE from "three";

import type { IDrawPixelPackContext } from "./IDrawPixelPackContext";

/**
 * Reusable WebGL2 GPU resources for bit-exact 1x / 2x2 area-filter
 * downsampling, straight-alpha unpremultiplication, Y-flipping and async
 * readback through pooled `PIXEL_PACK_BUFFER`s.
 */
export interface IDrawDownsampler {
  /** Whether GPU downsampling and async PBO readback are supported. */
  readonly enabled: boolean;

  /** The WebGL2 context the pooled pack buffers belong to. */
  readonly context: IDrawPixelPackContext | undefined;

  /** Source drawing-buffer width currently allocated. */
  sourceWidth: number;

  /** Source drawing-buffer height currently allocated. */
  sourceHeight: number;

  /** Output target width currently allocated (`sourceWidth / factor`). */
  targetWidth: number;

  /** Output target height currently allocated (`sourceHeight / factor`). */
  targetHeight: number;

  /** Copy of the default framebuffer, allocated lazily. */
  source: THREE.FramebufferTexture | undefined;

  /** Top-down straight-alpha output target (`targetWidth x targetHeight`). */
  target: THREE.WebGLRenderTarget | undefined;

  /** Full-screen quad geometry, allocated lazily. */
  geometry: THREE.PlaneGeometry | undefined;

  /** GLSL3 exact integer 1x / 2x2 filter and unpremultiply shader. */
  material: THREE.RawShaderMaterial | undefined;

  /** Scene holding the single full-screen quad. */
  scene: THREE.Scene | undefined;

  /** Orthographic camera framing clip space. */
  camera: THREE.OrthographicCamera | undefined;

  /**
   * Idle pack buffers of `packBytes` each. A readback takes one and returns it
   * once its bytes are copied out, so overlapping readbacks never share one.
   */
  readonly packs: WebGLBuffer[];

  /** Byte size of every pooled pack buffer, `0` before the first readback. */
  packBytes: number;

  /** Whether GPU resources have been released. */
  disposed: boolean;
}
