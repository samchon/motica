import type {
  IAutoMovieAffordance,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionFrameTarget,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanTurnOver,
} from "@automovie/interface";

import { humanValidationFailure } from "../../human-refusal-diagnostics/humanValidationFailure";
import { readHumanFrameProp } from "../../reference-frames/readHumanFrameProp";

/**
 * The surface the body lies on: the named prop's lying surface, or the floor
 * under the body.
 */
export function support(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanTurnOver>,
  on: IAutoMovieMotionHumanTurnOver.IOn | undefined,
): IAutoMovieResult<IAutoMovieMotionFrameTarget, IAutoMovieMotionError, null> {
  if (on === undefined)
    return { success: true, value: { type: "surface", under: context.entry.posture.root } };
  const id: string = on.surface ?? "surface";
  if (
    readHumanFrameProp(context, on.prop)?.prop.affordances?.some(
      (a: IAutoMovieAffordance): boolean => a.id === id && a.kind === "surface",
    ) !== true
  )
    return humanValidationFailure(context, [{
      kind: "affordance",
      axis: "on",
      value: id,
      reason: `the prop declares no lying surface named ${id}`,
      fix: "name the bed's lying surface",
    }]);
  return { success: true, value: { type: "site", entity: on.prop, site: id } };
}
