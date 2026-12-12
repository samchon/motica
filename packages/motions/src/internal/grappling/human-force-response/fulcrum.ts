import type {
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanForce,
  IAutoMovieMotionHumanForceResponse,
} from "@automovie/interface";
import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";


/**
 * The thrower and its fulcrum a throw names; refused when either is absent.
 */
export function fulcrum(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanForceResponse.IParams>,
): IAutoMovieResult<IAutoMovieMotionHumanForce.IFulcrum, IAutoMovieMotionError, null> {
  const by: string | undefined = context.params.partner;
  const region: IAutoMovieMotionHumanForceResponse.IParams["fulcrum"] = context.params.fulcrum;
  if (by === undefined || region === undefined)
    return refuseHumanMotion({
      kind: "participant",
      axis: "fulcrum",
      value: region ?? null,
      reason:
        "a throw turns the body over the thrower's fulcrum, and no thrower and fulcrum region are named",
      fix: "name the thrower (partner) and the region of theirs the body turns over (fulcrum)",
    }, context.offset);
  const value: IAutoMovieMotionHumanForce.IFulcrum = {
    by,
    fulcrum: region,
    ...(context.params.on === undefined ? {} : { on: context.params.on }),
  };
  return { success: true, value };
}
