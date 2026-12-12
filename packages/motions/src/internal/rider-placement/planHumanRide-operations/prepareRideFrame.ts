import type {
  IAutoMovieMotionCycle,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBase,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import { mean } from "./mean";
import { prepareRideSite } from "./prepareRideSite";
import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";

/**
 * Prepare the world frame a carried base rides at an action second: the site, the
 * midpoint frame of two foot sites, or either averaged over one period of the
 * carrier's cycle centred on the second. The average is a fixed eight-point
 * midpoint rule over the period, positions arithmetically and rotations by
 * the normalised sum on one hemisphere, so it is a pure function of the
 * second.
 */
export function prepareRideFrame(
  context: IAutoMovieMotionHumanActionContext,
  props: IAutoMovieMotionHumanBase.IRide<string>,
): IAutoMovieResult<ReturnType<typeof prepareRideSite>, IAutoMovieMotionError, null> {
  if (props.average !== true)
    return { success: true, value: prepareRideSite(context, props) };
  const entity: string = props.site.entity ?? context.subject;
  const cycle: IAutoMovieMotionCycle | undefined = context
    .entity?.(entity)
    ?.cycle("stride");
  if (cycle === undefined)
    return refuseHumanMotion({
      kind: "participant",
      axis: "average",
      value: "stride",
      reason: `${entity} publishes no stride cycle to average over`,
      fix: "name a cycle the carrier's plan publishes, or ride the site as it moves",
    }, context.offset);
  const stride: IAutoMovieMotionCycle = cycle;
  const site: ReturnType<typeof prepareRideSite> = prepareRideSite(context, props);
  const SAMPLES: number = 8;
  const ratios: readonly number[] = Array.from(
    { length: SAMPLES },
    (_: unknown, i: number): number => (i + 0.5) / SAMPLES - 0.5,
  );
  function sample(t: number): ReturnType<typeof site> {
    const period: number = stride.period(context.offset + t);
    if (period === Infinity) return site(t);
    const frames: IAutoMovieRigidTransform[] = [];
    const warnings: IAutoMovieMotionError[] = [];
    const errors: IAutoMovieMotionError[] = [];
    for (const ratio of ratios) {
      const part: ReturnType<typeof site> = site(t + period * ratio);
      warnings.push(...(part.warnings ?? []));
      if (part.value !== null) frames.push(part.value);
      if (!part.success) errors.push(...part.errors);
    }
    return errors.length === 0
      ? { success: true, value: mean(frames), warnings }
      : { success: false, value: frames.length === SAMPLES ? mean(frames) : null, errors, warnings };
  }
  return { success: true, value: sample };
}
