import type { AutoMovieHumanoidBone } from "../skeleton/AutoMovieHumanoidBone";
import type { IAutoMovieMotionError } from "../errors/IAutoMovieMotionError";
import type { IAutoMovieResult } from "../errors/IAutoMovieResult";
import type { IAutoMovieMotionHumanAuthoringDrive } from "./IAutoMovieMotionHumanAuthoringDrive";
import type { IAutoMovieMotionHumanAuthoringHold } from "./IAutoMovieMotionHumanAuthoringHold";
import type { IAutoMovieMotionHumanAuthoringLaunch } from "./IAutoMovieMotionHumanAuthoringLaunch";
import type { IAutoMovieMotionHumanAuthoringMount } from "./IAutoMovieMotionHumanAuthoringMount";
import type { IAutoMovieMotionHumanAuthoringTool } from "./IAutoMovieMotionHumanAuthoringTool";
import type { IAutoMovieMotionHumanAuthoringWear } from "./IAutoMovieMotionHumanAuthoringWear";
import type { IAutoMovieMotionHumanLimits } from "./IAutoMovieMotionHumanLimits";
import type { IAutoMovieMotionHumanPhases } from "./IAutoMovieMotionHumanPhases";
import type { IAutoMovieMotionHumanPrepared } from "./IAutoMovieMotionHumanPrepared";
import type { IAutoMovieMotionHumanPreparedPart } from "./IAutoMovieMotionHumanPreparedPart";

/**
 * Contracts for composing prepared human motion.
 */
export namespace IAutoMovieMotionHumanAuthoring {
  /**
   * Joint ranges narrowed over a window of the action, in degrees on each joint's
   * flexion, abduction and twist. Two windows that narrow one joint at once intersect.
   */
  export interface ILimit {
    /** The narrowed joints and their ranges. */
    joints: Readonly<
      Partial<Record<AutoMovieHumanoidBone, IAutoMovieMotionHumanLimits.IJoint>>
    >;

    /** Seconds since the action's start the narrowing begins. */
    start: number;

    /** Seconds since the action's start it ends; at or after `from`. */
    end: number;
  }

  /**
   * One cue to an entity: what is cued and when. The entity's law reads it from its
   * cue track and admits it or refuses an unaided change.
   */
  export interface ICue {
    /** The cued entity. */
    entity: string;

    /** The cue's name in the entity's vocabulary (`legAid`, `whip`, `halt`). */
    name: string;

    /** Seconds since the action's start at which the cue is given. */
    time: number;
  }

  /** What a prepared motion is composed of. */
  export interface IPrepare
    extends Partial<
      Pick<
        IAutoMovieMotionHumanPrepared,
        | "interrupts"
        | "accepts"
        | "family"
        | "overlay"
        | "physical"
        | "physicalWindow"
        | "balance"
        | "balanceWindow"
      >
    > {
    /** The motion's phases. */
    phases: IAutoMovieMotionHumanPhases<string>;

    /** What carries the body, as long as the phases. */
    base: IAutoMovieMotionHumanPreparedPart;

    /** The parts over the base, later ones over earlier ones. */
    parts: readonly IAutoMovieMotionHumanPreparedPart[];

    /** The decisive instant, one of the events; none when absent. */
    decisive?: string;

    /** Channels an overlay may take; the descriptor's when absent. */
    yields?: IAutoMovieMotionHumanPrepared["yields"];
  }

  /** The prepared part or the findings and usable part from its preparation. */
  export type IPartOutcome =
    | IAutoMovieMotionHumanPreparedPart
    | IAutoMovieResult<
        IAutoMovieMotionHumanPreparedPart,
        IAutoMovieMotionError,
        IAutoMovieMotionHumanPreparedPart | null
      >;

  /** Compose prepared parts and the outcomes of commands that form them. */
  export interface IPrepareResult extends Omit<IPrepare, "base" | "parts" | "phases"> {
    /** The realized end, authored events and variation uses of the phase clock. */
    phases: Pick<IPrepare["phases"], "end" | "events" | "uses">;

    /** The part supporting the body. A failure without support leaves no motion. */
    base: IPartOutcome;

    /** Parts in dependency order. A refused part can retain its usable prefix. */
    parts: readonly IPartOutcome[];
  }

  /**
   * A prop a part attaches to the performer or drives, each kind the plan record of
   * the same name with its tag: a hand's hold (`holds`), a worn prop (`wears`), a prop
   * mounted on another (`mounts`), a driven articulation (`drives`), the wielded tool
   * (`wields`), one per act, and a prop set flying (`launches`).
   */
  export type IAttachment =
    | IAutoMovieMotionHumanAuthoringHold
    | IAutoMovieMotionHumanAuthoringWear
    | IAutoMovieMotionHumanAuthoringMount
    | IAutoMovieMotionHumanAuthoringDrive
    | IAutoMovieMotionHumanAuthoringTool
    | IAutoMovieMotionHumanAuthoringLaunch;
}
