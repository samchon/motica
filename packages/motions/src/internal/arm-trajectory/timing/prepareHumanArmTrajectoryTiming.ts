import {
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieMotionHumanArmGeometry,
  IAutoMovieQuaternion,
  IAutoMovieVector3,
} from "@automovie/interface";

import { preparePlaceHumanArm } from "../../arm-placement/preparePlaceHumanArm";
import type {
  IHumanPathParameterizationProblem,
} from "../../path-timing/IHumanPathParameterizationProblem";
import type {
  IHumanPathParameterizationResult,
} from "../../path-timing/IHumanPathParameterizationResult";
import type { IHumanPathParameterizationTimed } from "../../path-timing/IHumanPathParameterizationTimed";
import { parametrizeHumanPath } from "../../path-timing/parametrizeHumanPath";
import { timeHumanPath } from "../../path-timing/timeHumanPath";
import type {
  IHumanMinimumJerkSplineDerivatives,
} from "../../posture-curves/IHumanMinimumJerkSplineDerivatives";
import {
  prepareHumanMinimumJerkSplineDerivatives,
} from "../../posture-curves/prepareHumanMinimumJerkSplineDerivatives";
import { HUMAN_ARM_COORDINATE_ACCELERATIONS } from "./HUMAN_ARM_COORDINATE_ACCELERATIONS";
import { HUMAN_ARM_COORDINATE_RATES } from "./HUMAN_ARM_COORDINATE_RATES";
import { HUMAN_ARM_TRAJECTORY_SPEED } from "./HUMAN_ARM_TRAJECTORY_SPEED";
import type { IHumanArmTrajectoryKnotRates } from "./IHumanArmTrajectoryKnotRates";
import type { IHumanArmTrajectoryRetimePath } from "./IHumanArmTrajectoryRetimePath";
import type { IHumanArmTrajectoryTiming } from "./IHumanArmTrajectoryTiming";
import { prepareBoundedHumanArmKnotRates } from "./prepareBoundedHumanArmKnotRates";

/*
 * A laid trajectory's time-optimal timing along its own path, and the trajectory
 * retimed on it: TOPP-RA (`parametrizeHumanPath`, Pham and Pham 2018) on
 * the bounded quintic the trajectory plays, in a dimensionless path parameter.
 * The joints
 * stay within their velocity and acceleration limits, and each probe against
 * its base within the law's own pace (`HumanArmTrajectoryModel.IContext.speed`). The path's
 * derivatives at the geometric stations come from the same bounded quintic
 * (`prepareBoundedHumanArmKnotRates`). The paper's premise is a
 * fixed path: a retimed trajectory is read again in full, so whatever moves around
 * it in time is read at the new instants.
 *
 * A held site moves with the clock, so a hold's waypoints are pinned to their
 * instants and only the transports between them are retimed
 * (`prepareTransports`): each transport is laid rest to rest on the minimum-jerk law
 * (`HumanArmTrajectoryLay`), so it is one TOPP-RA problem at rest at both ends
 * over its own span: TOPP-RA from a path velocity of zero to zero
 * (`parametrizeHumanPath`'s `start` and `end`, ported from
 * hungpham2511/toppra 8a2a925, MIT, cpp/src/toppra/algorithm/toppra.cpp).
 */

/**
 * Prepare the time-optimal timing of a path, at rest at both ends.
 *
 * @param c The context at the trajectory's instants.
 * @returns The reader of the parameterisation and its time map, at each
 *   arm's coordinates at each instant; the map's last time is the least
 *   duration that keeps every limit.
 */
