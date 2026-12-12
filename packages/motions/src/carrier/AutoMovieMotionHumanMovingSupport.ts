import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanStep,
} from "@automovie/interface";

import { movingSupportRide } from "../internal/moving-support/movingSupportRide";
import { movingSupportSupportTransfer } from "../internal/moving-support/movingSupportSupportTransfer";

/** Actions for a performer borne by a moving prop. */
export namespace AutoMovieMotionHumanMovingSupport {
  /** A quiet standing ride on one level deck. */
  export interface IRide {
    /** Scene subject of the prop already bearing both soles. */
    carrier: string;

    /** Ride duration in seconds, fixed and greater than zero. */
    duration: number;

    /** Stance sway in metres RMS. Omit for the standing command's skill-scaled sway. */
    sway?: number;
  }

  /** Standing transfer with one planned destination per foot. */
  export interface ITransfer extends Pick<
    IAutoMovieMotionHumanStep.IBoard,
    "onto" | "lead" | "hands"
  > {
    /** Seconds from the first lift to the leading foot's landing. */
    approach: number;

    /** Seconds from lead landing to trailing landing. */
    transfer: number;

    /**
     * Positive seconds on the destination before the action ends.
     *
     * @exclusiveMinimum 0
     */
    settle: number;
  }

  /**
   * Step onto or off a moving deck while remaining upright.
   *
   * Stage the landing of each foot in its own support frame. Both feet
   * enter planted. The leading foot lands at `lead`, then the other lands
   * at the decisive `boarded`. The feet keep their destination plants
   * over `settle`. On one shared carrier, a cut to a standing ride opens
   * after the transfer if both hands are free.
   *
   * @param context The entered stance, destinations and phase lengths.
   * @returns The moving-support steps, live plants and optional rail grips,
   *   or findings for disordered landing times, a
   *   nonpositive settle, unsupported entry, unreachable landing or rail grip.
   * @mechanics delegated
   */
  export function supportTransfer(
    context: IAutoMovieMotionHumanActionContext<ITransfer>,
  ): ReturnType<typeof movingSupportSupportTransfer> {
    return movingSupportSupportTransfer(context);
  }

  /**
   * Ride a moving deck while standing on both feet.
   *
   * Enter with both soles already flat on the same deck and both hands free.
   * The stand keeps the feet in the deck's frame and settles the pelvis over them.
   * Stage a single rigid deck with its surface level at entry.
   *
   * `riding` marks entry on the carrier. `rideEnd` marks the authored end,
   * where a continuation under `rideMovingSupport` keeps the stance plant.
   * Skill and seed affect the shared standing sway and leave the cues fixed.
   *
   * @param context The standing occurrence and the carrier's scene subject.
   * @returns The timed stance, both carrier plants and the continuation cut,
   *   or `base` findings on `base` or `carrier` for
   *   an entry without both feet planted on the named prop. `parameter` on
   *   `duration` at zero or below, or on `sway` below zero. `affordance` on
   *   `hands` when a hand enters holding or bearing on something.
   * @see AutoMovieMotionHumanBase.stand
   * @mechanics delegated
   */
  export function ride(
    context: IAutoMovieMotionHumanActionContext<IRide>,
  ): ReturnType<typeof movingSupportRide> {
    return movingSupportRide(context);
  }
}
