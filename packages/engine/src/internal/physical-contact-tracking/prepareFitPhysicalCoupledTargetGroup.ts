import type { IAutoMoviePhysicalCoupledTargetError, IAutoMoviePhysicalCoupledTargetFit, IAutoMovieResult } from "@automovie/interface";

import { reportPhysicalCoupledTargetError } from "../physical-coupled-targets-error/reportPhysicalCoupledTargetError";
import type { IFitPhysicalCoupledTargetGroupResult } from "./IFitPhysicalCoupledTargetGroupResult";
import { preparePlanPhysicalCoupledTargets } from "./preparePlanPhysicalCoupledTargets";

/**
 * Fit the declared members against one scene snapshot. Failure carries the
 * interval's named report and publishes no motor goals.
 */
export function prepareFitPhysicalCoupledTargetGroup(
  interval: IAutoMoviePhysicalCoupledTargetFit.IInterval,
  fixed: Parameters<typeof preparePlanPhysicalCoupledTargets>[0],
  admission: Parameters<typeof preparePlanPhysicalCoupledTargets>[2],
): (
  moment: Parameters<ReturnType<typeof preparePlanPhysicalCoupledTargets>>[0],
  filmTime: number,
) => IAutoMovieResult<IFitPhysicalCoupledTargetGroupResult, IAutoMoviePhysicalCoupledTargetError, null> {
  const frame: IAutoMoviePhysicalCoupledTargetFit.IInterval = {
    step: interval.step,
    group: interval.group,
    members: interval.members,
  };
  const plan: ReturnType<typeof preparePlanPhysicalCoupledTargets> =
    preparePlanPhysicalCoupledTargets(fixed, interval.members, admission);
  return (input, filmTime) => {
    const active: string[] = input.members.map(
      (member: (typeof input.members)[number]): string => member.body,
    );
    if (
      active.length !== interval.members.length ||
      active.some((body, index) => active.indexOf(body) !== index) ||
      interval.members.some((body: string): boolean => !active.includes(body))
    )
      return { success: false, value: null, errors: [reportPhysicalCoupledTargetError({
        ...frame,
        kind: "refused",
        reason: "membership",
        detail: "The active targets differ from the admitted group.",
      }, filmTime)] };
    const result: ReturnType<typeof plan> = plan(input);
    if (result.kind !== "converged")
      return { success: false, value: null, errors: [reportPhysicalCoupledTargetError({
        ...frame,
        ...result,
      }, filmTime)] };
    const { targets, ...fit } = result;
    return { success: true, value: { targets, report: { ...frame, ...fit } } };
  };
}
