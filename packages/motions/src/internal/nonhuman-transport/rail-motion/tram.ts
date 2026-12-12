import type {
  IAutoMovieMotionEntityPlan,
  IAutoMovieMotionPose,
} from "@automovie/interface";

import type { AutoMovieMotionRail } from "../../../entity/AutoMovieMotionRail";
import { train } from "./train";

/**
 * Run a single tram car between two positions along its track.
 *
 * @throws {Error} When the profile refuses the travel limits.
 */
export function tram<Link extends string>(
  props: AutoMovieMotionRail.ITram<Link>,
): AutoMovieMotionRail.IRailResult<IAutoMovieMotionEntityPlan<Link>> {
  const { car, path, run } = props;
  const result = train({ path, run, cars: [car] });
  if (!result.success) return result;
  const { start, end, at, instants } = result.value;
  return {
    success: true,
    value: {
      entity: car.entity,
      start,
      end,
      instants,
      cycles: [],
      rate: (): null => null,
      pose: (t: number): IAutoMovieMotionPose<Link> => at(t)[0]!,
    },
  };
}
