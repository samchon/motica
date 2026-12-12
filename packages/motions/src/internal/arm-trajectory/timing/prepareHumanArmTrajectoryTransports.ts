import type { IAutoMovieMotionHumanArmGeometry } from "@automovie/interface";

import type { IContext as IHumanArmTrajectoryModelContext } from "../human-arm-trajectory-model/IContext";
import type { ISite as IHumanArmTrajectoryModelSite } from "../human-arm-trajectory-model/ISite";
import type { IHumanArmTrajectoryRetimePath } from "./IHumanArmTrajectoryRetimePath";
import type { IHumanArmTrajectoryTiming } from "./IHumanArmTrajectoryTiming";
import type { IHumanArmTrajectoryTransports } from "./IHumanArmTrajectoryTransports";
import { prepareHumanArmContinuousDuration } from "./prepareHumanArmContinuousDuration";
import { prepareHumanArmTrajectoryTiming } from "./prepareHumanArmTrajectoryTiming";
import { prepareReadHumanArmPaceSlower } from "./prepareReadHumanArmPaceSlower";
import { prepareRetimedHumanArmTrajectory } from "./prepareRetimedHumanArmTrajectory";

/**
 * The trajectory's transports that take part in a failing reading, each retimed
 * on its own path between the two waypoints that pin it in time: the
 * trajectory's first and last waypoints, and every waypoint where an arm holds
 * a site, whose state its instant fixes. Each such transport's least
 * duration is its time-optimal timing at rest at both ends (`prepareTiming`),
 * and where it fits the transport's span, the transport is slowed onto that
 * span (`prepareRetimed`); the held waypoints keep their instants and
 * coordinates.
 * Parameter c: The context at the trajectory's instants.
 * Returns: The reader, at each arm's coordinates at each instant and whether
 * each waypoint takes part in a failing reading, of the trajectory with each
 * fitting transport retimed, and the largest ratio of a failing transport's
 * least duration to its span: at most one when every failing transport fits
 * its span. An infeasible fixed path cannot suggest a duration.
 */
export function prepareHumanArmTrajectoryTransports(
  c: IHumanArmTrajectoryModelContext,
): (
  x: readonly (readonly (readonly number[])[])[],
  failing: readonly boolean[],
) => IHumanArmTrajectoryTransports {
  const pinned: (k: number) => boolean = preparePinned(c);
  const ends: number[] = [0];
  for (let k: number = 1; k < c.n; ++k)
    if (k === c.n - 1 || pinned(k)) ends.push(k);
  const legs: readonly ITransport[] = ends
    .slice(1)
    .map((to: number, i: number): ITransport => {
      const from: number = ends[i]!;
      const path: IHumanArmTrajectoryRetimePath = {
        ...c,
        n: to - from + 1,
        open: false,
        times: c.times.slice(from, to + 1),
        frames: c.frames.map(
          (
            arm: IAutoMovieMotionHumanArmGeometry.IFrame[],
          ): IAutoMovieMotionHumanArmGeometry.IFrame[] =>
            arm.slice(from, to + 1),
        ),
      };
      const span: number = c.times[to]! - c.times[from]!;
      return {
        from,
        to,
        path,
        span,
        timing: prepareHumanArmTrajectoryTiming(path),
        continuousDuration: prepareHumanArmContinuousDuration(path),
        retimed: prepareRetimedHumanArmTrajectory(path, span),
        slower:
          to - from === 1 ? prepareReadHumanArmPaceSlower(path) : undefined,
      };
    });
  return (
    x: readonly (readonly (readonly number[])[])[],
    failing: readonly boolean[],
  ): IHumanArmTrajectoryTransports => {
    const out: number[][][] = x.map(
      (arm: readonly (readonly number[])[]): number[][] =>
        arm.map((q: readonly number[]): number[] => [...q]),
    );
    let ratio: number = 0;
    for (const { from, to, span, timing, continuousDuration, retimed, slower } of legs) {
      let fails: boolean = false;
      for (let k: number = from; k <= to; ++k) if (failing[k]) fails = true;
      if (fails) {
        const own: number[][][] = out.map((arm: number[][]): number[][] =>
          arm.slice(from, to + 1),
        );
        if (to - from === 1) {
          // One interval between pinned waypoints, a hold's step: no path is
          // left to retime. The probes' speed over their pace gives the ratio.
          const needed: number | undefined = slower!(own);
          if (needed === undefined) return { success: false };
          ratio = Math.max(ratio, needed);
          continue;
        }
        const timed: IHumanArmTrajectoryTiming = timing(own);
        if (!timed.success) return { success: false };
        const slowed: number[][][] = retimed(own, timed);
        const least: number = Math.max(timed.timed.times.at(-1)!, continuousDuration(slowed));
        ratio = Math.max(ratio, least / span);
        if (least <= span) {
          out.forEach((arm: number[][], a: number): void => {
          for (let k: number = from + 1; k < to; ++k)
            arm[k] = slowed[a]![k - from]!;
        });
        }
      }
    }
    return { success: true, ratio, x: out };
  };
}

/**
 * Prepare whether a waypoint is pinned to its instant: an arm holds a site
 * there.
 */
function preparePinned(
  c: Pick<IHumanArmTrajectoryModelContext, "sites">,
): (k: number) => boolean {
  return (k: number): boolean =>
    c.sites.some(
      (sites: readonly (IHumanArmTrajectoryModelSite | undefined)[]): boolean => sites[k] !== undefined,
    );
}

/**
 * A transport between two pinned waypoints, with what its timing is prepared
 * by.
 */
interface ITransport {
  from: number;
  to: number;
  path: IHumanArmTrajectoryRetimePath;
  span: number;
  timing: ReturnType<typeof prepareHumanArmTrajectoryTiming>;
  continuousDuration: ReturnType<typeof prepareHumanArmContinuousDuration>;
  retimed: ReturnType<typeof prepareRetimedHumanArmTrajectory>;
  slower: ReturnType<typeof prepareReadHumanArmPaceSlower> | undefined;
}
