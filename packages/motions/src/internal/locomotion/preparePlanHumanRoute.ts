import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBase,
  IAutoMovieResult,
} from "@automovie/interface";

import { prepareRoutedHumanTravel as prepareRouted } from "../gait-admission/prepareRoutedHumanTravel";
import { readHumanValidation } from "../human-refusal-diagnostics/readHumanValidation";
import type { IPlannedHumanRouteLeg } from "./IPlannedHumanRouteLeg";

/**
 * A route's walks as the gait law plans them: one to the target, or, for a
 * route that passes a frame, one to that frame (passing the `via` frames) and
 * one on to the target stepped from the stance the first arrived in. The first
 * reads its targets at `t`, the second at `t` plus `on` of the first's length.
 */
export function preparePlanHumanRoute(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanBase.IRouteMeasure,
): (t: number, on: (first: number) => number) => IAutoMovieResult<readonly IPlannedHumanRouteLeg[], IAutoMovieMotionError, readonly IPlannedHumanRouteLeg[] | null> {
  if (props.pass === undefined) {
    const routed: ReturnType<typeof prepareRouted> = prepareRouted(context, props);
    return (t: number): IAutoMovieResult<readonly IPlannedHumanRouteLeg[], IAutoMovieMotionError, readonly IPlannedHumanRouteLeg[] | null> => {
      const walked: ReturnType<typeof routed> = routed(t);
      if (!walked.success && walked.value === null) return { ...walked, value: null };
      return { ...walked, value: [{ plan: walked.value!, complete: walked.success }] };
    };
  }
  const toPass: ReturnType<typeof prepareRouted> = prepareRouted(context, {
    ...props,
    target: props.pass,
  });
  const { via: _via, pass: _pass, ...rest }: IAutoMovieMotionHumanBase.IRouteMeasure =
    props;
  return (t, on) => {
    const first: ReturnType<typeof toPass> = toPass(t);
    if (!first.success)
      return {
        ...first,
        value: first.value === null ? null : [{ plan: first.value, complete: false }],
      };
    const onward: IAutoMovieMotionHumanBase.IRouteMeasure = {
      ...rest,
      stance: first.value.posture(first.value.end),
    };
    const opening: number = t + on(first.value.end);
    const next: IAutoMovieResult<ReturnType<ReturnType<typeof prepareRouted>>, IAutoMovieMotionError, null> = readHumanValidation(context, () => prepareRouted(context, onward)(opening), opening);
    const second: ReturnType<ReturnType<typeof prepareRouted>> = next.success ? next.value : next;
    const warnings: IAutoMovieMotionError[] = [...(first.warnings ?? []), ...(second.warnings ?? [])];
    const value: IPlannedHumanRouteLeg[] = [{ plan: first.value, complete: true }];
    if (second.value !== null) value.push({ plan: second.value, complete: second.success });
    return {
      ...second,
      value,
      ...(warnings.length === 0 ? {} : { warnings }),
    };
  };
}
