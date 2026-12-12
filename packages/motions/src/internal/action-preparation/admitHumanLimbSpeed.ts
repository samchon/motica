import { AutoMovieEngineMath } from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanPreparedCurve,
  IAutoMovieMotionHumanPreparedLimb,
  IAutoMovieResult,
} from "@automovie/interface";

import { closeHumanArmPaceDuration } from "../arm-trajectory/timing/closeHumanArmPaceDuration";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/*
 * Square the speed to bracket its largest sampled value with nine reads and
 * refine that bracket (Brent 1973). Slowing the same path scales the required
 * time by the speed ratio (Hollerbach 1984, J Dyn Syst Meas Control 106:102).
 */
/**
 * Refuse a prepared limb path that exceeds the law's allowed speed.
 *
 * @param track The hand or foot path whose speed is admitted.
 * @param limit The law's pace in metres per second.
 */
export function admitHumanLimbSpeed(
  track: IAutoMovieMotionHumanPreparedLimb,
  limit: number,
): IAutoMovieResult<undefined, IAutoMovieMotionError, null> {
  const curve: IAutoMovieMotionHumanPreparedCurve = track.position;
  const total: number =
    curve.times
      .slice(1)
      .reduce(
        (most: number, _: number, segment: number): number =>
          Math.max(most, fastest(curve, segment)),
        0,
      ) / limit;
  const span: number = curve.times[curve.times.length - 1]! - curve.times[0]!;
  if (total > 1)
    return refuseHumanMotion({
      kind: "reach",
      axis: "duration",
      value: span,
      feasible: {
        kind: "range",
        minimum: closeHumanArmPaceDuration(span * total),
        maximum: null,
        unit: "s",
      },
      reason: `the path of the ${track.limb.startsWith("left") ? "left" : "right"} arm over the action moves faster than the law's own pace`,
      fix: "give the action more time",
    });
  return { success: true, value: undefined };
}

/**
 * The equal ratios a segment's squared speed is read at.
 */
const RATIOS: readonly number[] = [0, 1, 2, 3, 4, 5, 6, 7, 8].map(
  (i: number): number => i / 8,
);

/**
 * The refinement's tolerance, shares of a segment.
 */
const TOLERANCE: number = 1e-9;

/**
 * A segment's greatest speed, metres per second.
 */
function fastest(
  curve: IAutoMovieMotionHumanPreparedCurve,
  segment: number,
): number {
  const squared: (u: number) => number = prepareSquared(curve, segment);
  let greatest: number = 0;
  const read: readonly number[] = RATIOS.map(squared);
  read.forEach((value: number, i: number): void => {
    if (value > read[greatest]!) greatest = i;
  });
  return Math.sqrt(
    Math.max(
      read[greatest]!,
      -AutoMovieEngineMath.bracketedMinimum(
        (u: number): number => -squared(u),
        RATIOS[Math.max(0, greatest - 1)]!,
        RATIOS[Math.min(RATIOS.length - 1, greatest + 1)]!,
        TOLERANCE,
      ).value,
    ),
  );
}

/**
 * A segment's squared speed at a ratio of it.
 */
function prepareSquared(
  curve: IAutoMovieMotionHumanPreparedCurve,
  segment: number,
): (u: number) => number {
  const length: number = curve.times[segment + 1]! - curve.times[segment]!;
  const axes: readonly (readonly number[])[] = [0, 1, 2].map(
    (axis: number): readonly number[] => {
      const first: number = (segment * 3 + axis) * (curve.degree + 1);
      return curve.coefficients.slice(first, first + curve.degree + 1);
    },
  );
  return (u: number): number =>
    axes.reduce((sum: number, coefficients: readonly number[]): number => {
      const velocity: number = coefficients.reduceRight(
        (rate: number, coefficient: number, power: number): number =>
          power === 0 ? rate : rate * u * length + power * coefficient,
        0,
      );
      return sum + velocity * velocity;
    }, 0);
}
