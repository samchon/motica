import type {
  AutoMovieGuidePass,
  IAutoMovieSceneEnvironment,
} from "@automovie/interface";
import * as THREE from "three";

import type { IAutoMovieRendererEnvironmentHandle } from "../../scene/IAutoMovieRendererEnvironmentHandle";
import type { IRendererEnvironmentPrior } from "./IRendererEnvironmentPrior";
import { rendererShadowType } from "./rendererShadowType";
import { rendererToneMapping } from "./rendererToneMapping";

/**
 * Configure exposure, tone mapping and shadow policy for one pass. Structural
 * passes bypass all three so their values remain geometric facts.
 *
 * Precedence, settled once here so no caller has to decide it: a scene that
 * declares an `environment` owns the renderer's curve, exposure and shadow
 * policy for its own beauty pass. A beauty pass of a scene that declares none
 * draws with `delivery`, the render spec's `toneMapping` that a whole sequence
 * carries, or with no curve when the caller states none, at exposure one and
 * with no shadow map: the settings its render budget projection prices. No
 * pass inherits the host renderer's own curve, exposure or shadow policy.
 *
 * This precedence governs the compiled-scene pass (`AutoMovieRenderScenePass.render`)
 * and its budget projection, which draw straight to their target. On the draw
 * path a draw scene's `optics` owns exposure and curve instead:
 * `AutoMovieRenderFilmResponseStage` holds the renderer's own curve at none and its
 * exposure at one while the beauty pass draws into its linear target.
 */
export function applyRendererEnvironment(
  renderer: Pick<
    THREE.WebGLRenderer,
    "shadowMap" | "toneMapping" | "toneMappingExposure"
  >,
  environment: IAutoMovieSceneEnvironment | null | undefined,
  pass: AutoMovieGuidePass,
  delivery?: IAutoMovieSceneEnvironment["toneMapping"],
): IAutoMovieRendererEnvironmentHandle {
  const prior: IRendererEnvironmentPrior = {
    toneMapping: renderer.toneMapping,
    exposure: renderer.toneMappingExposure,
    shadows: renderer.shadowMap.enabled,
    shadowType: renderer.shadowMap.type,
  };
  // The environment that owns this pass: a beauty pass's own, never a
  // structural pass's.
  const lit: IAutoMovieSceneEnvironment | null =
    pass === "beauty" ? (environment ?? null) : null;
  // Resolve every potentially refusing policy before mutating renderer state.
  const curve: THREE.ToneMapping =
    pass === "beauty"
      ? rendererToneMapping(lit?.toneMapping ?? delivery ?? "none")
      : THREE.NoToneMapping;
  const filter: THREE.ShadowMapType | null =
    lit === null ? null : rendererShadowType(lit.shadows.type);
  let restored: boolean = false;
  function restore(): void {
    if (restored) return;
    const failures: unknown[] = [];
    for (const operation of [
      (): void => {
        renderer.toneMapping = prior.toneMapping;
      },
      (): void => {
        renderer.toneMappingExposure = prior.exposure;
      },
      (): void => {
        renderer.shadowMap.enabled = prior.shadows;
      },
      (): void => {
        renderer.shadowMap.type = prior.shadowType;
      },
    ]) {
      try {
        operation();
      } catch (error) {
        failures.push(error);
      }
    }
    if (failures.length === 1) throw failures[0];
    if (failures.length > 1)
      throw new AggregateError(
        failures,
        "Renderer environment restoration failed.",
      );
    restored = true;
  }
  try {
    renderer.toneMapping = curve;
    renderer.toneMappingExposure = lit?.exposure ?? 1;
    renderer.shadowMap.enabled = lit?.shadows.enabled ?? false;
    if (filter !== null) renderer.shadowMap.type = filter;
  } catch (error) {
    try {
      restore();
    } catch (restorationError) {
      throw new AggregateError(
        [
          error,
          ...(restorationError instanceof AggregateError &&
          restorationError.errors.length !== 0
            ? restorationError.errors
            : [restorationError]),
        ],
        "Renderer environment configuration and restoration failed.",
      );
    }
    throw error;
  }
  return { restore };
}
