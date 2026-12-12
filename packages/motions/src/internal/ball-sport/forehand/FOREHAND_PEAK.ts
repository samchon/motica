import type { IAutoMovieMotionHumanVariation } from "@automovie/interface";

/**
 * The racquet head's peak horizontal speed in a tennis forehand, m/s: 31.1 for
 * high-performance youth players to 33.1 for ATP professionals (Landlinger,
 * Lindinger, Stöggl, Wagner and Müller 2010, J Sports Sci Med 9:643, Table 1),
 * fed balls at 20 m/s.
 */
export const FOREHAND_PEAK: IAutoMovieMotionHumanVariation.IRange = {
  key: "forehand.racquetPeak",
  novice: 31.1,
  elite: 33.1,
  unit: "m/s",
  axis: "speed",
  source: {
    type: "cited",
    citation:
      "Landlinger et al. 2010, Table 1 (high-performance youth 31.1 m/s, ATP professionals 33.1 m/s): the forehand's peak horizontal racquet head speed",
  },
};
