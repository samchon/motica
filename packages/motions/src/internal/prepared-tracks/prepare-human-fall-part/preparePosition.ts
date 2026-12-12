import {
  AutoMovieEngineFilmTolerance,
  AutoMovieEngineKeyframeSearch,
  AutoMovieEngineMotionKeyCurve,
} from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanPreparedCurve,
  IAutoMovieVector3,
  IAutoMovieResult,
} from "@automovie/interface";

import type { IHumanFallPath as IPrepareHumanFallHumanFallPath } from "../../human-reaction/fall/prepare-human-fall/IHumanFallPath";
import { placeHumanFittedKeys } from "../placeHumanFittedKeys";
import type { IFallKey } from "./IFallKey";
import { AXES } from "./AXES";
import type { ILift } from "./ILift";
import { ZERO_LIFT } from "./ZERO_LIFT";

/** Fit cubic Hermite position spans to the physical path and the keyed lift. */
export function preparePosition(
  path: IPrepareHumanFallHumanFallPath,
  start: number,
  end: number,
  required: readonly number[],
  lift: AutoMovieEngineMotionKeyCurve.IPrepared | undefined,
): IAutoMovieResult<IAutoMovieMotionHumanPreparedCurve, IAutoMovieMotionError, IAutoMovieMotionHumanPreparedCurve | null> {
  let coefficients: number[] = [];
  const placed: ReturnType<typeof placeHumanFittedKeys<IFallKey>> = placeHumanFittedKeys<IFallKey>({
    type: "direct",
    fit: (time: number): IFallKey => ({ state: state(time), lift: liftAt(time) }),
    times: required,
    error: (fitted: readonly IFallKey[], keys: readonly number[]): ((t: number) => number) => {
      coefficients = [];
      for (let i: number = 0; i + 1 < keys.length; ++i) {
        const a: number = keys[i]!;
        const b: number = keys[i + 1]!;
        const { state: sa, lift: la }: IFallKey = fitted[i]!;
        const { state: sb, lift: lb }: IFallKey = fitted[i + 1]!;
        const h: number = b - a;
        for (const axis of AXES) {
          const u: number = sa.position[axis] + (axis === "y" ? la.value : 0);
          const v: number = sb.position[axis] + (axis === "y" ? lb.value : 0);
          const ru: number = sa.velocity[axis] + (axis === "y" ? la.outgoing : 0);
          const rv: number = sb.velocity[axis] + (axis === "y" ? lb.incoming : 0);
          const slope: number = (v - u) / h;
          // Power-basis form of the glTF CUBICSPLINE Hermite segment in seconds.
          coefficients.push(u, ru, (3 * slope - 2 * ru - rv) / h, (ru + rv - 2 * slope) / (h * h));
        }
      }
      const segmentAt: (t: number) => number = AutoMovieEngineKeyframeSearch.prepareSegment(keys.length, (i: number): number => keys[i]!, "next");
      return (t: number): number => {
        const segment: number = segmentAt(t);
        const dt: number = t - keys[segment]!;
        const index: number = segment * 12;
        const want: IAutoMovieVector3 = state(t).position;
        const dy: number = evaluate(index + 4, dt) - (want.y + (lift?.at(t) ?? 0));
        return Math.hypot(evaluate(index, dt) - want.x, dy, evaluate(index + 8, dt) - want.z) / AutoMovieEngineFilmTolerance.REFINEMENT;
      };
    },
  });
  if (!placed.success && placed.value === null) return { ...placed, value: null };
  return { ...placed, value: { times: placed.value!.times, width: 3, degree: 3, coefficients } };

  function state(time: number): ReturnType<IPrepareHumanFallHumanFallPath["at"]> {
    return path.at(time === end ? path.measure.land : time - start);
  }

  function liftAt(time: number): ILift {
    if (lift === undefined) return ZERO_LIFT;
    const sample: AutoMovieEngineMotionKeyCurve.ISample<number, number> = lift.sample(
      time,
    );
    return {
      value: sample.value,
      outgoing: sample.rate,
      incoming: lift.rateBefore(time),
    };
  }

  function evaluate(i: number, dt: number): number {
    return coefficients[i]! + dt * (coefficients[i + 1]! + dt * (coefficients[i + 2]! + dt * coefficients[i + 3]!));
  }
}
