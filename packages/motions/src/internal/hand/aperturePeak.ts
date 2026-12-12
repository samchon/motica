import { AutoMovieEngineMotionSampling } from "@automovie/engine";
import type {
  AutoMovieHumanoidBone,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanHand,
  IAutoMovieMotionHumanPosture,
  IAutoMovieResult,
} from "@automovie/interface";

import type { DigitAngles } from "./DigitAngles";
import { digitTravel } from "./digitTravel";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/**
 * The instant an aperture peaks: the digits open from their entry angles to
 * the aperture's from its start, then close on the held angles by `closed`.
 * A clinical angle moves by its displacement times the minimum-jerk share, so
 * its peak speed is that displacement times the profile's midpoint rate over
 * the segment's duration; the registered performance gate caps it at 900°/s,
 * which bounds the peak between the earliest the widest opening allows and
 * the latest the widest closing allows. Within those, the peak is the
 * aperture's share of the way to the closure, and no later than the closure's
 * own lead before `closed`.
 */
export function aperturePeak(
  approach: IAutoMovieMotionHumanHand.IAperture,
  initial: IAutoMovieMotionHumanPosture["joints"],
  target: IAutoMovieMotionHumanPosture["joints"],
  closed: number,
  closure: number,
  filmTime: number,
): IAutoMovieResult<number, IAutoMovieMotionError, null> {
  let openingTravel: number = 0;
  let closingTravel: number = 0;
  for (const bone of Object.keys(target) as AutoMovieHumanoidBone[]) {
    const held: DigitAngles = target[bone]!;
    const entry: DigitAngles = initial[bone] ?? [0, 0, 0];
    const open: DigitAngles = approach.joints[bone] ?? entry;
    openingTravel = Math.max(openingTravel, digitTravel(entry, open));
    closingTravel = Math.max(closingTravel, digitTravel(open, held));
  }
  const { rate: jerk } = AutoMovieEngineMotionSampling.prepareMinimumJerk();
  const rate: number = jerk(0.5) / 900;
  const earliest: number = approach.start + openingTravel * rate;
  const latest: number = closed - closingTravel * rate;
  if (earliest > latest)
    return refuseHumanMotion({
      kind: "parameter",
      axis: "at",
      value: closed,
      feasible: {
        kind: "range",
        minimum: earliest + closingTravel * rate,
        maximum: null,
        unit: "s",
      },
      reason: "the fingers cannot open and close by the grip instant within 900°/s",
      fix: "allow more time before closing the grip",
    }, filmTime);
  const value: number = Math.max(
    earliest,
    Math.min(
      latest,
      closed - closure,
      approach.start + approach.peakRatio * (closed - approach.start),
    ),
  );
  return { success: true, value };
}
