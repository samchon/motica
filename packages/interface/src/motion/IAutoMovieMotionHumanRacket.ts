import type { IAutoMovieRigidTransform } from "../geometry/IAutoMovieRigidTransform";
import type { IAutoMovieVector3 } from "../geometry/IAutoMovieVector3";
import type { AutoMovieMotionHumanRacketPosition } from "./AutoMovieMotionHumanRacketPosition";
import type { AutoMovieMotionHumanRacketStroke } from "./AutoMovieMotionHumanRacketStroke";
import type { IAutoMovieMotionContactFreedom } from "./IAutoMovieMotionContactFreedom";
import type { IAutoMovieMotionFrameTarget } from "./IAutoMovieMotionFrameTarget";
import type { IAutoMovieMotionHumanBase } from "./IAutoMovieMotionHumanBase";
import type { IAutoMovieMotionHumanGymnastics } from "./IAutoMovieMotionHumanGymnastics";
import type { IAutoMovieMotionManner } from "./IAutoMovieMotionManner";

/**
 * Racket-sport strokes and the solo ready position, split step and golf
 * address. A named implement stays in the racket hand through preparation,
 * impact and recovery.
 *
 * - Ready position: both feet step into the authored stance and the racket is
 *   presented at the authored height, supported by the other hand.
 * - Split step: a short hop from the ready width to the authored wider
 *   landing, with the gather and reception set for the body and the stroke.
 * - Golf address: both feet step into the authored stance and the trunk leans
 *   over the club as its two hands meet the authored address. The scene can
 *   supply an excursion between the addressed pose and a waggle pose.
 *
 * The ready and address positions take the contact frames and their timings
 * from `address`. The positions of the hands and feet depend on the performer,
 * sport and implement rather than a universal grip or floor mark.
 */
export namespace IAutoMovieMotionHumanRacket {
  /** Parameters. */
  export interface IParams {
    /** The position or stroke. */
    kind: IAutoMovieMotionHumanRacket.Kind;

    /** The racket or lead hand; the performer's dominant hand when absent. */
    hand?: "left" | "right";

    /**
     * Seconds held at the final address, at least 0; none when absent.
     *
     * @minimum 0
     */
    hold?: number;

    /**
     * The held racket subject during a ready position, split step or stroke.
     * Omit to rehearse without a prop.
     */
    implement?: string;

    /** The setup for `readyPosition` or `golfAddress`. */
    address?: IAddress;

    /** The widened landing and timed keys for `splitStep`. */
    split?: ISplitStep;

    /**
     * The desired centre of the striking face at the stroke, in world metres.
     * Omit for a body-relative rehearsal.
     */
    contactAt?: IAutoMovieVector3;

    /** How it is performed. */
    manner?: IAutoMovieMotionManner;
  }

  /** The measured or authored keys of a ready position, address or batting stance. */
  export type IAddress = IStance & (IRehearsedAddress | IHeldAddress);

  /** The foot placement and balance common to both kinds of address. */
  export interface IStance {
    /** The two sole frames at the final stance. */
    feet: IAutoMovieMotionHumanBase.IFootTargets;

    /** The seconds of the first and second foot placements. */
    step: readonly [number, number];

    /** Seconds to unwind the lean and let the stance feed the next movement. */
    recovery: number;

    /** Forward trunk lean in degrees. Omit for an upright position. */
    lean?: number;
  }

  /** The actor sets both hands at the rehearsed grip frames. */
  export interface IRehearsedAddress {
    /** The rehearsal's hand sites. */
    hands: IHandTargets;

    /** A rehearsal has no implement. */
    tool?: never;
  }

  /** The actor places a held implement and the support hand grips its site. */
  export interface IHeldAddress {
    /** A held implement determines both hand sites. */
    hands?: never;

    /** The implement's pose and supporting hand when held. */
    tool: IToolAddress;
  }

  /** Two hand grip frames for a rehearsal. */
  export interface IHandTargets {
    /** The left grip frame. */
    left: IAutoMovieMotionFrameTarget;

    /** The right grip frame. */
    right: IAutoMovieMotionFrameTarget;
  }

  /** A two-handed setup for a held implement. */
  export interface IToolAddress {
    /** The stable frame in which the prop's poses are given. */
    frame: IAutoMovieMotionFrameTarget;

    /** The prop's complete pose at the settled address. */
    pose: IAutoMovieRigidTransform;

    /** The site the supporting hand takes. */
    support: string;

    /** The motion the supporting grip allows on the site. */
    freedom: IAutoMovieMotionContactFreedom;

    /** Two outward-and-return excursions from the address, when requested. */
    waggle?: IWaggle;
  }

  /** The action's two authored golf address excursions. */
  export interface IWaggle {
    /** The implement pose at each outward extreme. */
    pose: IAutoMovieRigidTransform;

    /** Seconds from address to the extreme, or back from it. */
    seconds: number;
  }

  /** A short two-foot hop from the ready stance onto wider sole targets. */
  export interface ISplitStep {
    /** The authored sole frames of the wider landing. */
    feet: IAutoMovieMotionHumanBase.IFootTargets;

    /** How far and how long the body gathers before the push. */
    dip: IAutoMovieMotionHumanGymnastics.IBeat;

    /** The two-foot push up into flight. */
    takeoff: IAutoMovieMotionHumanGymnastics.IBeat;

    /** The flight time and the body and foot shape at touchdown. */
    flight: IAutoMovieMotionHumanGymnastics.IBeat;

    /** The landing yield to the low ready stance. */
    absorb: IAutoMovieMotionHumanGymnastics.IBeat;

    /** Seconds and pose for the recovery at the new width. */
    settle: IAutoMovieMotionHumanGymnastics.IBeat;
  }

  /** Solo racket and golf positions and court strokes. */
  export type Kind =
    | AutoMovieMotionHumanRacketPosition
    | AutoMovieMotionHumanRacketStroke;
}
