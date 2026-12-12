import type {
  AutoMovieGuidePass,
  IAutoMovieSceneEnvironment,
} from "@automovie/interface";
import type * as THREE from "three";

import type { IAutoMovieRenderScenePassRenderer } from "../../scene/IAutoMovieRenderScenePassRenderer";
import { applyRendererEnvironment } from "../environment-lighting/applyRendererEnvironment";
import { assertSceneShadowProfile } from "../environment-lighting/assertSceneShadowProfile";
import { guardShadowRetirement } from "../environment-lighting/guardShadowRetirement";
import { invalidateShadowPrograms } from "../environment-lighting/invalidateShadowPrograms";
import { resetSceneShadowTargets } from "../environment-lighting/resetSceneShadowTargets";
import { applyRenderMode } from "../render-modes/applyRenderMode";
import { guardRenderModeRetirement } from "../render-modes/guardRenderModeRetirement";
import { restoreRenderModeState } from "../render-modes/restoreRenderModeState";
import { readSceneMedium } from "../volumetric-lighting/readSceneMedium";
import type { IRenderScenePassImplementationPriorShadows } from "./IRenderScenePassImplementationPriorShadows";

/**
 * Draw a scene sample under reversible environment and material-pass owners. A
 * beauty pass of a scene carrying a medium is refused before anything changes,
 * because the medium is drawn only in a film's linear target. Both owners are
 * restored independently, even after drawing or one restore fails. The primary
 * failure remains first rather than being replaced by a secondary restoration
 * error. Caller-owned scene and renderer are retained.
 */
export function renderScenePass(
  renderer: IAutoMovieRenderScenePassRenderer,
  scene: THREE.Scene,
  camera: THREE.Camera,
  environment: IAutoMovieSceneEnvironment | null | undefined,
  pass: AutoMovieGuidePass,
  delivery?: IAutoMovieSceneEnvironment["toneMapping"],
): void {
  // A medium is marched only in a film's linear target, which this pass lacks;
  // structural passes ignore it, as they ignore fog.
  if (pass === "beauty" && readSceneMedium(scene) !== null)
    throw new Error(
      "renderAutoMovieScenePass draws no participating medium; draw a scene with a medium through the film response stage with optics",
    );
  guardShadowRetirement(scene, renderer);
  guardRenderModeRetirement(scene);
  const priorShadows: IRenderScenePassImplementationPriorShadows = {
    enabled: renderer.shadowMap.enabled,
    type: renderer.shadowMap.type,
  };
  // Only a beauty pass's own environment draws shadow maps.
  assertSceneShadowProfile(
    scene,
    pass === "beauty" ? (environment?.shadows ?? null) : null,
  );
  const handle: ReturnType<typeof applyRendererEnvironment> =
    applyRendererEnvironment(renderer, environment, pass, delivery);
  const shadowProgramsChanged: boolean =
    priorShadows.enabled !== renderer.shadowMap.enabled ||
    priorShadows.type !== renderer.shadowMap.type;
  const shadowTargetsChanged: boolean =
    priorShadows.type !== renderer.shadowMap.type;
  let targetRetirementFailed: boolean = false;
  function retireShadowTargets(): void {
    try {
      restoreRenderModeState([
        (): void => {
          renderer.shadowMap.needsUpdate = true;
        },
        (): void => {
          resetSceneShadowTargets(scene, renderer);
        },
      ]);
    } catch (error) {
      targetRetirementFailed = true;
      throw error;
    }
  }
  let mode: ReturnType<typeof applyRenderMode> | undefined;
  const failures: unknown[] = [];
  try {
    if (shadowProgramsChanged) invalidateShadowPrograms(scene);
    if (shadowTargetsChanged) retireShadowTargets();
    mode = applyRenderMode(scene, pass);
    renderer.render(scene, camera);
  } catch (error) {
    failures.push(error);
  }
  if (mode !== undefined)
    try {
      mode.restore();
    } catch (error) {
      failures.push(error);
    }
  try {
    handle.restore();
  } catch (error) {
    failures.push(error);
  }
  if (shadowProgramsChanged)
    try {
      invalidateShadowPrograms(scene);
    } catch (error) {
      failures.push(error);
    }
  if (shadowTargetsChanged && !targetRetirementFailed)
    try {
      retireShadowTargets();
    } catch (error) {
      failures.push(error);
    }
  if (failures.length === 1) throw failures[0];
  if (failures.length > 1)
    throw new AggregateError(
      failures,
      "Scene rendering or pass restoration failed.",
    );
}
