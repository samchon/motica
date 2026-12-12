import type { AutoMovieHumanSide } from "../human/AutoMovieHumanSide";
import type { IAutoMovieMotionHumanBearing } from "./IAutoMovieMotionHumanBearing";
import type { IAutoMovieMotionHumanCarried } from "./IAutoMovieMotionHumanCarried";

/**
 * The two-body compositions: carries with their lift and set-down, a supported
 * walk, and throws and takedowns, each a mutual record over shipped laws, with
 * no law per hold.
 *
 * - **carry**: the bearer performs `bearing` with the borne person named, the
 *   borne person `borne` on the bearer, so the pair is one coupled meeting: a
 *   fireman's carry (`overShoulder`), a piggyback, a cradle, a supported walk
 *   (`supported`), a drag, each with the lift into it and the set-down out of
 *   it as the borne body's support sequence.
 * - **throw**: the thrower takes a collar-and-sleeve grip and enters under the
 *   thrown body, its fulcrum lowered to the height of the thrown body's front
 *   (`clinch` with `under`, tsukuri), and the thrown person answers the pull
 *   through it (`perturb`) with the author's outcome, turning over the throw's
 *   fulcrum on the thrower when thrown. The pull itself is the performance's
 *   force input (`IAutoMovieMotionHumanPerformance.IInput.forces`, sized by
 *   `AutoMovieMotionHumanForce.breaking` or `pull`), since a force starts no
 *   action.
 *
 * The fulcrum of each throw is the thrower's region the thrown body turns over
 * in the throw's common description: seoi-nage over the upper back and
 * shoulder, o-goshi over the hip at the lower back, o-soto-gari backward over
 * the reaping thigh, the single-leg takedown over the shoulder driven into the
 * hip.
 *
 * - **carry** also gives the dance's waist lift and overhead lift (`waistLift`,
 *   `overheadLift`: the lifted body coupled to the lifter, the overhead one
 *   held an arm's length above the shoulders).
 * - **supportWalk**: one person walked between two helpers, the helped person
 *   performing `supportedWalk` on their own feet and each helper
 *   `supportingWalk` beside them, the hands holding the partner's regions as
 *   both walk (US Army MD0001, one-man supporting carry, taken by a helper on
 *   either side).
 * - **helpUp**: helping someone up from the floor, both performing `support`, the
 *   helped hand gripping the helper's palm until the feet bear alone.
 *
 * Arm wrestling is an arm wrestle with the author's winner; the
 * loser's trunk turn the winner's torque gives is not planned. A tug of war has
 * no law.
 */
export namespace IAutoMovieMotionHumanCoupled {
  /** The shared parameters of a carry. */
  export interface ICarry {
    /** The carry; `piggyback` when absent. */
    carry?: IAutoMovieMotionHumanCarried.Carry;

    /**
     * Seconds carried; 2 s when absent (provisional: no
     * study of a carry's length). It is the whole span of the pair's coupled
     * meeting, lift and set-down included.
     */
    hold?: number;

    /**
     * Seconds of the lift into the carry, within `hold`. Omit it or use zero to
     * start in the carried posture.
     */
    lift?: number;

    /** Seconds of the set-down within `hold`. Omit it to end in the carry. */
    setDown?: number;

    /**
     * How the set-down ends: on the feet, or laid on the floor for an assisted
     * lowering; on the feet when absent.
     */
    down?: IAutoMovieMotionHumanBearing.ICoupleDown;

    /** Kilograms the borne person carries besides their body; none when absent. */
    mass?: number;
  }

  /** The shared parameters of helping someone up from the floor. */
  export interface IHelpUp {
    /**
     * The hand both hold by, the helper's and the helped's alike, as a
     * handshake takes them; `right` when absent.
     */
    hand?: "left" | "right";
  }

  /** The shared parameters of a walk between two helpers. */
  export interface ISupportWalk {
    /**
     * Seconds of walking at the shared pace, which set how far the three walk;
     * the walk's own start and stop add their steps. 2 when absent
     * (provisional).
     */
    duration?: number;
  }

  /**
   * The helped person's part of a supported walk (`supportedWalk`): each arm
   * drawn over its helper's shoulders, its wrist on that helper's far side of
   * the neck, then a walk on the person's own feet.
   */
  export interface ISupportedWalk extends ISupportWalk {
    /** The helper on the person's left, over whose shoulders the left arm lies. */
    helper: string;

    /** The second helper, on the right, over whose shoulders the right arm lies. */
    second: string;
  }

  /**
   * A helper's part of a supported walk (`supportingWalk`): the far hand grips
   * the wrist drawn over its shoulders, the near arm goes about the helped
   * person's waist with its palm on their back on this helper's side, and the
   * helper walks beside them.
   */
  export interface ISupportingWalk extends ISupportWalk {
    /** The helped person. */
    of: string;

    /** The other helper, on the helped person's other side. */
    beside: string;

    /** The helped person's side this helper walks on. */
    side: AutoMovieHumanSide;
  }

  /** A throw or a takedown by its common name. */
  export type Throw = "seoiNage" | "oGoshi" | "oSotoGari" | "singleLeg";

  /** The shared parameters of a throw. */
  export interface IThrow {
    /** The throw; `seoiNage` when absent. */
    kind?: IAutoMovieMotionHumanCoupled.Throw;

    /** The author's outcome: thrown, resisted or yielded; `thrown` when absent. */
    outcome?: "thrown" | "resist" | "yield";

    /** Seconds the thrower holds the grip; the clinch's own when absent. */
    hold?: number;
  }
}
