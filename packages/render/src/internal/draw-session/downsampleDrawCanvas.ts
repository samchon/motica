import * as THREE from "three";

import type { IAutoMovieRenderFramebufferRenderer } from "../../scene/IAutoMovieRenderFramebufferRenderer";
import { copyDisplayToTexture } from "../film-compositing/copyDisplayToTexture";
import { captureFramebufferRestore } from "../raster-processing/captureFramebufferRestore";
import { restoreRenderModeState } from "../render-modes/restoreRenderModeState";
import type { IDrawDownsampler } from "./IDrawDownsampler";
import type { IDrawPixelPackContext } from "./IDrawPixelPackContext";
import { readDrawTargetPixels } from "./readDrawTargetPixels";

/**
 * Filter and Y-flip a default framebuffer on the GPU with exact integer 1x or
 * 2x2 area filtering and straight-alpha conversion, and start reading back
 * top-down RGBA bytes through a pooled `PIXEL_PACK_BUFFER` and a fence.
 *
 * The GPU commands are queued and the renderer's state restored before this
 * returns, so the caller can assemble CPU-side results while the transfer
 * completes and await the promise last.
 *
 * Returns `undefined` when GPU readback is disabled or unavailable so the
 * caller falls back to CPU `packDrawPixels`.
 */
export function downsampleDrawCanvas(
  downsampler: IDrawDownsampler,
  renderer: IDownsampleRenderer,
  width: number,
  height: number,
  factor: number,
  packedBuffer?: Uint8Array,
): Promise<Uint8Array> | undefined {
  const context: IDrawPixelPackContext | undefined = downsampler.context;
  if (
    context === undefined ||
    !downsampler.enabled ||
    downsampler.disposed ||
    (factor !== 1 && factor !== 2) ||
    width <= 0 ||
    height <= 0 ||
    width % factor !== 0 ||
    height % factor !== 0
  )
    return undefined;

  const outWidth: number = width / factor;
  const outHeight: number = height / factor;
  const outLength: number = outWidth * outHeight * 4;
  const out: Uint8Array =
    packedBuffer !== undefined && packedBuffer.length === outLength
      ? packedBuffer
      : new Uint8Array(outLength);

  if (
    downsampler.source === undefined ||
    downsampler.sourceWidth !== width ||
    downsampler.sourceHeight !== height
  ) {
    downsampler.source?.dispose();
    downsampler.source = new THREE.FramebufferTexture(width, height);
    downsampler.sourceWidth = width;
    downsampler.sourceHeight = height;
  }

  if (
    downsampler.target === undefined ||
    downsampler.targetWidth !== outWidth ||
    downsampler.targetHeight !== outHeight
  ) {
    downsampler.target?.dispose();
    downsampler.target = new THREE.WebGLRenderTarget(outWidth, outHeight, {
      format: THREE.RGBAFormat,
      type: THREE.UnsignedByteType,
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
      depthBuffer: false,
      stencilBuffer: false,
      generateMipmaps: false,
      colorSpace: THREE.NoColorSpace,
    });
    downsampler.targetWidth = outWidth;
    downsampler.targetHeight = outHeight;
  }

  if (
    downsampler.geometry === undefined ||
    downsampler.material === undefined ||
    downsampler.scene === undefined ||
    downsampler.camera === undefined
  ) {
    downsampler.geometry = new THREE.PlaneGeometry(2, 2);
    downsampler.material = new THREE.RawShaderMaterial({
      glslVersion: THREE.GLSL3,
      uniforms: {
        source: { value: downsampler.source },
        sourceHeight: { value: height },
        factor: { value: factor },
      },
      vertexShader: VERTEX_SHADER,
      fragmentShader: FRAGMENT_SHADER,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
      blending: THREE.NoBlending,
    });
    downsampler.scene = new THREE.Scene();
    downsampler.scene.add(
      new THREE.Mesh(downsampler.geometry, downsampler.material),
    );
    downsampler.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  }

  const restoreFramebuffer: () => void = captureFramebufferRestore(renderer);
  const autoClear: boolean = renderer.autoClear;
  const toneMapping: THREE.ToneMapping = renderer.toneMapping;
  const exposure: number = renderer.toneMappingExposure;
  let primary: { error: unknown } | undefined;
  let reading: Promise<Uint8Array> | undefined;
  try {
    copyDisplayToTexture(renderer, downsampler.source);
    const uniforms: THREE.RawShaderMaterial["uniforms"] =
      downsampler.material.uniforms;
    uniforms.source!.value = downsampler.source;
    uniforms.sourceHeight!.value = height;
    uniforms.factor!.value = factor;
    renderer.setRenderTarget(downsampler.target);
    renderer.setScissorTest(false);
    renderer.setViewport(0, 0, outWidth, outHeight);
    renderer.autoClear = false;
    renderer.toneMapping = THREE.NoToneMapping;
    renderer.toneMappingExposure = 1;
    renderer.render(downsampler.scene, downsampler.camera);
    // Queue the pack copy and its fence while the target is bound, before
    // restoring state, so the WebGL state is clean during the transfer.
    reading = readDrawTargetPixels(
      downsampler,
      context,
      outWidth,
      outHeight,
      out,
    );
  } catch (error) {
    primary = { error };
  }
  const operations: (() => void)[] = [
    (): void => {
      renderer.autoClear = autoClear;
    },
    (): void => {
      renderer.toneMapping = toneMapping;
    },
    (): void => {
      renderer.toneMappingExposure = exposure;
    },
    restoreFramebuffer,
  ];
  if (primary !== undefined) restoreRenderModeState(operations, primary);
  try {
    restoreRenderModeState(operations);
  } catch (error) {
    // The queued transfer still settles; nothing awaits it once restoring fails.
    void reading!.catch((): undefined => undefined);
    throw error;
  }
  return reading!;
}

