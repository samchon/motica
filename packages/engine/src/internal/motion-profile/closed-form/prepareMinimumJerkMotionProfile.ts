import type {
  IAutoMovieMinimumJerk,
  IAutoMovieMotionProfile,
  IAutoMovieMotionProfileMinimumJerk,
} from "@automovie/interface";

import type { AutoMovieEngineMotionSampling } from "../../../motion/AutoMovieEngineMotionSampling";
import { prepareMinimumJerk } from "../../keyframes/motion-sampling/prepareMinimumJerk";
import { createStationaryMotionProfileState } from "./createStationaryMotionProfileState";

/** Prepare a minimum-jerk move between two rests over its window. */
export function prepareMinimumJerkMotionProfile(
  profile: IAutoMovieMotionProfileMinimumJerk,
): IAutoMovieMotionProfile.IPlan {
  const { from, to, start, end }: IAutoMovieMotionProfileMinimumJerk = profile;
  const duration: number = end - start;
  const travel: number = to - from;
  const square: number = duration * duration;
  const jerk: AutoMovieEngineMotionSampling.IMinimumJerk = prepareMinimumJerk();
  return {
    profile,
    start,
    end,
    at: (t: number): IAutoMovieMotionProfile.IState => {
      if (t < start) return createStationaryMotionProfileState(from);
      if (t >= end) return createStationaryMotionProfileState(to);
      // The quintic's derivatives are per unit of normalised time.
      const shape: IAutoMovieMinimumJerk.IProfile = jerk.profile(
        (t - start) / duration,
      );
      return {
        value: from + travel * shape.s,
        rate: (travel * shape.ds) / duration,
        acceleration: (travel * shape.dds) / square,
      };
    },
  };
}