export function prepareHumanArmTrajectoryTiming(
  c: IHumanArmTrajectoryRetimePath,
): (x: readonly (readonly (readonly number[])[])[]) => IHumanArmTrajectoryTiming {
  const clock: readonly number[] = c.times;
  const firstSecond: number = clock[0]!;
  const span: number = clock.at(-1)! - firstSecond;
  const s: readonly number[] = clock.map((t: number): number => (t - firstSecond) / span);
  const bounded: ReturnType<typeof prepareBoundedHumanArmKnotRates> =
    prepareBoundedHumanArmKnotRates(c);
  const bases: readonly (readonly IBase[])[] = c.setups.map(
    (
      setup: IAutoMovieMotionHumanArmGeometry.ISetup,
      a: number,
    ): readonly IBase[] => {
      const place: ReturnType<typeof preparePlaceHumanArm> =
        preparePlaceHumanArm(setup, false);
      return s.map((_t: number, k: number): IBase => {
        const frame: IAutoMovieMotionHumanArmGeometry.IFrame =
          c.frames[a]![k]!;
        return {
          frame,
          turn: AutoMovieEngineQuaternion.inverse(frame.parent.rotation),
          place: place(frame),
        };
      });
    },
  );
  const speeds: readonly number[] = clock.map((t: number): number => c.speed(t));
  const highest: readonly number[] = c.setups.flatMap(
    () => HUMAN_ARM_COORDINATE_RATES,
  );
  const hardest: readonly number[] = c.setups.flatMap(
    () => HUMAN_ARM_COORDINATE_ACCELERATIONS,
  );
  const ranges: Pick<IVelocity, "lower" | "upper"> = {
    lower: s.map((): number[] => highest.map((v: number): number => -v)),
    upper: s.map((): number[] => [...highest]),
  };
  const paces: Pick<IVelocity, "lower" | "upper"> = {
    lower: speeds.map((speed: number): number[] =>
      c.setups.flatMap(() =>
        HUMAN_ARM_TRAJECTORY_SPEED.map((): number => -speed),
      ),
    ),
    upper: speeds.map((speed: number): number[] =>
      c.setups.flatMap(() =>
        HUMAN_ARM_TRAJECTORY_SPEED.map((): number => speed),
      ),
    ),
  };
  const accelerations: IHumanPathParameterizationProblem["accelerations"] = [
    {
      lower: hardest.map((v: number): number => -v),
      upper: [...hardest],
    },
  ];
  const derivatives = prepareHumanMinimumJerkSplineDerivatives(s);
  return (x: readonly (readonly (readonly number[])[])[]): IHumanArmTrajectoryTiming => {
    const rates: IHumanArmTrajectoryKnotRates = bounded(x);
    const first: number[][] = s.map((_, k: number): number[] =>
      rates.velocities.flatMap((arm: number[][]): number[] => arm[k]!.map((rate) => rate * span)),
    );
    const square: number = span * span;
    const second: number[][] = s.map((_, k: number): number[] =>
      rates.accelerations.flatMap((arm: number[][]): number[] => arm[k]!.map((rate) => rate * square)),
    );

  // Each speed-bounded probe's place against its base at each instant, and
  // that place's path derivative.
    const probes: number[][] = s.map((): number[] => []);
    x.forEach((arm: readonly (readonly number[])[], a: number): void => {
      const local: number[][][] = HUMAN_ARM_TRAJECTORY_SPEED.map(
        (): number[][] => [],
      );
      s.forEach((_: number, k: number): void => {
        const { frame, turn, place }: IBase = bases[a]![k]!;
        const placed: IAutoMovieMotionHumanArmGeometry.IPlaced = place(arm[k]!);
        HUMAN_ARM_TRAJECTORY_SPEED.forEach((p: number, i: number): void => {
          const at: IAutoMovieVector3 = AutoMovieEngineQuaternion.rotateVector(
            turn,
            AutoMovieEngineVector3.subtract(
              placed.probes[p]![0],
              frame.parent.position,
            ),
          );
          local[i]!.push([at.x, at.y, at.z]);
        });
      });
      for (const trajectory of local) {
        const rate: readonly IHumanMinimumJerkSplineDerivatives[] = derivatives(
          trajectory,
        );
        s.forEach((_: number, k: number): void => {
          probes[k]!.push(Math.hypot(...rate[k]!.velocity));
        });
      }
    });

    const parametrization: IHumanPathParameterizationResult = parametrizeHumanPath(
      {
        path: {
          gridpoints: s,
          first,
          second,
        },
        velocities: [
          { first, ...ranges },
          { first: probes, ...paces },
        ],
        accelerations,
        start: 0,
        end: 0,
      },
    );
    if (parametrization.status !== "ok")
      return { success: false, type: parametrization.status };
    const timed: IHumanPathParameterizationTimed | undefined =
      timeHumanPath(s, parametrization.parametrization);
    return timed === undefined
      ? { success: false, type: "untraversable" }
      : { success: true, timed, parameter: s };
  };
}

/**
 * An arm's base at an instant: its frame and the turn into it.
 */
interface IBase {
  frame: IAutoMovieMotionHumanArmGeometry.IFrame;
  turn: IAutoMovieQuaternion;
  place: ReturnType<ReturnType<typeof preparePlaceHumanArm>>;
}

type IVelocity = IHumanPathParameterizationProblem["velocities"][number];
