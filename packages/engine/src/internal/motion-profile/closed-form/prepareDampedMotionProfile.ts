import type {
  IAutoMovieMotionProfile,
  IAutoMovieMotionProfileDamped,
} from "@automovie/interface";

import { createStationaryMotionProfileState } from "./createStationaryMotionProfileState";

/** Prepare a critically damped approach from `from` toward `to`. */
export function prepareDampedMotionProfile(
  profile: IAutoMovieMotionProfileDamped,
): IAutoMovieMotionProfile.IPlan {
  const { from, to, start }: IAutoMovieMotionProfileDamped = profile;
  const omega: number = 2 * Math.PI * profile.frequency;
  const gap: number = from - to;
  const stiffness: number = gap * omega * omega;
  return {
    profile,
    start,
    end: Infinity,
    at: (t: number): IAutoMovieMotionProfile.IState => {
      if (t < start) return createStationaryMotionProfileState(from);
      // x = to + gap (1 + w t) e^(-w t), so x' = -gap w^2 t e^(-w t) and x'' = gap w^2 (w t - 1) e^(-w t).
      const tau: number = t - start;
      const decay: number = Math.exp(-omega * tau);
      return {
        value: to + gap * (1 + omega * tau) * decay,
        rate: -stiffness * tau * decay,
        acceleration: stiffness * (omega * tau - 1) * decay,
      };
    },
  };
}
