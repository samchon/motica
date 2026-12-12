import type { IAutoMovieCompiledEffect } from "@automovie/interface";

import { buildInstancedEffect as buildInstancedEffectInternal } from "../internal/formation-instancing/buildInstancedEffect";
import type { IAutoMovieRenderEffectViewerObject } from "./IAutoMovieRenderEffectViewerObject";

/** Public operations for Auto Movie Render Effect. */
export namespace AutoMovieRenderEffect {
  /**
   * Build a compiled effect as fixed-capacity camera-facing billboard instances.
   * Numeric particles come from the engine's absolute fixed-step sampler.
   *
   * A film needs no call: the film host builds one for every effect its
   * `shotEffects` declares and updates it at each placement of its shot. A
   * caller outside the film host adds the mesh to its scene, calls `update`
   * after each placement, removes the mesh and then releases it with
   * `dispose`.
   */
  export function buildInstancedEffect(
    effect: IAutoMovieCompiledEffect,
  ): IAutoMovieRenderEffectViewerObject {
    return buildInstancedEffectInternal(effect);
  }
}
