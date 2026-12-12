import type { IAutoMovieJointCoupling } from "@automovie/interface";

import type { ITravelCoupling } from "./ITravelCoupling";
import { DEG2RAD } from "../rotation/quaternion";
import { prepareCrankSliderTurn } from "./prepareCrankSliderTurn";
import { prepareInterpolateCoupling } from "./prepareInterpolateCoupling";

/**
 * Prepare the leader's value from a reversible follower's: the inverse ratio, or
 * the table read backward along its strictly monotone outputs.
 */
export function prepareInvertCoupling(
  coupling: IAutoMovieJointCoupling,
  path: string = "$input.follower",
): NonNullable<ITravelCoupling["invert"]> {
  if (coupling.type === "ratio") {
    const offset: number = coupling.offset ?? 0;
    return (follower: number): ReturnType<NonNullable<ITravelCoupling["invert"]>> => ({
      success: true, value: (follower - offset) / coupling.ratio,
    });
  }
  if (coupling.type === "crankSlider") {
    const turn: ReturnType<typeof prepareCrankSliderTurn> = prepareCrankSliderTurn(
      coupling.crank,
      coupling.rod,
      coupling.offset ?? 0,
      path,
    );
    const dead: number = coupling.dead ?? 0;
    return (follower: number): ReturnType<typeof turn> => {
      const angle: ReturnType<typeof turn> = turn(follower);
      return angle.success ? { ...angle, value: angle.value / DEG2RAD + dead } : angle;
    };
  }
  const leaders: number[] = coupling.points.map(
    (p: IAutoMovieJointCoupling.IPoint): number => p.leader,
  );
  const followers: number[] = coupling.points.map(
    (p: IAutoMovieJointCoupling.IPoint): number => p.follower,
  );
  // A decreasing table reads as an increasing one with both columns reversed.
  const interpolate: (follower: number) => number = followers[0]! < followers[followers.length - 1]!
    ? prepareInterpolateCoupling(followers, leaders)
    : prepareInterpolateCoupling(
        [...followers].reverse(),
        [...leaders].reverse(),
      );
  return (follower: number): ReturnType<NonNullable<ITravelCoupling["invert"]>> => ({
    success: true, value: interpolate(follower),
  });
}
