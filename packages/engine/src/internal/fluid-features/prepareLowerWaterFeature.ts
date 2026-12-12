import type {
  IAutoMovieFluidSpraySample,
  IAutoMovieFluidState,
  IAutoMovieFluidSurface,
  IAutoMovieLowerWaterFeature,
  IAutoMovieWaterFeatureFrame,
} from "@automovie/interface";

import { fluidDomainStep } from "../fluid-solver/fluidDomainStep";
import { prepareFluidDomainReplay } from "../fluid-solver/prepareFluidDomainReplay";
import { prepareFluidSpray } from "../fluid-spray/prepareFluidSpray";
import { prepareFluidSurfaceGeometry } from "../fluid-surface/prepareFluidSurfaceGeometry";

/**
 * Bind one water feature to its domain once for repeated reads of its state,
 * surface and spray at shot seconds. A static feature reads step zero, and
 * reads of one step share its immutable state and surface.
 */
export function prepareLowerWaterFeature(
  props: Pick<IAutoMovieLowerWaterFeature.IProps, "feature" | "domain">,
): (time: number, cameraDistance?: number) => IAutoMovieWaterFeatureFrame {
  const { feature, domain } = props;
  if (feature.domain !== domain.id)
    throw new Error(
      `water feature "${feature.id}" binds fluid domain "${feature.domain}", not "${domain.id}"`,
    );
  const replay: (step: number) => IAutoMovieFluidState =
    prepareFluidDomainReplay(domain);
  const surface: (state: IAutoMovieFluidState) => IAutoMovieFluidSurface =
    prepareFluidSurfaceGeometry(domain);
  const spray: (
    state: IAutoMovieFluidState,
    cameraDistance?: number,
  ) => IAutoMovieFluidSpraySample = prepareFluidSpray(domain);
  let held: Pick<IAutoMovieWaterFeatureFrame, "state" | "surface"> | undefined;
  return (time: number, cameraDistance?: number) => {
    const step: number =
      feature.mode === "static" ? 0 : fluidDomainStep(domain, time);
    if (held === undefined || held.state.step !== step) {
      const state: IAutoMovieFluidState = replay(step);
      const water: IAutoMovieFluidSurface = surface(state);
      Object.freeze(state.depth);
      Object.freeze(state.velocityX);
      Object.freeze(state.velocityZ);
      Object.freeze(water.flow);
      Object.freeze(water.mesh.positions);
      Object.freeze(water.mesh.normals);
      Object.freeze(water.mesh.uvs);
      Object.freeze(water.mesh.indices);
      Object.freeze(water.mesh);
      if (water.bounds !== null) {
        Object.freeze(water.bounds.min);
        Object.freeze(water.bounds.max);
        Object.freeze(water.bounds);
      }
      held = { state: Object.freeze(state), surface: Object.freeze(water) };
    }
    return {
      feature: feature.id,
      state: held.state,
      surface: held.surface,
      spray: spray(held.state, cameraDistance),
    };
  };
}
