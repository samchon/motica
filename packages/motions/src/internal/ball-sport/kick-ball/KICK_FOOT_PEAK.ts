import type { IAutoMovieMotionHumanVariation } from "@automovie/interface";

/**
 * The kicking foot's speed at contact in an instep kick, m/s: 13.60 for youth
 * players (Kapidžić et al. 2014, J Hum Kinet 42:81) to 20.3 for skilled adults
 * (Levanon and Dapena 1998, Med Sci Sports Exerc 30:917).
 */
export const KICK_FOOT_PEAK: IAutoMovieMotionHumanVariation.IRange = {
  key: "kickBall.footPeak",
  novice: 13.6,
  elite: 20.3,
  unit: "m/s",
  axis: "speed",
  source: {
    type: "cited",
    citation:
      "Kapidžić et al. 2014 (youth, 13.60 m/s) and Levanon and Dapena 1998 (skilled, 20.3 m/s): the instep kick's foot speed at contact",
  },
};
