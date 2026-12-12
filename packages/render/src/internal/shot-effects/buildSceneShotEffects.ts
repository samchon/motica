import type { IAutoMovieWaterFeatureFrame } from "@automovie/interface";
import * as THREE from "three";

import type { IAutoMovieRenderFilmProduction } from "../../film/IAutoMovieRenderFilmProduction";
import type { IAutoMovieRenderEffectViewerObject } from "../../scene/IAutoMovieRenderEffectViewerObject";
import { bindCollisionIntangible } from "../collision-inspection/bindCollisionIntangible";
import { buildInstancedEffect } from "../formation-instancing/buildInstancedEffect";
import { restoreRenderModeState } from "../render-modes/restoreRenderModeState";
import { restoreSceneRenderModeOnce } from "../render-modes/restoreSceneRenderModeOnce";
import type { IMountedShotEffects } from "./IMountedShotEffects";
import type { IMountedWaterFeature } from "./IMountedWaterFeature";
import type { ISceneShotEffects } from "./ISceneShotEffects";
import type { IShotEffectPlacement } from "./IShotEffectPlacement";
import { mountWaterFeature } from "./mountWaterFeature";

/**
 * Build every declared shot's effects and water features once, hidden, under
 * one group of `scene` that the collision check reads as no solid. A refusal
 * releases what was already built.
 */
export function buildSceneShotEffects(
  scene: THREE.Scene,
  shots: Readonly<Record<string, IAutoMovieRenderFilmProduction.IShotEffects>>,
): ISceneShotEffects {
  const group: THREE.Group = new THREE.Group();
  group.name = "shot-effects";
  bindCollisionIntangible(group);
  const mounted: Map<string, IMountedShotEffects> = new Map();
  const retirements: (() => void)[] = [];
  try {
    for (const [shot, declared] of Object.entries(shots)) {
      const effects: IAutoMovieRenderEffectViewerObject[] = [];
      for (const effect of declared.effects ?? []) {
        const built: IAutoMovieRenderEffectViewerObject =
          buildInstancedEffect(effect);
        retirements.push(built.dispose);
        built.object.visible = false;
        group.add(built.object);
        effects.push(built);
      }
      const water: IMountedWaterFeature[] = [];
      for (const feature of declared.waterFeatures ?? [])
        water.push(
          mountWaterFeature(shot, feature, declared, group, retirements),
        );
      mounted.set(shot, { effects, water });
    }
  } catch (error) {
    restoreRenderModeState(retirements, { error });
  }
  scene.add(group);
  const eye: THREE.Vector3 = new THREE.Vector3();
  let closed: boolean = false;
  return {
    update: (
      camera: THREE.PerspectiveCamera,
      placements: readonly IShotEffectPlacement[],
    ): void => {
      if (closed) throw new Error("The scene's shot effects are closed.");
      camera.getWorldPosition(eye);
      for (const [shot, { effects, water }] of mounted) {
        const placement: IShotEffectPlacement | undefined = placements.find(
          (candidate: IShotEffectPlacement): boolean => candidate.shot === shot,
        );
        if (placement === undefined) {
          for (const effect of effects) effect.object.visible = false;
          for (const feature of water) {
            feature.surface.object.visible = false;
            feature.spray.object.visible = false;
          }
          continue;
        }
        for (const effect of effects) effect.update(camera, placement.time);
        for (const feature of water) {
          const frame: IAutoMovieWaterFeatureFrame = feature.read(
            placement.time,
            eye.distanceTo(feature.centre),
          );
          // Reads of one solver step share its surface, already uploaded.
          if (frame.surface === feature.uploaded)
            feature.surface.object.visible = frame.surface.bounds !== null;
          else {
            feature.surface.update(frame.surface);
            feature.uploaded = frame.surface;
          }
          feature.spray.update(frame.spray);
        }
      }
    },
    dispose: restoreSceneRenderModeOnce((): void => {
      closed = true;
      mounted.clear();
      restoreRenderModeState([
        (): void => void scene.remove(group),
        ...retirements,
      ]);
    }),
  };
}
