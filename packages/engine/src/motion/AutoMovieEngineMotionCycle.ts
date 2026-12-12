import type {
  IAutoMovieResult,
  IAutoMovieMotionCycle,
} from "@automovie/interface";

import { cycleMetachronal } from "../internal/motion-cycle/cycleMetachronal";
import { cyclePrepareFromDistance } from "../internal/motion-cycle/cyclePrepareFromDistance";
import { cyclePrepareFromTime } from "../internal/motion-cycle/cyclePrepareFromTime";
import { cyclePrepareFromTurns } from "../internal/motion-cycle/cyclePrepareFromTurns";
import { admitKernelResult } from "../internal/validation-shared/admitKernelResult";
import type { IAutoMovieEngineKernelError } from "./IAutoMovieEngineKernelError";

/** Periodic clocks with inverse reads for timing events during preparation. */
export namespace AutoMovieEngineMotionCycle {
  /**
   * Prepare a constant-frequency cycle on the caller's clock.
   *
   * The period is infinite outside [start, end).
   *
   * @returns The prepared clock or the invalid input's range finding.
   */
  export function prepareFromTime(
    props: IAutoMovieMotionCycle.ITime,
  ): ReturnType<typeof cyclePrepareFromTime> {
    return cyclePrepareFromTime(props);
  }

  /**
   * Prepare one turn per stride on the speed profile's clock.
   *
   * Integrate `ds / L(v)` over each affine stride-length interval. The stride
   * model follows Alexander and Jayes (J. Zool. 201:135–152, 1983).
   * The period is infinite at rest and outside the profile.
   * Read `periodAtEnd` to continue a moving profile beyond its end.
   *
   * @returns The prepared inverse clock or the original stride-table finding.
   */
  export function prepareFromDistance(
    props: IAutoMovieMotionCycle.IDistance,
  ): ReturnType<typeof cyclePrepareFromDistance> {
    return cyclePrepareFromDistance(props);
  }

  /**
   * Publish a caller's clock with fractional phase and completed wraps.
   */
  export function prepareFromTurns(
    props: IAutoMovieMotionCycle.ITurns,
  ): IAutoMovieMotionCycle.IPlanned {
    return cyclePrepareFromTurns(props);
  }

  /** Legs stepping in a wave along the body. */
  export interface IMetachronal {
    /** The limb pairs, front to back, at least one. Each effector occurs once. */
    pairs: readonly IMetachronalPair[];

    /**
     * The share of a stride each foot is planted, above 0 and under 1.
     *
     * @exclusiveMinimum 0
     * @exclusiveMaximum 1
     */
    duty: number;

    /**
     * The stride share each pair lands before the one ahead, in [0, 1).
     *
     * @minimum 0
     * @exclusiveMaximum 1
     */
    lag: number;

    /**
     * The stride share the two sides are apart, in [0, 1); 0.5 when absent.
     *
     * @minimum 0
     * @exclusiveMaximum 1
     */
    opposition?: number;
  }

  /** One pair's feet, with at least one side present. */
  export interface IMetachronalPair {
    /** The left foot's effector; none when absent. */
    left?: string;

    /** The right foot's effector; none when absent. */
    right?: string;
  }

  /** Why a wave is refused. */
  export type MetachronalRefusal = "pairs" | "duty" | "lag";

  /**
   * Author a metachronal footfall table from hind pair to front.
   *
   * The nominal hind-left touchdown is at phase 0, even if that foot is
   * absent. Each pair ahead lands one lag later. Each right foot follows its
   * pair's left phase by opposition, modulo one stride. With a duty, lag and
   * opposition of 0.5, three complete pairs form alternating tripods and
   * four form alternating tetrapods.
   *
   * Wave order follows Wilson (Annu. Rev. Entomol. 11:103, 1966). Footfalls
   * follow Cheetah-Software c71c5a138d3e,
   * `user/MIT_Controller/Controllers/convexMPC/Gait.cpp` (`OffsetDurationGait`).
   *
   * @returns One footfall per effector, front first and left before right,
   * or a refusal for an empty list or pair, a repeated effector, or a
   * duty, lag or opposition outside its stated range.
   */
  export function metachronal(
    props: IMetachronal,
  ): IAutoMovieResult<IAutoMovieMotionCycle.IFootfall[], IAutoMovieEngineKernelError<MetachronalRefusal>, null> {
    return admitKernelResult(cycleMetachronal(props));
  }
}
