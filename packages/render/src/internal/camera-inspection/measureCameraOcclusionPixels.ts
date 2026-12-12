import type {
  IAutoMoviePlacedPixelsError,
  IAutoMovieResult,
  IAutoMovieSemanticMaskBinding,
  IAutoMovieSemanticMaskEntry,
} from "@automovie/interface";
import * as THREE from "three";

import type { AutoMovieRenderInspectionCamera } from "../../scene/AutoMovieRenderInspectionCamera";
import { maskRoots } from "../semantic-mask/maskRoots";
import { nearestSemanticMaskRoot } from "../semantic-mask/nearestSemanticMaskRoot";
import { readSceneSemanticMask } from "../semantic-mask/readSceneSemanticMask";
import { isBufferAttribute } from "../three-kinds/isBufferAttribute";
import { isLine } from "../three-kinds/isLine";
import { isMaterial } from "../three-kinds/isMaterial";
import { isMesh } from "../three-kinds/isMesh";
import { isPoints } from "../three-kinds/isPoints";
import { isSprite } from "../three-kinds/isSprite";
import type { ICameraOcclusionDrawRange } from "./ICameraOcclusionDrawRange";
import type { ICameraOcclusionDrawable } from "./ICameraOcclusionDrawable";
import type { ICameraOcclusionLease } from "./ICameraOcclusionLease";
import { refuseCameraMeasurement } from "./refuseCameraMeasurement";
import type { ICameraOcclusionRegion } from "./ICameraOcclusionRegion";
import type { IMeasureCameraOcclusionPixelsProps } from "./IMeasureCameraOcclusionPixelsProps";
import { nativeOpaqueMaterial } from "./nativeOpaqueMaterial";
import { nativeRenderCallbacks } from "./nativeRenderCallbacks";
import { projectRange } from "./projectRange";
import { renderCameraOcclusionMasks } from "./renderCameraOcclusionMasks";
import { subjectRegion } from "./subjectRegion";

/**
 * Measure target-only and composited pixel occupancy for an admitted Draw
 * frame.
 *
 * Only the delivered pixels the subject's projected bounds can reach are
 * rendered. The scratch framebuffer covers that rectangle, and the viewport
 * keeps the full delivery raster at a negative offset, so each scratch sample
 * is rasterized at the same position, by the same camera, as in the delivered
 * frame. Pixels outside the rectangle cannot hold the subject. The audit has no
 * budget: it runs only in the capture and delivery hosts, which must complete
 * it, so any refusal is a scene or renderer the binary masks cannot reproduce.
 *
 * @param props Renderer, original scene and camera, required subject and
 *   delivered raster.
 * @returns The isolated and visible pixel counts with the passes rendered, or
 *   the reason the frame cannot be audited this way.
 */