const VERTEX_SHADER: string = `precision highp float;
in vec3 position;
void main() {
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`;

// Bit-exact GLSL3 equivalent of `packDrawPixels` for `factor === 1` and
// `factor === 2`: flips Y so the pack readback reads rows directly
// in top-down order, sums premultiplied RGBA8 texels in integer domain, and
// unpremultiplies via exact round-half-up integer division
// `min(255, (sum.rgb * 510 + alpha) / (alpha * 2))`.
const FRAGMENT_SHADER: string = `precision highp float;
precision highp int;
uniform highp sampler2D source;
uniform int sourceHeight;
uniform int factor;
out vec4 fragColor;
void main() {
  int dstX = int(gl_FragCoord.x);
  int dstY = int(gl_FragCoord.y);
  ivec4 result;
  if (factor == 1) {
    int srcY = sourceHeight - 1 - dstY;
    ivec4 p = ivec4(floor(texelFetch(source, ivec2(dstX, srcY), 0) * 255.0 + 0.5));
    int alpha = p.a;
    if (alpha == 255) {
      result = p;
    } else if (alpha > 0) {
      ivec3 rgb = min(ivec3(255), (p.rgb * 510 + alpha) / (alpha * 2));
      result = ivec4(rgb, alpha);
    } else {
      result = ivec4(0);
    }
  } else {
    int srcX = dstX * 2;
    int srcYTop = sourceHeight - 1 - dstY * 2;
    int srcYBottom = srcYTop - 1;
    ivec4 p00 = ivec4(floor(texelFetch(source, ivec2(srcX, srcYTop), 0) * 255.0 + 0.5));
    ivec4 p10 = ivec4(floor(texelFetch(source, ivec2(srcX + 1, srcYTop), 0) * 255.0 + 0.5));
    ivec4 p01 = ivec4(floor(texelFetch(source, ivec2(srcX, srcYBottom), 0) * 255.0 + 0.5));
    ivec4 p11 = ivec4(floor(texelFetch(source, ivec2(srcX + 1, srcYBottom), 0) * 255.0 + 0.5));
    ivec4 sum = p00 + p10 + p01 + p11;
    int alpha = sum.a;
    if (alpha == 1020) {
      result = ivec4((sum.rgb + 2) >> 2, 255);
    } else if (alpha > 0) {
      ivec3 rgb = min(ivec3(255), (sum.rgb * 510 + alpha) / (alpha * 2));
      result = ivec4(rgb, (alpha + 2) >> 2);
    } else {
      result = ivec4(0);
    }
  }
  fragColor = vec4(result) / 255.0;
}`;

type IDownsampleRenderer = IAutoMovieRenderFramebufferRenderer &
  Pick<
    THREE.WebGLRenderer,
    | "autoClear"
    | "toneMapping"
    | "toneMappingExposure"
    | "resetState"
    | "copyFramebufferToTexture"
    | "render"
  >;
