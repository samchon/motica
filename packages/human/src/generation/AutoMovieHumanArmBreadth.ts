import type {
  IAutoMovieHumanArmBreadth,
  IAutoMovieHumanSectionSource,
  IAutoMovieGeometryError,
  IAutoMovieResult,
} from "@automovie/interface";

import { humanArmBreadthFit } from "../internal/arm/arm-breadth/humanArmBreadthFit";
import { humanArmBreadthMaximum } from "../internal/arm/arm-breadth/humanArmBreadthMaximum";

/**
 * The bideltoid owner in an explicitly straight, arms-down measuring frame.
 * Only the retained deltoid/biceps across family changes; GH, AP, stations,
 * poles, forearm and hand remain fixed. The proximal cap through the authored
 * humeral midpoint is the selected deltoid domain, not a measured maximum
 * station. Source critical roots are binary64 candidates, not interval proof.
 */
export namespace AutoMovieHumanArmBreadth {
  /** Read the selected source's outward support using the common scalar owner. */
  export function maximum(
    input: IAutoMovieHumanSectionSource,
    side: "left" | "right",
    domain: IAutoMovieHumanArmBreadth.Domain,
  ): IAutoMovieHumanArmBreadth.IMaximumResult {
    return humanArmBreadthMaximum(input, side, domain);
  }

  /** Solve the fixed source family's public width, then verify the actual residual. */
  export function fit(
    input: IAutoMovieHumanSectionSource,
    side: "left" | "right",
    domain: IAutoMovieHumanArmBreadth.Domain,
    breadth: number,
    lateral: number,
  ): IAutoMovieResult<IAutoMovieHumanArmBreadth.IResult, IAutoMovieGeometryError, null> {
    return humanArmBreadthFit(input, side, domain, breadth, lateral);
  }
}
