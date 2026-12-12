import * as THREE from "three";

import type { IAutoMovieRenderFramebufferContext } from "../../scene/IAutoMovieRenderFramebufferContext";
import type { IAutoMovieRenderFramebufferRenderer } from "../../scene/IAutoMovieRenderFramebufferRenderer";
import { captureFramebufferRestore } from "../raster-processing/captureFramebufferRestore";
import type { IPrimaryFailure } from "./IPrimaryFailure";
import type { IRelativeDepthScratch } from "./IRelativeDepthScratch";
import { restoreRenderModeState } from "./restoreRenderModeState";

/**
 * Draw the depth pass's `relative` preset: render the scene's reciprocal
 * camera-space depth into the scratch's float target, reduce its minimum and
 * maximum over covered pixels through a 2x2 mip chain, and normalize every
 * pixel into the canvas in one fullscreen pass, near bright.
 *
 * The reduction is order-independent, so the bytes repeat for a repeated
 * frame. A pixel nothing covered reads zero inverse depth and normalizes to
 * black; a frame whose covered pixels share one depth flattens to black, as
 * `(v - min) / max(max - min, …)` with a zero span. The renderer's framebuffer
 * selection, raster rectangle, clear and tone-mapping state are captured
 * before and restored after the pipeline, every independent restoration
 * attempted after a failure.
 */
