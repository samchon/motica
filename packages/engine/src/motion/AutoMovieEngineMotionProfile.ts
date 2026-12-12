import type {
  IAutoMovieResult,
  IAutoMovieMotionProfile,
  IAutoMovieMotionProfilePendulum,
} from "@automovie/interface";

import { prepareMotionProfile } from "../internal/motion-profile/closed-form/prepareMotionProfile";
import { prepareMotionProfileTransfer } from "../internal/motion-profile/transfer/prepareMotionProfileTransfer";
import { admitKernelResult } from "../internal/validation-shared/admitKernelResult";
import type { IAutoMovieEngineKernelError } from "./IAutoMovieEngineKernelError";

/**
 * One joint's travel as a closed form of film seconds, for any entity: the
 * engine's owner of `IAutoMovieMotionProfile`.
 *
 * `prepare` admits a profile and plans it once; its `at` is a pure function of
 * film seconds, so any sampling rate and any order of reads gives the same
 * values bit for bit. No profile integrates: the minimum-jerk quintic, the
 * trapezoid, the double-S S-curve and the braked run are piecewise polynomials,
 * the closer an exponential, and the pendulum the Jacobi elliptic solution of
 * the rigid pendulum, exact at any amplitude below the inverted balance. Values
 * are in the joint's unit, rates per second and accelerations per second
 * squared.
 */
export namespace AutoMovieEngineMotionProfile {
  /**
   * Admit a profile and plan it.
   *
   * A `trapezoid` or `jerk-limited` move ends when its caps let it arrive, a
   * `braked` run when it stops; a move of no distance ends at its start. A
   * `damped` or `pendulum` profile never settles exactly and ends at infinity.
   * A pendulum's values are degrees about its rest, `pendulum.rest`, at the
   * hung body's small-swing angular frequency `ω = sqrt(m g A / I)`. The plan copies the profile's numbers, so
   * changing the caller's record afterwards changes nothing it returns.
   *
   * @param profile The profile.
   * @returns The plan, sampled at any film second, or a finding when a minimum-jerk window does not end after its start, a
   *   rate, acceleration, jerk, frequency, mass, moment or arm is not positive;
   *   or a pendulum's release is 180 degrees or more from rest, past the single
   *   libration well about the hanging balance.
   */
  export function prepare(
    profile: IAutoMovieMotionProfilePendulum,
  ): IAutoMovieResult<IPendulumPlan, IAutoMovieEngineKernelError<ProfileRefusal>, null>;
  export function prepare(
    profile: IAutoMovieMotionProfile,
  ): IAutoMovieResult<IAutoMovieMotionProfile.IPlan, IAutoMovieEngineKernelError<ProfileRefusal>, null>;
  export function prepare(
    profile: IAutoMovieMotionProfile,
  ): IAutoMovieResult<IAutoMovieMotionProfile.IPlan, IAutoMovieEngineKernelError<ProfileRefusal>, null> {
    return prepareMotionProfile(profile);
  }

  /** A motion profile's authored window, cap or pendulum release can be declined. */
  export type ProfileRefusal = "window" | "parameter" | "libration";

  /** A planned pendulum. */
  export interface IPendulumPlan extends IAutoMovieMotionProfile.IPlan {
    /**
     * Its exact period, seconds, positive, `4 K(m) / ω` with `m = sin^2(θ0 /
     * 2)` (DLMF 22.19.2): `2 π / ω` for an infinitesimal swing, growing without
     * bound as the release nears the inverted balance.
     *
     * @exclusiveMinimum 0
     */
    period: number;
  }

  /** A joint's state at one end of a transfer. */
  export interface ITransferState {
    /** The value, in the joint's unit. */
    value: number;

    /** Its rate, the joint's unit per second. */
    rate: number;

    /** Its acceleration, the joint's unit per second squared. */
    acceleration: number;
  }

  /** One joint taken from a state to another within its limits. */
  export interface ITransferJoint {
    /** The state at the start. */
    from: ITransferState;

    /** The state at the end. */
    to: ITransferState;

    /**
     * The greatest speed, the joint's unit per second, positive.
     *
     * @exclusiveMinimum 0
     */
    rate: number;

    /**
     * The greatest acceleration, that unit per second squared, positive.
     *
     * @exclusiveMinimum 0
     */
    acceleration: number;

    /**
     * The greatest jerk, that unit per second cubed, positive.
     *
     * @exclusiveMinimum 0
     */
    jerk: number;

    /** The least value the joint may pass through; none when absent. */
    minimum?: number;

    /** The greatest value the joint may pass through; none when absent. */
    maximum?: number;
  }

  /** Joints taken together from one set of states to another. */
  export interface ITransfer {
    /** The joints, at least one. */
    joints: readonly ITransferJoint[];

    /** The film second the transfer begins. */
    start: number;

    /** The least duration, seconds; the quickest possible when absent. */
    duration?: number;

    /**
     * `time` ends every joint together, `phase` also keeps the joints on a
     * straight line, and `none` lets each end alone; `time` when absent.
     */
    synchronize?: "time" | "phase" | "none";
  }

  /** A planned transfer. */
  export interface ITransferPlan {
    /** The film second the transfer begins. */
    start: number;

    /** The film second the last joint arrives. */
    end: number;

    /** The film second each joint arrives, in the joints' order. */
    arrivals: readonly number[];

    /** Prepare one joint's state by film second, its end states held outside. */
    at: (joint: number) => (t: number) => IAutoMovieMotionProfile.IState;
  }

  /** Why a transfer is refused. */
  export type TransferRefusal =
    | "joints"
    | "state"
    | "bounds"
    | "duration"
    | "phase";

  /**
   * Takes one or more joints from any state to any other in the least time,
   * within speed, acceleration and jerk limits.
   *
   * Use it for a robot arm, a crane or a stroke that starts or ends moving. For
   * a move from rest to rest in a stated window use a `minimum-jerk` profile
   * with `prepare`. For a path already drawn use
   * `AutoMovieEngineMotionTrajectoryPlanner`.
   *
   * Skill and seed change nothing here.
   *
   * Follows ruckig 14c9814, `src/ruckig/position_third_step1.cpp`,
   * `position_third_step2.cpp` and `include/ruckig/calculator_target.hpp`, MIT.
   * If an endpoint velocity or acceleration rules out an interval of arrival
   * times, synchronization chooses the earliest feasible time after it.
   *
   * @param transfer The joints, start, duration and synchronization.
   * @returns The plan, or a refusal: `joints` (axis `joints`) for none: give
   *   one; `state` (axis `joints[i].from` or `.to`) past its limits: slow it
   *   into `feasible`; `bounds` (axis `joints[i]`) for a move that leaves its
   *   range: widen it; `duration` (axis `duration`) too short: use one in
   *   `feasible`; `phase` (axis `synchronize`) for joints on no straight line:
   *   use `time`.
   */
  export function transfer(
    transfer: ITransfer,
  ): IAutoMovieResult<ITransferPlan, IAutoMovieEngineKernelError<TransferRefusal>, null> {
    return admitKernelResult(prepareMotionProfileTransfer(transfer));
  }
}
