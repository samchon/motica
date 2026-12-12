import type {
  IAutoMovieMotionError,
  IAutoMovieVector3,
} from "@automovie/interface";

import { describeHumanRefusalFeasible } from "./describeHumanRefusalFeasible";
import type { IHumanMotionFinding } from "./IHumanMotionFinding";

/** Convert a refusal into an actionable finding for callers and visual review. */
export function toHumanMotionError(
  refusal: IHumanMotionFinding,
  filmTime?: number,
  point?: IAutoMovieVector3,
  severity: IAutoMovieMotionError["severity"] = "error",
): IAutoMovieMotionError {
  const {
    axis, act = "", feasible = null, fix, group, instance = 0,
    kind, performer = "", quadratic, reason, source, value,
  }: IHumanMotionFinding = refusal;
  return {
    domain: "motion",
    kind,
    severity,
    path: axis,
    value,
    expected: feasible === null ? fix : describeHumanRefusalFeasible(feasible),
    reason,
    fix,
    performer,
    act,
    instance,
    axis,
    feasible,
    ...(group === undefined ? {} : { group }),
    ...(source === undefined ? {} : { source }),
    ...(quadratic === undefined ? {} : { quadratic }),
    location: {
      ...(performer === "" ? {} : { subject: performer }),
      ...(act === "" ? {} : { act }),
      ...(instance === 0 ? {} : { instance }),
      ...(filmTime === undefined ? {} : { filmTime }),
      ...(point === undefined ? {} : { point }),
    },
  };
}
