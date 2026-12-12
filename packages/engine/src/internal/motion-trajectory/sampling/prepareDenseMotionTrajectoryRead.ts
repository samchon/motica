import type {
  IAutoMovieIntegrateMotionTrajectory,
  IAutoMovieQuaternion,
} from "@automovie/interface";

import { prepareMotionTrajectoryPolynomialValue } from "../polynomial/prepareMotionTrajectoryPolynomialValue";
import type { IDenseReader } from "./IDenseReader";
import type { IMotionTrajectoryDenseStep } from "./IMotionTrajectoryDenseStep";
import type { IMotionTrajectoryIntervalResult } from "./IMotionTrajectoryIntervalResult";
import { copyMotionTrajectoryQuaternion } from "./copyMotionTrajectoryQuaternion";
import { prepareDenseMotionTrajectoryQuaternion } from "./prepareDenseMotionTrajectoryQuaternion";
import { prepareMotionTrajectoryInterval } from "./prepareMotionTrajectoryInterval";

/** Read the accepted quartic or paired-quintic DP5(4) extensions. */
export function prepareDenseMotionTrajectoryRead(
  start: number,
  end: number,
  h: number,
  steps: readonly IMotionTrajectoryDenseStep[],
  final: IAutoMovieIntegrateMotionTrajectory.IState,
): IAutoMovieIntegrateMotionTrajectory.ITrajectory {
  const times: number[] = [
    ...steps.map((s: IMotionTrajectoryDenseStep): number => s.time),
    end,
  ];
  const locate: (t: number) => IMotionTrajectoryIntervalResult | undefined =
    prepareMotionTrajectoryInterval(start, end, steps);
  const quaternion: ReturnType<typeof prepareDenseMotionTrajectoryQuaternion> =
    prepareDenseMotionTrajectoryQuaternion(steps, final.q);
  const readers: readonly IDenseReader[] = steps.map(
    (s: IMotionTrajectoryDenseStep): IDenseReader => ({
      x: s.x,
      increments: s.terms.map((term: number[]): ((u: number) => number) =>
        prepareMotionTrajectoryPolynomialValue(
          term[0]!,
          term[1]!,
          term[2]!,
          term[3]!,
          term[4],
        ),
      ),
    }),
  );
  return {
    start,
    end,
    h,
    times,
    knots: times.length,
    orientation: (t: number): IAutoMovieQuaternion | null =>
      copyMotionTrajectoryQuaternion(quaternion(locate(t))),
    at: (t: number): IAutoMovieIntegrateMotionTrajectory.IState => {
      if (t >= end || steps.length === 0)
        return { x: final.x.slice(), q: copyMotionTrajectoryQuaternion(final.q) };
      const located: IMotionTrajectoryIntervalResult = locate(t)!;
      const { index, u }: IMotionTrajectoryIntervalResult = located;
      const { x, increments }: IDenseReader = readers[index]!;
      return {
        x: x.map((v: number, c: number): number => v + increments[c]!(u)),
        q: copyMotionTrajectoryQuaternion(quaternion(located)),
      };
    },
  };
}
