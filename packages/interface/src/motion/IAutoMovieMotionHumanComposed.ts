import type { IAutoMovieMotionError } from "../errors/IAutoMovieMotionError";
import type { IAutoMovieResult } from "../errors/IAutoMovieResult";
import type { AutoMovieHumanLimb } from "./AutoMovieHumanLimb";
import type { AutoMovieMotionHumanChannel } from "./AutoMovieMotionHumanChannel";
import type { IAutoMovieMotionHumanPosture } from "./IAutoMovieMotionHumanPosture";
import type { IAutoMovieMotionHumanPrepared } from "./IAutoMovieMotionHumanPrepared";
import type { IAutoMovieMotionHumanResolveHumanPosture } from "./IAutoMovieMotionHumanResolveHumanPosture";

/**
 * What a person's film span shows, ready to be read at any second: the action's
 * motion with the person's layers, and the reader of everything laid on it.
 */
export interface IAutoMovieMotionHumanComposed {
  /** The action's motion and the person's layers, on film seconds. */
  motion: IAutoMovieMotionHumanPrepared;

  /**
   * Read what is displayed: the motion under the overlays, the carried holds,
   * the stopped limbs and the transition, clamped, its planted limbs last.
   *
   * @param seconds The film second.
   * @param channels The channels read; all when absent.
   * @param near The fits of a nearby second to continue, if any.
   * @param entering The second the next action laid over this one enters at,
   *   where an overlay that ends hands its channels on; none when absent.
   * @returns The posture, every joint written, with the fits it shows.
   */
  read: (
    seconds: number,
    channels?: readonly AutoMovieMotionHumanChannel[],
    near?: IAutoMovieMotionHumanComposed.INear,
    entering?: number,
  ) => IAutoMovieMotionHumanComposed.IShown;

  /**
   * The earliest second before a given one that shows the given one's pose,
   * where the pose holds still between them; the second itself elsewhere.
   *
   * @param seconds The film second.
   * @returns The film second read in its place.
   */
  representative: (seconds: number) => number;

  /**
   * Read the action's own motion alone, with no overlay, carried hold, stopped
   * limb, transition or clamp laid on it: the posture the action itself asks
   * for.
   *
   * @param seconds The film second.
   * @param channels The channels read; all when absent.
   * @returns The posture, as the action's tracks write it.
   */
  own: (
    seconds: number,
    channels?: readonly AutoMovieMotionHumanChannel[],
  ) => IAutoMovieMotionHumanPosture;

  /**
   * Read the motion under the overlays and the carried holds alone, before the
   * stopped limbs, the transition and the clamp.
   *
   * @param seconds The film second.
   * @param near The fits of a nearby second to continue, if any.
   * @returns The posture, every joint written, with the fits it shows.
   */
  leaf: (
    seconds: number,
    near?: IAutoMovieMotionHumanComposed.INear,
  ) => IAutoMovieMotionHumanComposed.IShown;
}

/** Operation-local contracts supporting IAutoMovieMotionHumanComposed. */
export namespace IAutoMovieMotionHumanComposed {
  /** A displayed posture and the fits it was evaluated with. */
  export interface IShown {
    /** The posture. */
    posture: IAutoMovieMotionHumanPosture;

    /** Its fits. */
    fits: IFits;
  }

  /** The fits of a nearby second, continued to a tolerance. */
  export interface INear {
    /** The fits. */
    fits: IFits;

    /** The swivel tolerance they are continued to, degrees. */
    tolerance: number;

    /**
     * The carried arm placed at its seed in closed form rather than refined
     * from it; none when absent.
     */
    placed?: AutoMovieHumanLimb;
  }

  /** The carried arms' seeds at a second, by the stage that fits them. */
  export interface IAnchors {
    /** The arms carried on the motion itself. */
    carried: IAutoMovieMotionHumanResolveHumanPosture.INear;

    /** Those on the pose with the overlay written over it. */
    over?: IAnchors;

    /** Those on the pose without it. */
    without?: IAnchors;
  }

  /** A read's fits, by the stage that made each. */
  export interface IFits {
    /** The motion's goals, by posture slot. */
    leaf: readonly (Seeds | undefined)[];

    /** The carried arms. */
    carried: Seeds;

    /** The carried hand fits' findings at this film second, when any. */
    admission?: IAutoMovieResult<null, IAutoMovieMotionError>;

    /** The pose with the overlay written over it. */
    over?: IFits | undefined;

    /** The pose without it, where the overlay is fading. */
    without?: IFits | undefined;

    /** The overlays' open contacts. */
    contact?: Seeds | undefined;

    /** The stopped limbs. */
    stop?: Seeds | undefined;

    /** The planted limbs. */
    planted?: Seeds | undefined;
  }

  /** Each limb's fit; null for a limb whose fit has no seed. */
  export type Seeds =
    IAutoMovieMotionHumanResolveHumanPosture.ISeeded["seeds"];
}
