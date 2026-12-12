import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanDefault,
  IAutoMovieMotionHumanIntercept,
  IAutoMovieResult,
} from "@automovie/interface";

import type { IArm } from "./IArm";
import type { ICandidate } from "./ICandidate";
import type { IFlight } from "./IFlight";
import { first } from "./first";
import { meeting } from "./meeting";
import type { prepareCandidates } from "./prepareCandidates";
import { withContactWarnings } from "../../partner-contact/withContactWarnings";
import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";

export function earliest(
  props: IAutoMovieMotionHumanIntercept.ISolve,
  flight: IFlight,
  arms: readonly IArm[],
  candidates: ReturnType<typeof prepareCandidates>,
  defaults: readonly IAutoMovieMotionHumanDefault.IUse[],
): IAutoMovieResult<IAutoMovieMotionHumanIntercept.IIntercept, IAutoMovieMotionError, null> {
  // The unpinned flight was already clipped to this window. No hit on
  // its complete grid also means that the feasible grid span is empty.
  const result: ReturnType<typeof first> = first(candidates, flight.start, flight.end);
  if (!result.success) return result;
  const chosen: ICandidate | undefined = result.value;
  if (chosen === undefined) {
    const declined: ReturnType<typeof refuseHumanMotion> = refuseHumanMotion({
      kind: "reach",
      axis: "from",
      value: props.start,
      feasible: null,
      reason: `${props.prop}'s path never comes within reach of ${arms.map((hand: IArm): string => `the ${hand.side} hand`).join(" or ")} in time between ${props.start.toFixed(3)} and ${props.end.toFixed(3)} s`,
      fix: "widen the window to the seconds a reach could meet it, or stand on the prop's path",
    });
    return withContactWarnings(declined, result);
  }
  return { ...result, value: meeting(flight, chosen, defaults) };
}