export function measureCameraOcclusionPixels(
  props: IMeasureCameraOcclusionPixelsProps,
  lease?: ICameraOcclusionLease,
): IAutoMovieResult<AutoMovieRenderInspectionCamera.IMeasuredPlacedPixels, IAutoMoviePlacedPixelsError, null> {
  const { renderer, scene, camera, target, width, height, factor } = props;
  const sampleWidth: number = width * factor;
  const sampleHeight: number = height * factor;
  function unsupported(reason: string): IAutoMovieResult<AutoMovieRenderInspectionCamera.IMeasuredPlacedPixels, IAutoMoviePlacedPixelsError, null> {
    return refuseCameraMeasurement(
      "placed-pixels", "unmeasured", "$input", { width, height, target: target.name },
      reason, "Use a supported delivery renderer and an unambiguous placed target.",
    );
  }
  if (
    (factor !== 1 && factor !== 2) ||
    ![width, height, sampleWidth * sampleHeight * 4].every(
      (value: number): boolean => value > 0,
    )
  )
    return unsupported("invalid delivery pixel audit request");

  const context: WebGLRenderingContext | WebGL2RenderingContext =
    renderer.getContext();
  const attributes: WebGLContextAttributes | null =
    context.getContextAttributes();
  if (
    renderer.getRenderTarget() !== null ||
    renderer.getPixelRatio() !== 1 ||
    renderer.getScissorTest() ||
    context.isContextLost() ||
    attributes === null ||
    !attributes.depth ||
    attributes.antialias ||
    attributes.stencil ||
    renderer.xr.enabled ||
    renderer.shadowMap.enabled ||
    !renderer.autoClear ||
    !renderer.autoClearColor ||
    !renderer.autoClearDepth ||
    renderer.clippingPlanes.length !== 0 ||
    renderer.capabilities.reversedDepthBuffer ||
    renderer.capabilities.logarithmicDepthBuffer ||
    camera.coordinateSystem !== THREE.WebGLCoordinateSystem ||
    camera.reversedDepth ||
    scene.overrideMaterial !== null ||
    !nativeRenderCallbacks(scene)
  )
    return unsupported("unsupported delivery render state");

  const depthBits: number = context.getParameter(context.DEPTH_BITS);
  const maxRenderbuffer: number = context.getParameter(
    context.MAX_RENDERBUFFER_SIZE,
  );
  const maximum: number = Math.min(
    maxRenderbuffer,
    renderer.capabilities.maxTextureSize,
  );
  const viewport: ArrayLike<number> = context.getParameter(
    context.MAX_VIEWPORT_DIMS,
  );
  if (
    depthBits < 16 ||
    depthBits > 32 ||
    sampleWidth > (viewport[0] ?? 0) ||
    sampleHeight > (viewport[1] ?? 0)
  )
    return unsupported("unsupported delivery framebuffer");

  const binding: IAutoMovieSemanticMaskBinding | null = readSceneSemanticMask(
    scene,
  );
  if (binding === null || scene.children.length < binding.design.nodes.length)
    return unsupported("no admitted source semantic binding");
  const roots: Map<THREE.Object3D, IAutoMovieSemanticMaskEntry> = maskRoots({
    scene,
    design: binding.design,
    mask: binding.mask,
  });
  const required: IAutoMovieSemanticMaskEntry | undefined = roots.get(target);
  if (
    required === undefined ||
    required.slot !== null ||
    required.kind === "instance-set" ||
    [...roots].some(
      ([node, entry]: [THREE.Object3D, IAutoMovieSemanticMaskEntry]): boolean =>
        node !== target && entry.id === required.id,
    )
  )
    return unsupported("ambiguous required subject mask root");

  camera.updateWorldMatrix(true, false);
  scene.updateMatrixWorld();
  const projection: THREE.Matrix4 = new THREE.Matrix4().multiplyMatrices(
    camera.projectionMatrix,
    camera.matrixWorldInverse,
  );
  const subjects: ICameraOcclusionDrawRange = {
    min: new THREE.Vector3(Infinity, Infinity, Infinity),
    max: new THREE.Vector3(-Infinity, -Infinity, -Infinity),
  };
  const drawables: ICameraOcclusionDrawable[] = [];
  let reason: string | undefined;
  scene.traverseVisible((object: THREE.Object3D): void => {
    if (reason !== undefined || !object.layers.test(camera.layers)) return;
    if (!isMesh(object)) {
      if (
        isLine(object) ||
        isPoints(object) ||
        isSprite(object)
      )
        reason = "unsupported drawable in delivery scene";
      return;
    }
    const material: THREE.Material | THREE.Material[] = object.material;
    if (isMaterial(material) && !material.visible) return;
    const position: THREE.BufferAttribute | THREE.InterleavedBufferAttribute =
      object.geometry.getAttribute("position");
    if (
      object.constructor !== THREE.Mesh ||
      !nativeRenderCallbacks(object) ||
      object.geometry.morphAttributes.position?.length ||
      !isBufferAttribute(position) ||
      !isMaterial(material) ||
      !nativeOpaqueMaterial(material)
    ) {
      reason = "unsupported opaque coverage in delivery scene";
      return;
    }
    const bounds: THREE.Box3 = new THREE.Box3()
      .setFromBufferAttribute(position)
      .applyMatrix4(object.matrixWorld);
    const range: ICameraOcclusionDrawRange | undefined = projectRange(
      bounds,
      projection,
    );
    if (range === undefined) {
      reason = "unsupported clip-space bounds";
      return;
    }
    const onTarget: boolean = nearestSemanticMaskRoot(object, roots)?.id === required.id;
    if (onTarget) {
      subjects.min.min(range.min);
      subjects.max.max(range.max);
    }
    drawables.push({
      mesh: object,
      material,
      layers: object.layers.mask,
      required: onTarget,
      range,
    });
  });
  if (reason !== undefined) return unsupported(reason);
  if (subjects.min.x === Infinity)
    return unsupported("no admitted required drawable");

  const region: ICameraOcclusionRegion | undefined = subjectRegion(
    subjects,
    sampleWidth,
    sampleHeight,
    factor,
  );
  if (region === undefined)
    return {
      success: true,
      value: { passes: 0, pixels: { isolated: 0, visible: 0 } },
    };
  if (region.width > maximum || region.height > maximum)
    return unsupported("unsupported delivery framebuffer");

  // A second, composite pass is needed only when a blocker may cover the subject.
  const depthMargin: number = 16 / (2 ** depthBits - 1);
  let passes: 1 | 2 = 1;
  for (const drawable of drawables) {
    if (drawable.required) continue;
    const { min, max } = drawable.range;
    if (
      max.x + 2 / sampleWidth < subjects.min.x ||
      min.x - 2 / sampleWidth > subjects.max.x ||
      max.y + 2 / sampleHeight < subjects.min.y ||
      min.y - 2 / sampleHeight > subjects.max.y ||
      min.z - depthMargin > subjects.max.z
    )
      continue;
    if (max.z + depthMargin >= subjects.min.z)
      return unsupported("ambiguous target and blocker depth order");
    passes = 2;
  }
  return renderCameraOcclusionMasks(
    {
      renderer,
      scene,
      camera,
      sampleWidth,
      sampleHeight,
      region,
      factor,
      depthBits,
      drawables,
      passes,
    },
    lease,
  );
}
