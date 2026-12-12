import type { IAutoMovieMotionHumanVariation } from "@automovie/interface";

import type { IStyledSportBallThrow } from "../IStyledSportBallThrow";
import type { IDelivery } from "./IDelivery";

// Provisional screen blocking for planted deliveries. The high and low
// landmarks and the elevation choices follow the existing sports-ball rows.
// Every style recovers 0.55 s after the release with the hand following
// through 0.12 arm lengths (provisional: no study of a planted throw's
// recovery was read).
// https://github.com/samchon/automovie/issues/3232
export const DELIVERY: Readonly<Record<IStyledSportBallThrow["style"], IDelivery>> = {
  overarm: {
    wrist: { x: 0.41, y: 0.25, z: 0.44 },
    elevation: 20,
    spread: spread("overarm"),
    bound: 10,
    deliver: clock("overarm", 0.65),
    recover: 0.55,
    follow: 0.12,
  },
  underarm: {
    wrist: { x: 0.27, y: -0.68, z: 0.36 },
    elevation: 40,
    spread: spread("underarm"),
    bound: 12,
    deliver: clock("underarm", 0.6),
    recover: 0.55,
    follow: 0.12,
  },
  toss: {
    wrist: { x: 0.23, y: -0.39, z: 0.42 },
    elevation: 50,
    spread: spread("toss"),
    bound: 12,
    deliver: clock("toss", 0.5),
    recover: 0.55,
    follow: 0.12,
  },
};

/*
 * A style's release-angle spread: a trial standard deviation of 6 degrees
 * for a novice and 2.5 for an elite (provisional), drawn within the row's
 * bound.
 */
function spread(
  style: IStyledSportBallThrow["style"],
): IAutoMovieMotionHumanVariation.IRange {
  return {
    key: `throwBall.${style}.spread`,
    novice: 6,
    elite: 2.5,
    unit: "degrees",
    source: {
      type: "provisional",
      missing:
        "release-angle variability of planted one-handed throws by skill",
    },
  };
}

/*
 * A style's time from entry to release: the row's time for an elite and a
 * fifth longer for a novice, scattered 8 % for a novice and 3 % for an elite
 * (provisional).
 */
function clock(
  style: IStyledSportBallThrow["style"],
  seconds: number,
): IAutoMovieMotionHumanVariation.IRange {
  return {
    key: `throwBall.${style}.deliver`,
    novice: 1.2 * seconds,
    elite: seconds,
    unit: "s",
    axis: "timing",
    scatter: [0.08, 0.03],
    source: {
      type: "provisional",
      missing: "wind-up to release times of planted one-handed throws by skill",
    },
  };
}
