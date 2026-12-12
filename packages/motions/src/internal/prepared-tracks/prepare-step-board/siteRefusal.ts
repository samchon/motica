import type { AutoMovieHumanSide, IAutoMovieMotionError, IAutoMovieMotionHumanActionContext, IAutoMovieResult } from "@automovie/interface";

import { humanValidationFailure } from "../../human-refusal-diagnostics/humanValidationFailure";


/** Explain the material-frame requirement. */
export function siteRefusal(
  context: IAutoMovieMotionHumanActionContext,
  axis: string,
  side: AutoMovieHumanSide,
): IAutoMovieResult.IFailure<null, IAutoMovieMotionError> {
  return humanValidationFailure(context, [{
    kind: "affordance",
    axis,
    value: side,
    reason: `the ${side} foot needs a world or prop support`,
    fix: "use a world point, a prop root or a prop site, optionally with a local offset",
  }]);
}
