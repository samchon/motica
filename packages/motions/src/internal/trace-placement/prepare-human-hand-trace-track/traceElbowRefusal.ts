import type { AutoMovieHumanLimb, IAutoMovieMotionHumanActionContext, IAutoMovieMotionError, IAutoMovieResult, IAutoMovieVector3 } from "@automovie/interface";
import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";


/** Report the displayed pose that prevented an explicit elbow admission. */
export function traceElbowRefusal(
  context: IAutoMovieMotionHumanActionContext,
  limb: AutoMovieHumanLimb,
  time: number,
  problem: string | readonly IAutoMovieMotionError[],
  point: IAutoMovieVector3,
): IAutoMovieResult.IFailure<null, IAutoMovieMotionError> {
  if (typeof problem !== "string") return { success: false, value: null, errors: problem };
  return refuseHumanMotion({
    performer: context.subject,
    kind: "reach",
    axis: "elbow",
    value: time,
    reason: `the ${limb} cannot hold its trace at ${time.toFixed(4)} s: ${problem}`,
    fix: "move the course or choose an elbow rule the hand can keep along it",
  }, context.offset + time, point);
}
