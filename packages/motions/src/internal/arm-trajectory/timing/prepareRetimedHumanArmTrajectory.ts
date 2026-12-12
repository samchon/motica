import { AutoMovieEngineKeyframeSearch } from "@automovie/engine";

import type { IHumanArmTrajectoryKnotPosition } from "./IHumanArmTrajectoryKnotPosition";
import type { IHumanArmTrajectoryKnotRates } from "./IHumanArmTrajectoryKnotRates";
import type { IHumanArmTrajectoryRetimePath } from "./IHumanArmTrajectoryRetimePath";
import type { IHumanArmTrajectoryTimed } from "./IHumanArmTrajectoryTimed";
import { prepareBoundedHumanArmKnotRates } from "./prepareBoundedHumanArmKnotRates";
import { prepareHumanArmKnotPositions } from "./prepareHumanArmKnotPositions";

/**
 * Prepare a trajectory retimed onto its candidate span.
 *
 * The time map slows uniformly to the span (Hollerbach 1984: every rate
 * divides by the span's ratio to the least), read at
 * the context's instants on the path (`ConstAccel::evalParams`).
 *
 * @param c The context at the trajectory's instants.
 * @param span The span to fill, seconds.
 * @returns The reader of each arm's coordinates at each of the context's
 *   instants, at each arm's coordinates at each instant and the trajectory's
 *   time map (`prepareTiming`).
 */
export function prepareRetimedHumanArmTrajectory(
  c: IHumanArmTrajectoryRetimePath,
  span: number,
): (
  x: readonly (readonly (readonly number[])[])[],
  timing: IHumanArmTrajectoryTimed,
) => number[][][] {
  const s: readonly number[] = c.times;
  const bounded: ReturnType<typeof prepareBoundedHumanArmKnotRates> =
    prepareBoundedHumanArmKnotRates(c);
  const curves: ReturnType<typeof prepareHumanArmKnotPositions> =
    prepareHumanArmKnotPositions(s);
  return (
    x: readonly (readonly (readonly number[])[])[],
    { timed, parameter }: IHumanArmTrajectoryTimed,
  ): number[][][] => {
    const least: number = timed.times[timed.times.length - 1]!;
    const ratio: number = least / span;
  // The times every arm will sample, after the scale t' = (t - s0) · ratio.
    const segment: (t: number) => number =
    AutoMovieEngineKeyframeSearch.prepareSegment(
      timed.times.length,
      (index: number): number => timed.times[index]!,
      "next",
    );
    const at: number[] = s.map((t: number): number => {
    const tau: number = (t - s[0]!) * ratio;
    const interval: number = segment(tau);
    const dt: number = tau - timed.times[interval]!;
    return (
      s[0]! + span * (
        parameter[interval]! +
        dt * timed.velocities[interval]! +
        0.5 * dt * dt * timed.accelerations[interval]!
      )
    );
  });
    const rates: IHumanArmTrajectoryKnotRates = bounded(x);
    return x.map(
    (arm: readonly (readonly number[])[], a: number): number[][] => {
      const positions: (t: number) => IHumanArmTrajectoryKnotPosition =
        curves(arm, rates.velocities[a]!, rates.accelerations[a]!);
      return at.map((t: number): number[] => positions(t).coordinates);
    },
  );
  };
}
