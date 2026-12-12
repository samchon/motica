import type {
  IAutoMovieMotionEntityPlan,
  IAutoMovieMotionProp,
} from "@automovie/interface";

import type { AutoMovieMotionMachine } from "../../../entity/AutoMovieMotionMachine";
import { articulate } from "../prop-motion/articulate";

/**
 * Step a clock's hands through their geared relation.
 *
 * @throws {Error} When a step's end does not follow its start.
 */
export function clock<Link extends string>(
  props: AutoMovieMotionMachine.IClock<Link>,
): IAutoMovieMotionProp.IArticulateResult<Link> {
  const { entity, placement, motor, ticks } = props;
  const result:
    IAutoMovieMotionProp.IArticulateResult<Link> = articulate({
      entity,
      placement,
      tracks: ticks.map(
        (tick: AutoMovieMotionMachine.ITick): IAutoMovieMotionProp.ITrack<Link> => ({
          link: motor,
          profile: { ...tick, type: "minimum-jerk" },
        }),
      ),
    });
  if (!result.success) return result;
  return {
    ...result,
    value: {
      ...result.value,
      instants: ticks.map(
        (tick: AutoMovieMotionMachine.ITick, index: number): IAutoMovieMotionEntityPlan.IInstant => ({
          name: `tick${index + 1}`,
          time: tick.end,
        }),
      ),
    },
  };
}
