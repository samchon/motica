import { AutoMovieEngineMath } from "@automovie/engine";

import { humanQuinticSegmentPrepare } from "../../posture-curves/quintic/humanQuinticSegmentPrepare";
import { HUMAN_ARM_COORDINATE_ACCELERATIONS } from "./HUMAN_ARM_COORDINATE_ACCELERATIONS";
import { HUMAN_ARM_COORDINATE_RATES } from "./HUMAN_ARM_COORDINATE_RATES";
import { prepareBoundedHumanArmKnotRates } from "./prepareBoundedHumanArmKnotRates";

/** The least uniform dilation of the displayed quintics under joint rates. */
export function prepareHumanArmContinuousDuration(
  path: Parameters<typeof prepareBoundedHumanArmKnotRates>[0],
): (coordinates: readonly (readonly (readonly number[])[])[]) => number {
  const { times } = path;
  const span = times.at(-1)! - times[0]!;
  const bounded = prepareBoundedHumanArmKnotRates(path);
  return (coordinates): number => {
    const rates = bounded(coordinates);
    let stretch = 0;
    for (const [arm, knots] of coordinates.entries()) {
      const boundary = (index: number) => ({
        position: knots[index]!,
        velocity: rates.velocities[arm]![index]!,
        acceleration: rates.accelerations[arm]![index]!,
      });
      for (let index = 1; index < knots.length; ++index) {
        const duration = times[index]! - times[index - 1]!;
        const { coefficients } = humanQuinticSegmentPrepare(
          boundary(index - 1), boundary(index), duration,
        );
        for (const [axis, values] of coefficients.entries()) {
          const rate = HUMAN_ARM_COORDINATE_RATES[axis]!;
          const acceleration = HUMAN_ARM_COORDINATE_ACCELERATIONS[axis]!;
          if (rate === Infinity && acceleration === Infinity) continue;
          const velocity = derivative(values);
          const change = derivative(velocity);
          stretch = Math.max(
            stretch,
            peak(velocity, change) / (duration * rate),
            Math.sqrt(peak(change, derivative(change)) / (duration * duration * acceleration)),
          );
        }
      }
    }
    return span * stretch;
  };
}

function derivative(coefficients: readonly number[]): number[] {
  return coefficients.slice(1).map((value, index) => (index + 1) * value);
}

/** A polynomial's absolute peak lies at an endpoint or a stationary point. */
function peak(values: readonly number[], slope: readonly number[]): number {
  if (values.every((value) => value === 0)) return 0;
  return Math.max(...[0, ...AutoMovieEngineMath.polynomialUnitRoots(slope), 1].map(
    (at: number): number => Math.abs(values.reduceRight(
      (out: number, value: number): number => at * out + value, 0,
    )),
  ));
}
