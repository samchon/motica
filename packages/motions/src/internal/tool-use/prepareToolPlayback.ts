import type {
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieMotionHumanPreparedPosture,
  IAutoMovieMotionHumanSegment,
} from "@automovie/interface";

import type { IPrepareToolPlaybackProps } from "./prepare-tool-playback/IPrepareToolPlaybackProps";
import { prepareTrajectory } from "./prepare-tool-playback/prepareTrajectory";
import { prepareUnderTool } from "./prepare-tool-playback/prepareUnderTool";

/**
 * Prepare a placed stirring arm from its actual work poses and a free approach
 * and return, with one continuous trajectory through both joins. A tool outside
 * that scope keeps its authored posture phases.
 */
export function prepareToolPlayback<Plan extends IAutoMovieMotionHumanActionPlan>(
  props: IPrepareToolPlaybackProps<Plan>,
): Plan {
  if (props.work === undefined) return props.plan;
  return {
    ...props.plan,
    prepare: (): IAutoMovieMotionHumanActionPlan => {
      const prepared: IAutoMovieMotionHumanActionPlan =
        props.plan.prepare?.() ?? props.plan;
      return {
        ...prepared,
        preparePlaced: (
          person: IAutoMovieMotionHumanSegment.IPerson,
          segment: IAutoMovieMotionHumanSegment,
        ): ReturnType<NonNullable<IAutoMovieMotionHumanPreparedPosture["preparePlaced"]>> => {
          const result: ReturnType<typeof prepareTrajectory> = prepareTrajectory(
            { ...props, plan: prepared }, person, segment,
          );
          if (!result.success) return result;
          return {
            ...result,
            value: result.value === undefined ? undefined : {
              placed: result.value,
              read: prepareUnderTool(props.base, props.side, props.fingers),
            },
          };
        },
      };
    },
  };
}
