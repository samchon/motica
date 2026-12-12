import type {
  AutoMovieGuidePass,
  IAutoMovieSemanticMaskBinding,
} from "@automovie/interface";
import * as THREE from "three";

import type { IAutoMovieRenderModeHandle } from "../../scene/IAutoMovieRenderModeHandle";
import { createAlbedoMaterial } from "../material-textures/createAlbedoMaterial";
import { readSceneSemanticMask } from "../semantic-mask/readSceneSemanticMask";
import { applyGraphicsMode } from "../surface-graphics/applyGraphicsMode";
import { hideSurfaceGraphic } from "../surface-graphics/hideSurfaceGraphic";
import { isMaterial } from "../three-kinds/isMaterial";
import { DEPTH_NORMALIZATION_RANGE } from "./DEPTH_NORMALIZATION_RANGE";
import { EDGE_WIDTH } from "./EDGE_WIDTH";
import type { IApplyRenderModeOptions } from "./IApplyRenderModeOptions";
import { applyDepthMode } from "./applyDepthMode";
import { applyInverseDepthMode } from "./applyInverseDepthMode";
import { applyEdgeMode } from "./applyEdgeMode";
import { applyMaskMode } from "./applyMaskMode";
import { applyPoseMode } from "./applyPoseMode";
import { applySemanticMaskMode } from "./applySemanticMaskMode";
import { guardRenderModeRetirement } from "./guardRenderModeRetirement";
import { hideNonMeshRenderables } from "./hideNonMeshRenderables";
import { overrideRenderModeMaterials } from "./overrideRenderModeMaterials";
import { restoreRenderModeState } from "./restoreRenderModeState";
import { restoreSceneRenderModeOnce } from "./restoreSceneRenderModeOnce";
import { suspendEnvironment } from "./suspendEnvironment";
import { suspendFog } from "./suspendFog";

/**
 * Apply one diffusion-guide render mode to a built scene, returning the restore
 * handle. A capture applies the override at snapshot time and reverses it right
 * after, so the viewer stays a thin projection of the engine result. A caller
 * that keeps an override across frames calls the handle's `update` before
 * drawing each one, which `outline` and `pose` supply because they hold copies
 * the scene's animation does not move:
 *
 * - `beauty`: no override (the ordinary shaded render).
 * - `depth`: meshes use clamp(1-viewZ/range,0,1) with camera-space depth and a
 *   shared AutoMovieRenderDepthNormalizationRange, independent of near/far
 *   normalization. Camera changes can change a world point's viewZ; black is
 *   the far-range/background convention. With the `relative` preset meshes
 *   write the reciprocal of viewZ instead, which only the inspection hosts'
 *   per-frame normalization turns into a picture.
 * - `mask`: the segmentation pass. A scene handed its palette by
 *   `AutoMovieRenderSemanticMask.attach` is painted by
 *   `AutoMovieRenderSemanticMask.apply`, so every colour is the one that entity's
 *   own semantic id earned and survives a rebuild in a different order. A scene
 *   handed none draws the index ramp, where each top-level child gets a flat
 *   unlit colour by its index: readable as coverage and silhouette, never as
 *   identity, because inserting one node repaints everything after it.
 * - `normal`: every mesh swapped to `MeshNormalMaterial`: the unlit
 *   surface-normal conditioning pass (#1166).
 * - `outline`: black fills plus inverted-hull back-face shells extruded by
 *   AutoMovieRenderEdgeWidth in model space, leaving white contours on black.
 *   Object/instance scaling and camera projection affect world thickness and
 *   screen line weight.
 * - `pose`: meshes hidden over a black background. With the `bone-segments`
 *   preset a line-segment overlay of every bone→child bone connection draws
 *   the skeleton. With the `coco18` preset no overlay joins the scene: the
 *   inspection hosts rasterize the keypoints where they draw.
 * - `albedo`: every mesh drawn unlit in its material's base colour on black, one
 *   `createAlbedoMaterial` per original material: the material channel
 *   for a neural renderer that is given lighting separately.
 *
 * Surface graphics from `prepareSurfaceGraphics` draw in `beauty`,
 * `mask` and `graphics` only; every other pass hides them for its duration.
 *
 * - `graphics`: applyGraphicsMode: the surface graphics as beauty
 *   draws them, every other mesh writing depth only, no backdrop, with the
 *   scene's fog and image lighting kept.
 *
 * Every pass that swaps a material carries a formation's baked cycle onto the
 * replacement, so a marching crowd marches in `depth`, `normal`, `mask`,
 * `outline` and `albedo` exactly as it does in `beauty`. `pose` is the standing
 * exception: an anonymous member has no bones in the scene for the overlay to
 * draw, which is the same gap it had before the crowd could move at all.
 *
 * An unknown mode is a caller bug and throws. Active or failed scene retirement
 * refuses every mode before setup, including beauty. Failed restoration retains
 * its complete owner callback and cause; nested owned cleanup still runs
 * independently beneath the active boundary.
 *
 * Direct embedders can override depthRange and edgeWidth. The bundled __afPass
 * capture path uses the defaults, keeping the camera-space depth normalization
 * consistent while preserving differences caused by camera pose. Depth beyond
 * the default range clamps to black; changing that range requires a direct
 * call.
 */
