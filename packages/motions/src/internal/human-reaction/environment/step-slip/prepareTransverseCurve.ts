import {
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanPreparedCurve,
  IAutoMovieMotionTrajectoryInterval,
  IAutoMovieVector3,
} from "@automovie/interface";

import { velocityRefusal } from "./velocityRefusal";

/** Transfer and certify each native cubic over its whole knot interval. */
export function prepareTransverseCurve(
  interval: (t: number) => IAutoMovieMotionTrajectoryInterval,
  root: IAutoMovieVector3,
  duration: number,
  entered: IAutoMovieVector3,
  tangent: IAutoMovieVector3,
  world: (x: number, z: number) => IAutoMovieVector3,
  offset: number,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedCurve, IAutoMovieMotionError, null> {
  const times: number[] = [0];
  const coefficients: number[] = [];
  const tolerance: number = AutoMovieEngineFilmTolerance.REFINEMENT;
  const maximumRateError: number = tolerance / duration;
  for (let time: number = 0; time < duration; ) {
    const { start, end, startState, endState, first, last }: IAutoMovieMotionTrajectoryInterval = interval(time);
    const h: number = end - start;
    const from: IAutoMovieVector3 = coordinates(startState, 0);
    const to: IAutoMovieVector3 = coordinates(endState, 0);
    const initial: IAutoMovieVector3 = coordinates(first, 0);
    const final: IAutoMovieVector3 = coordinates(last, 0);
    const secant: IAutoMovieVector3 = AutoMovieEngineVector3.scale(
      AutoMovieEngineVector3.subtract(to, from),
      1 / h,
    );

    // The displayed position drops only the native cubic's normal component.
    // Its four Bernstein controls bound the resulting position change.
    const positionError: number = Math.max(
      Math.abs(from.y),
      Math.abs(from.y + h * initial.y / 3),
      Math.abs(to.y - h * final.y / 3),
      Math.abs(to.y),
    );
    // The derivative of the position is quadratic. Elevate it to degree
    // three and subtract it from the independently interpolated velocity's
    // cubic controls. The largest control norm bounds the full rate defect.
    const middle: IAutoMovieVector3 = {
      x: 3 * secant.x - initial.x - final.x,
      y: 0,
      z: 3 * secant.z - initial.z - final.z,
    };
    const rateError: number = Math.max(
      Math.abs(initial.y),
      innerError(initial, coordinates(first, 3), h / 3),
      innerError(final, coordinates(last, 3), -h / 3),
      Math.abs(final.y),
    );
    if (positionError > tolerance || rateError > maximumRateError)
      return velocityRefusal(entered,
        `the transverse interval exceeds the film's refinement (${positionError.toExponential(2)} m position error, ${rateError.toExponential(2)} m/s rate error)`, offset + time, AutoMovieEngineVector3.add(root, world(from.x, from.z)));

    const origin: IAutoMovieVector3 = AutoMovieEngineVector3.add(
      root,
      world(from.x, from.z),
    );
    const speed: IAutoMovieVector3 = world(initial.x, initial.z);
    const exit: IAutoMovieVector3 = world(final.x, final.z);
    const mean: IAutoMovieVector3 = world(secant.x, secant.z);
    for (const axis of ["x", "y", "z"] as const)
      coefficients.push(
        origin[axis], speed[axis],
        (3 * mean[axis] - 2 * speed[axis] - exit[axis]) / h,
        ((speed[axis] + exit[axis] - 2 * mean[axis]) / h) / h,
      );
    times.push(end);
    time = end;

    function innerError(rate: IAutoMovieVector3, acceleration: IAutoMovieVector3, step: number): number {
      return AutoMovieEngineVector3.distance(
        AutoMovieEngineVector3.addScaled(rate, acceleration, step),
        { x: (rate.x + 2 * middle.x) / 3, y: 0, z: (rate.z + 2 * middle.z) / 3 },
      );
    }
  }
  return { success: true, value: { times, width: 3, degree: 3, coefficients } };

  function coordinates(values: readonly number[], offset: number): IAutoMovieVector3 {
    const y: number = values[offset + 1]!;
    const z: number = values[offset + 2]!;
    return {
      x: values[offset]!,
      y: tangent.z * y - tangent.y * z,
      z: tangent.y * y + tangent.z * z,
    };
  }
}