export function drawRelativeDepthPass(
  scratch: IRelativeDepthScratch,
  renderer: IRelativeDepthRenderer,
  scene: THREE.Scene,
  camera: THREE.Camera,
  width: number,
  height: number,
): void {
  if (scratch.disposed)
    throw new Error("The relative depth scratch was disposed.");
  if (
    renderer.getContext().getExtension("EXT_color_buffer_float") === null
  )
    throw new Error(
      "The depth pass's relative preset needs EXT_color_buffer_float, which this WebGL2 context does not offer.",
    );

  if (
    scratch.inverse === undefined ||
    scratch.inverseWidth !== width ||
    scratch.inverseHeight !== height
  ) {
    scratch.inverse?.dispose();
    for (const mip of scratch.mips) mip.dispose();
    scratch.inverse = new THREE.WebGLRenderTarget(width, height, {
      format: THREE.RGBAFormat,
      type: THREE.FloatType,
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
      depthBuffer: true,
      stencilBuffer: false,
      generateMipmaps: false,
      colorSpace: THREE.NoColorSpace,
    });
    scratch.inverseWidth = width;
    scratch.inverseHeight = height;
    scratch.mips = [];
    for (
      let levelWidth = width, levelHeight = height;
      levelWidth > 1 || levelHeight > 1;

    ) {
      levelWidth = Math.max(1, Math.ceil(levelWidth / 2));
      levelHeight = Math.max(1, Math.ceil(levelHeight / 2));
      scratch.mips.push(
        new THREE.WebGLRenderTarget(levelWidth, levelHeight, {
          format: THREE.RGBAFormat,
          type: THREE.FloatType,
          minFilter: THREE.NearestFilter,
          magFilter: THREE.NearestFilter,
          depthBuffer: false,
          stencilBuffer: false,
          generateMipmaps: false,
          colorSpace: THREE.NoColorSpace,
        }),
      );
    }
  }

  if (
    scratch.geometry === undefined ||
    scratch.reduceMaterial === undefined ||
    scratch.normalizeMaterial === undefined ||
    scratch.scene === undefined ||
    scratch.camera === undefined
  ) {
    scratch.geometry = new THREE.PlaneGeometry(2, 2);
    scratch.reduceMaterial = new THREE.RawShaderMaterial({
      glslVersion: THREE.GLSL3,
      uniforms: {
        source: { value: null },
        sourceWidth: { value: 0 },
        sourceHeight: { value: 0 },
      },
      vertexShader: VERTEX_SHADER,
      fragmentShader: REDUCE_SHADER,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
      blending: THREE.NoBlending,
    });
    scratch.normalizeMaterial = new THREE.RawShaderMaterial({
      glslVersion: THREE.GLSL3,
      uniforms: {
        inverse: { value: scratch.inverse.texture },
        bounds: { value: null },
      },
      vertexShader: VERTEX_SHADER,
      fragmentShader: NORMALIZE_SHADER,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
      blending: THREE.NoBlending,
    });
    scratch.scene = new THREE.Scene();
    scratch.scene.add(
      new THREE.Mesh(scratch.geometry, scratch.reduceMaterial),
    );
    scratch.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  }

  const restoreFramebuffer: () => void = captureFramebufferRestore(renderer);
  const autoClear: boolean = renderer.autoClear;
  const toneMapping: THREE.ToneMapping = renderer.toneMapping;
  const exposure: number = renderer.toneMappingExposure;
  let primary: IPrimaryFailure | undefined;
  try {
    renderer.toneMapping = THREE.NoToneMapping;
    renderer.toneMappingExposure = 1;

    // The scene's reciprocals. The pass materials write positive values, so
    // the black clear reads as infinitely far.
    renderer.setRenderTarget(scratch.inverse);
    renderer.setScissorTest(false);
    renderer.setViewport(0, 0, width, height);
    renderer.autoClear = true;
    renderer.render(scene, camera);

    // Min/max down the mip chain; level zero reads the full-res target.
    renderer.autoClear = false;
    const quad: THREE.Mesh = scratch.scene.children[0] as THREE.Mesh;
    quad.material = scratch.reduceMaterial;
    let source: THREE.Texture = scratch.inverse.texture;
    let sourceWidth: number = width;
    let sourceHeight: number = height;
    for (const mip of scratch.mips) {
      const uniforms: THREE.RawShaderMaterial["uniforms"] =
        scratch.reduceMaterial.uniforms;
      uniforms.source!.value = source;
      uniforms.sourceWidth!.value = sourceWidth;
      uniforms.sourceHeight!.value = sourceHeight;
      renderer.setRenderTarget(mip);
      renderer.setViewport(0, 0, mip.width, mip.height);
      renderer.render(scratch.scene, scratch.camera);
      source = mip.texture;
      sourceWidth = mip.width;
      sourceHeight = mip.height;
    }

    // Normalize into the canvas. An empty frame reduces to (0, 0), whose zero
    // span flattens every pixel to black.
    quad.material = scratch.normalizeMaterial;
    const normalizeUniforms: THREE.RawShaderMaterial["uniforms"] =
      scratch.normalizeMaterial.uniforms;
    normalizeUniforms.inverse!.value = scratch.inverse.texture;
    normalizeUniforms.bounds!.value =
      scratch.mips.length === 0
        ? scratch.inverse.texture
        : scratch.mips[scratch.mips.length - 1]!.texture;
    renderer.setRenderTarget(null);
    renderer.setViewport(0, 0, width, height);
    renderer.render(scratch.scene, scratch.camera);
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
  else restoreRenderModeState(operations);
}

const VERTEX_SHADER: string = `precision highp float;
in vec3 position;
void main() {
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`;

// Each texel holds the minimum in R and the maximum in G of the covered
// inverse depths under it; `(0, 0)` where nothing covered it. Coverage is a
// positive reciprocal, so the zero background never enters the reduction.
const REDUCE_SHADER: string = `precision highp float;
precision highp int;
uniform highp sampler2D source;
uniform int sourceWidth;
uniform int sourceHeight;
out vec4 fragColor;
void main() {
  ivec2 base = ivec2(gl_FragCoord.xy) * 2;
  float lo = 3.4028234663852886e38;
  float hi = 0.0;
  for (int dy = 0; dy < 2; dy++)
    for (int dx = 0; dx < 2; dx++) {
      ivec2 p = base + ivec2(dx, dy);
      if (p.x < sourceWidth && p.y < sourceHeight) {
        vec2 s = texelFetch(source, p, 0).rg;
        if (s.g > 0.0) {
          lo = min(lo, s.r);
          hi = max(hi, s.g);
        }
      }
    }
  if (hi == 0.0) lo = 0.0;
  fragColor = vec4(lo, hi, 0.0, 1.0);
}`;

// `(v - min) / (max - min)` per pixel, near bright, quantized by the RGBA8
// canvas. Background (zero reciprocal) and a zero span flatten to black.
const NORMALIZE_SHADER: string = `precision highp float;
uniform highp sampler2D inverse;
uniform highp sampler2D bounds;
out vec4 fragColor;
void main() {
  float v = texelFetch(inverse, ivec2(gl_FragCoord.xy), 0).r;
  vec2 mm = texelFetch(bounds, ivec2(0, 0), 0).rg;
  float span = mm.g - mm.r;
  float t = v > 0.0 && span > 0.0
    ? clamp((v - mm.r) / span, 0.0, 1.0)
    : 0.0;
  fragColor = vec4(vec3(t), 1.0);
}`;

type IRelativeDepthRenderer = Omit<
  IAutoMovieRenderFramebufferRenderer,
  "getContext"
> &
  Pick<
    THREE.WebGLRenderer,
    "autoClear" | "toneMapping" | "toneMappingExposure" | "render"
  > & {
    getContext(): IAutoMovieRenderFramebufferContext &
      Pick<WebGLRenderingContext, "getExtension">;
  };
