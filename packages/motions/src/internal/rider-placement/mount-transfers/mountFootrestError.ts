import type { AutoMovieHumanSide, IAutoMovieMotionError } from "@automovie/interface";

import { toHumanMotionError } from "../../human-refusal-diagnostics/toHumanMotionError";
import type { IPrepareMountMaterialSeatContext } from "./IPrepareMountMaterialSeatContext";

/** Identify the observed mounting site that failed to bear the rider. */
export function mountFootrestError(
  support: IPrepareMountMaterialSeatContext,
  reason: string,
  side?: AutoMovieHumanSide,
): IAutoMovieMotionError {
  const site: IPrepareMountMaterialSeatContext["seat"] | IPrepareMountMaterialSeatContext["treads"][AutoMovieHumanSide] = side === undefined ? support.seat : support.treads[side];
  return toHumanMotionError(
    {
      kind: "affordance",
      axis: side === undefined ? "footrests" : `footrests.${side}`,
      value: site.affordance.id,
      feasible: null,
      reason,
      fix: side === undefined
        ? "use a seat and treads whose physical bearing areas fit this rider"
        : `fit the ${side} tread's bearing area and position to this rider's foot`,
    },
    undefined,
    site.frame.position,
  );
}