export function applyRenderMode(
  scene: THREE.Scene,
  mode: AutoMovieGuidePass,
  options?: IApplyRenderModeOptions,
): IAutoMovieRenderModeHandle {
  guardRenderModeRetirement(scene);
  if (mode === "beauty")
    return { mode, semantic: null, restore: (): void => {} };
  if (mode === "mask") {
    const semantic: IAutoMovieSemanticMaskBinding | null =
      readSceneSemanticMask(scene);
    // The semantic installer already owns the scene state it suspends.
    if (semantic !== null) return applySemanticMaskMode(scene, semantic);
  }
  // Resolve (and validate) the structural pass builder BEFORE touching the
  // scene, so an unknown mode throws without leaving anything hidden.
  const build: () => IAutoMovieRenderModeHandle =
    ((): (() => IAutoMovieRenderModeHandle) => {
      switch (mode) {
        case "depth":
          return (): IAutoMovieRenderModeHandle =>
            options?.depthPreset === "relative"
              ? applyInverseDepthMode(scene)
              : applyDepthMode(
                  scene,
                  options?.depthRange ?? DEPTH_NORMALIZATION_RANGE,
                );
        case "normal":
          return (): IAutoMovieRenderModeHandle =>
            overrideRenderModeMaterials(
              scene,
              mode,
              (): THREE.MeshNormalMaterial => new THREE.MeshNormalMaterial(),
            );
        case "outline":
          return (): IAutoMovieRenderModeHandle =>
            applyEdgeMode(
              scene,
              options?.edgeWidth ?? EDGE_WIDTH,
            );
        case "mask":
          return (): IAutoMovieRenderModeHandle => applyMaskMode(scene);
        case "pose":
          return (): IAutoMovieRenderModeHandle =>
            applyPoseMode(scene, options?.posePreset ?? "bone-segments");
        case "graphics":
          return (): IAutoMovieRenderModeHandle => applyGraphicsMode(scene);
        case "albedo":
          return (): IAutoMovieRenderModeHandle =>
            overrideRenderModeMaterials(
              scene,
              mode,
              (
                original: THREE.Material | THREE.Material[],
              ): THREE.Material | THREE.Material[] =>
                isMaterial(original)
                  ? createAlbedoMaterial(original)
                  : original.map(createAlbedoMaterial),
            );
        default:
          throw new Error(`unknown render mode "${String(mode)}"`);
      }
    })();
  // A structural pass renders only the subject mesh geometry: hide every
  // non-mesh renderable first (#1226), suspend the scene's atmosphere and
  // image lighting, then build the pass (whose own overlay, if any, is added
  // afterward and stays visible). Restore reverses these three suspensions and
  // the pass builder's own resources and background transition.
  const restoreRenderables: () => void = hideNonMeshRenderables(scene);
  // The graphics plate keeps the beauty pass's fog and image lighting and
  // removes the backdrop itself, so it suspends neither.
  const restoreFog: () => void =
    mode === "graphics" ? (): void => {} : suspendFog(scene);
  const restoreEnvironment: () => void =
    mode === "graphics" ? (): void => {} : suspendEnvironment(scene);
  // Surface graphics draw only in beauty and mask: elsewhere the prop's own
  // surface beneath already draws, and a control channel carries no lettering.
  const restoreGraphics: () => void =
    mode === "mask" || mode === "graphics"
      ? (): void => {}
      : hideSurfaceGraphic(scene);
  // A builder that throws returns no handle. Restore the scene state owned by
  // this boundary before reporting the failure.
  let handle: IAutoMovieRenderModeHandle;
  try {
    handle = build();
  } catch (error) {
    restoreRenderModeState(
      [restoreGraphics, restoreEnvironment, restoreFog, restoreRenderables],
      { error },
    );
  }
  return {
    mode,
    semantic: handle.semantic,
    ...(handle.update === undefined ? {} : { update: handle.update }),
    restore: restoreSceneRenderModeOnce((): void => {
      guardRenderModeRetirement(scene, {
        run: (): void => {
          restoreRenderModeState([
            handle.restore,
            restoreGraphics,
            restoreEnvironment,
            restoreFog,
            restoreRenderables,
          ]);
        },
      });
    }),
  };
}
