import type {
  IAutoMovieMotionProfile,
  IAutoMovieMotionProfileJerkLimited,
  IAutoMovieMotionProfileTrapezoid,
} from "@automovie/interface";

import type { IMotionRestLayout } from "./IMotionRestLayout";
import { createStationaryMotionProfileState } from "./createStationaryMotionProfileState";
import { prepareMotionRestJerkLimited } from "./prepareMotionRestJerkLimited";
import { prepareMotionRestSample } from "./prepareMotionRestSample";
import { prepareMotionRestTrapezoid } from "./prepareMotionRestTrapezoid";

/** Prepare a rest-to-rest profile in film seconds. */
export function prepareRestMotionProfile(
  profile:
    | IAutoMovieMotionProfileTrapezoid
    | IAutoMovieMotionProfileJerkLimited,
): IAutoMovieMotionProfile.IPlan {
  const from: number = profile.from;
  const to: number = profile.to;
  const start: number = profile.start;
  const distance: number = Math.abs(to - from);
  const { rate, acceleration }: typeof profile = profile;
  const layout: IMotionRestLayout =
    profile.type === "trapezoid"
      ? prepareMotionRestTrapezoid(distance, rate, acceleration)
      : prepareMotionRestJerkLimited(
          distance,
          rate,
          acceleration,
          profile.jerk,
        );
  const end: number =
    distance === 0 ? start : start + 2 * layout.accelerating + layout.cruising;
  if (distance === 0)
    return {
      profile,
      start,
      end,
      at: (): IAutoMovieMotionProfile.IState => createStationaryMotionProfileState(from),
    };
  const sampled: (t: number) => IAutoMovieMotionProfile.IState =
    prepareMotionRestSample(layout, from, to);
  return {
    profile,
    start,
    end,
    at: (t: number): IAutoMovieMotionProfile.IState => {
      if (t < start) return createStationaryMotionProfileState(from);
      if (t >= end) return createStationaryMotionProfileState(to);
      return sampled(t - start);
    },
  };
}
