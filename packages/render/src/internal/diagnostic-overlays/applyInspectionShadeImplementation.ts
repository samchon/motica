import type {
  AutoMovieInspectionDepthPreset,
  AutoMovieInspectionPosePreset,
  AutoMovieInspectionShade,
} from "@automovie/interface";
import * as THREE from "three";

import type { IAutoMovieRenderModeHandle } from "../../scene/IAutoMovieRenderModeHandle";
import { INSPECTION_PALETTE } from "../inspection-identity/INSPECTION_PALETTE";
import { applyRenderMode } from "../render-modes/applyRenderMode";
import { overrideRenderModeMaterials } from "../render-modes/overrideRenderModeMaterials";
import { FRAGMENT } from "./FRAGMENT";
import type { IApplyInspectionShadeImplementationResult } from "./IApplyInspectionShadeImplementationResult";
import { VERTEX } from "./VERTEX";

/**
 * Colour every surface of a scene by an inspection shade, and return the call
 * that brings the shade to the scene's current pose and the call that puts the
 * scene's own materials back.
 *
 * A guide pass is applied as `applyRenderMode` applies it. `clay` gives every
 * mesh one grey, two-sided and lit by the scene's lights, so form reads without
 * the film's colours. `faces` gives every mesh one unlit colour by the side
 * seen, grey from the front and maroon from the back, so an inverted, open or
 * inside-out surface shows where it is. Both inspection shades keep each mesh's
 * skinning, morphing, instancing and formation cycle, and take section planes.
 *
 * A shade made of swapped materials follows the scene by itself, so its
 * `update` does nothing. The `outline` and `pose` passes hold shells and
 * segments of their own, and their `update` is the pass's.
 */
export function applyInspectionShadeImplementation(
  scene: THREE.Scene,
  shade: AutoMovieInspectionShade,
  depthPreset?: AutoMovieInspectionDepthPreset,
  posePreset?: AutoMovieInspectionPosePreset,
): IApplyInspectionShadeImplementationResult {
  const pass: IAutoMovieRenderModeHandle =
    shade === "clay"
      ? overrideRenderModeMaterials(
          scene,
          "beauty",
          (): THREE.Material =>
            new THREE.MeshLambertMaterial({
              color: INSPECTION_PALETTE.clay,
              side: THREE.DoubleSide,
              fog: false,
            }),
        )
      : shade === "faces"
        ? overrideRenderModeMaterials(
            scene,
            "beauty",
            (): THREE.Material =>
              new THREE.ShaderMaterial({
                uniforms: {
                  frontColor: {
                    value: new THREE.Color(
                      INSPECTION_PALETTE.front,
                    ),
                  },
                  backColor: {
                    value: new THREE.Color(
                      INSPECTION_PALETTE.back,
                    ),
                  },
                },
                vertexShader: VERTEX,
                fragmentShader: FRAGMENT,
                side: THREE.DoubleSide,
                clipping: true,
              }),
          )
        : applyRenderMode(scene, shade, {
            depthPreset,
            posePreset,
          });
  return {
    update: pass.update ?? ((): void => {}),
    restore: pass.restore,
  };
}
