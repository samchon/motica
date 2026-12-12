import type {
  IAutoMovieResult,
  IAutoMovieMotionInterval,
  IAutoMovieVector3,
} from "@automovie/interface";

import { brachiationPrepare } from "../internal/motion-brachiation/brachiationPrepare";
import type { IAutoMovieEngineMotionPlan } from "./IAutoMovieEngineMotionPlan";
import { admitKernelResult } from "../internal/validation-shared/admitKernelResult";
import type { IAutoMovieEngineKernelError } from "./IAutoMovieEngineKernelError";

/** Point-mass travel between overhead holds. */
export namespace AutoMovieEngineMotionBrachiation {
  /** Overhead course and arm length. */
  export interface IProps {
    /** At least two level points in world metres, ordered by a repeated displacement. */
    holds: readonly IAutoMovieVector3[];

    /**
     * Arm length from hold to centre of mass in metres, positive.
     *
     * @exclusiveMinimum 0
     */
    arm: number;

    /** Fly between holds or transfer at rest while bearing continuously. */
    mode: "ricochetal" | "continuous";

    /** Swing endpoint angle from hanging, in degrees, strictly between 0 and 90. */
    angle: number;
  }

  /** A bearing interval, starting at grasp and ending at release. */
  export interface IHold extends IAutoMovieMotionInterval {
    /** Zero-based hold index. The terminal hold has no release. */
    hold: number;
  }

  /** A plan beginning at the first grasp and ending at the last grasp. */
  export interface IPlan extends IAutoMovieEngineMotionPlan {
    /** Half-open bearing intervals in order, with an open-ended terminal hold. */
    holds: readonly IHold[];

    /** Flights on the plan clock from release to grasp. Empty for continuous contact. */
    flights: readonly IFlight[];
  }

  /** A flight's half-open interval on the plan clock. */
  export type IFlight = IAutoMovieMotionInterval;

  /** Why a travel is refused. */
  export type RefusalKind = "holds" | "arm" | "angle" | "mode" | "reach";

  /**
   * Prepare a straight, level course with equally spaced holds.
   *
   * The point mass swings from the negative to the positive endpoint angle
   * at each hold. Ricochetal spacing exceeds `2 * arm * sin(angle)` and the
   * intervening flight is tangent to both swings. Continuous contact requires
   * that spacing within roundoff, below twice the arm length. Each swing then
   * lasts half a pendulum period and transfers at zero speed. Its release and
   * the next grasp share one second, owned by the incoming hold.
   *
   * The first displacement sets the course direction and ricochetal timing.
   * Adjacent displacements may differ by coordinate roundoff within film
   * refinement. Each swing uses its authored hold. World placement must
   * preserve a positive flight gap or keep a continuous transfer within film
   * refinement. Samples use world metres and seconds with identity rotation.
   * Reads outside the plan hold its endpoints at rest.
   *
   * Bertram et al. (1999), doi:10.1242/jeb.202.19.2609, Fig. 1 and Eqs. 1–5.
   *
   * @param props The authored holds, arm length, transfer mode and endpoint angle.
   * @returns The prepared course, or a refusal for the hold geometry, arm length,
   *   angle, continuous spacing (`mode`), or insufficient flight span (`reach`).
   */
  export function prepare(
    props: IProps,
  ): IAutoMovieResult<IPlan, IAutoMovieEngineKernelError<RefusalKind>, null> {
    return admitKernelResult(brachiationPrepare(props));
  }
}
