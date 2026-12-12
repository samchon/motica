import type {
  IAutoMovieMotionProfile,
  IAutoMovieMotionProfileBraked,
} from "@automovie/interface";

import { createStationaryMotionProfileState } from "./createStationaryMotionProfileState";

/** Prepare a move that starts at a rate and brakes uniformly to rest at `to`. */
export function prepareBrakedMotionProfile(
  profile: IAutoMovieMotionProfileBraked,
): IAutoMovieMotionProfile.IPlan {
  const { from, to, start, rate }: IAutoMovieMotionProfileBraked = profile;
  const travel: number = to - from;
  const duration: number = (2 * Math.abs(travel)) / rate;
  const end: number = start + duration;
  if (travel === 0)
    return {
      profile,
      start,
      end,
      at: (): IAutoMovieMotionProfile.IState => createStationaryMotionProfileState(from),
    };
  const twice: number = 2 * travel;
  const acceleration: number = (-2 * travel) / (duration * duration);
  return {
    profile,
    start,
    end,
    at: (t: number): IAutoMovieMotionProfile.IState => {
      if (t < start) return createStationaryMotionProfileState(from);
      if (t >= end) return createStationaryMotionProfileState(to);
      // x = from + D u (2 - u), so x' = 2 D (1 - u) / T and x'' = -2 D / T^2.
      const u: number = (t - start) / duration;
      return {
        value: from + travel * (u * (2 - u)),
        rate: (twice * (1 - u)) / duration,
        acceleration,
      };
    },
  };
}
