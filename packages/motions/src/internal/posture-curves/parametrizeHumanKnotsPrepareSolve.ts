import type { IHumanPathParameterizationAcceleration } from "../path-timing/IHumanPathParameterizationAcceleration";
import type { IHumanPathParameterizationResult } from "../path-timing/IHumanPathParameterizationResult";
import type { IHumanPathParameterizationTimed } from "../path-timing/IHumanPathParameterizationTimed";
import { parametrizeHumanPath } from "../path-timing/parametrizeHumanPath";
import { timeHumanPath } from "../path-timing/timeHumanPath";
import type { IHumanKnotTimingLimit } from "./IHumanKnotTimingLimit";
import type { IHumanKnotTimingProblem } from "./IHumanKnotTimingProblem";
import { parametrizeHumanKnotsTighter as tighter } from "./parametrizeHumanKnotsTighter";
import type { IHumanQuinticSegmentState } from "./quintic/IHumanQuinticSegmentState";

/**
 * The constraints at every gridpoint and the TOPP-RA solve over them: each
 * gridpoint's limits its interval's, and at a knot the tighter of its two
 * intervals' and its own.
 */
export function parametrizeHumanKnotsPrepareSolve(
  problem: IHumanKnotTimingProblem,
  stations: readonly number[],
  curve: (s: number) => IHumanQuinticSegmentState,
): (gridpoints: readonly number[]) => IHumanPathParameterizationTimed {
  const { positions, segments }: IHumanKnotTimingProblem = problem;
  const knots: IHumanKnotTimingLimit[] = stations.map(
    (_: number, station: number): IHumanKnotTimingLimit => {
      const limit: IHumanKnotTimingLimit = tighter(
        segments[Math.max(0, station - 1)]!,
        segments[Math.min(segments.length - 1, station)]!,
      );
      const own: IHumanKnotTimingLimit | null | undefined =
        problem.knots?.[station];
      return own !== undefined && own !== null ? tighter(limit, own) : limit;
    },
  );
  const unit: number[] = positions[0]!.map((): number => 1);
  const accelerations: IHumanPathParameterizationAcceleration[] = [
    { lower: unit.map((v: number): number => -v), upper: unit },
  ];
  return (gridpoints: readonly number[]): IHumanPathParameterizationTimed => {
    const first: number[][] = [];
    const second: number[][] = [];
    const scaledFirst: number[][] = [];
    const scaledSecond: number[][] = [];
    const lower: number[][] = [];
    const upper: number[][] = [];
    let station: number = 0;
    for (const s of gridpoints) {
      const limit: IHumanKnotTimingLimit =
        station < stations.length && s === stations[station]
          ? knots[station++]!
          : segments[station - 1]!;
      const at: IHumanQuinticSegmentState = curve(s);
      first.push(at.velocity);
      second.push(at.acceleration);
      scaledFirst.push(
        at.velocity.map((v: number): number => v / limit.acceleration),
      );
      scaledSecond.push(
        at.acceleration.map((v: number): number => v / limit.acceleration),
      );
      lower.push(at.velocity.map((): number => -limit.velocity));
      upper.push(at.velocity.map((): number => limit.velocity));
    }
    const solved: IHumanPathParameterizationResult = parametrizeHumanPath({
      path: { gridpoints, first: scaledFirst, second: scaledSecond },
      velocities: [{ first, lower, upper }],
      accelerations,
      start: 0,
      end: 0,
    });
    if (solved.status !== "ok")
      throw new Error(`TOPP-RA failed in its ${solved.status} pass`);
    const timed: IHumanPathParameterizationTimed | undefined =
      timeHumanPath(gridpoints, solved.parametrization);
    if (timed === undefined)
      throw new Error("TOPP-RA cannot traverse an interval of the planned path");
    return timed;
  };
}
