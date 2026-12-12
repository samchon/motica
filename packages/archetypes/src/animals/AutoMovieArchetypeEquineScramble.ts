import type {
  IAutoMovieTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { AutoMovieArchetypeTrajectory } from "../core/AutoMovieArchetypeTrajectory";
import { admitEquineScrambleArchetype } from "../internal/equine-body-placement/admitEquineScrambleArchetype";
import { prepareGoalEquineScrambleArchetype } from "../internal/quadruped-placement/prepareGoalEquineScrambleArchetype";
import type { AutoMovieArchetypeQuadruped } from "./AutoMovieArchetypeQuadruped";
import type { AutoMovieArchetypeQuadrupedFooting } from "./AutoMovieArchetypeQuadrupedFooting";
import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";

/**
 * A horse's scramble up a steep bank on a supported route: on a face too steep
 * for its loaded hooves to walk, it climbs in bounds, both fores reaching up
 * the face together while the hinds push, then both hinds landing under the
 * body while the fores push, over the top edge onto the run-out.
 *
 * Each bound covers `bound` metres of the leg's trajectory distance. The fores
 * swing through the first half of a bound's time and stand through the second;
 * the hinds stand through the first half and swing through the second, so each
 * pair lands as the other leaves. Every foothold is the hoof's neutral point
 * under the trajectory's placement at its landing, laid on the authored footing,
 * and is held fixed in the world while it stands; a swing travels between its
 * two footholds, raised by `REACH` (fores) or `PUSH` (hinds) of the limb's
 * length clear of the face. A face whose hooves would hold walks; one steeper
 * than `AutoMovieArchetypeEquineBank.STEEPEST` is a fall; a bound that climbs
 * more than `CLIMB` of the fore limb's length is beyond its reach.
 */
export namespace AutoMovieArchetypeEquineScramble {
  /**
   * A fore swing's clearance of the face, shares of the fore limb's length:
   * authored, provisional, a reaching bound.
   */
  export const REACH: number = 0.3;

  /**
   * A hind swing's clearance of the face, shares of the hind limb's length:
   * authored, provisional.
   */
  export const PUSH: number = 0.15;

  /**
   * The most a bound may climb, shares of the fore limb's length: authored,
   * provisional, the fore's reach.
   */
  export const CLIMB: number = 0.5;

  /**
   * A swinging limb's extra carpus or hock fold at mid-swing, degrees:
   * authored, provisional.
   */
  export const FOLD: number = 40;

  /** A scramble up the steep face a trajectory leg climbs. */
  export interface IScramble {
    /** Selects this technique: a scramble up a bank. */
    kind: "bank-scramble";
    /**
     * The static friction coefficient between a loaded hoof and the face,
     * dimensionless, nonnegative.
     *
     * @minimum 0
     */
    friction: number;
    /** Where the friction comes from: a citation, or "authored". */
    source: string;
    /**
     * Trajectory metres one bound covers, positive.
     *
     * @exclusiveMinimum 0
     */
    bound: number;
    /**
     * Seconds the gait blends into the first bound, positive.
     *
     * @exclusiveMinimum 0
     */
    entry: number;
    /**
     * Seconds the last bound blends back into the gait on the run-out,
     * positive.
     *
     * @exclusiveMinimum 0
     */
    exit: number;
  }

  /** An admitted scramble on the film clock. */
  export interface IWindow {
    /** The film second the face begins. */
    from: number;
    /** The film second the face ends. */
    to: number;
    /** Seconds blending in. */
    entry: number;
    /** Seconds blending out. */
    exit: number;
    /** The film seconds bounding each bound, `from` first and `to` last. */
    bounds: readonly number[];
    /** The trajectory's body placement at a film second. */
    place: (t: number) => IAutoMovieTransform;
  }

  /**
   * Admit a scramble on one trajectory leg.
   *
   * @param archetype The source archetype's identity.
   * @param index The leg's index.
   * @param leg The leg.
   * @param technique The scramble.
   * @param legs The trajectory's leg count.
   * @param plan The trajectory plan.
   * @param footing The trajectory's authored footing.
   * @param reach The fore limb's length, metres.
   * @returns The window.
   * The failure reports these input findings. For a leg that is not a straight climb
   *   over footing with a run-out at its top, a face its hooves hold or one
   *   steeper than `AutoMovieArchetypeEquineBank.STEEPEST`, a bound climbing
   *   beyond `CLIMB` of the fore's reach, and overlapping blends.
   */
  export function admit(
    archetype: string,
    index: number,
    leg: AutoMovieArchetypeQuadruped.IRideLeg,
    technique: IScramble,
    legs: number,
    plan: AutoMovieArchetypeTrajectory.IPlan,
    footing: AutoMovieArchetypeQuadrupedFooting.IScene | undefined,
    reach: number,
  ): AutoMovieArchetype.IAdmission<IWindow> {
    return admitEquineScrambleArchetype(
      archetype,
      index,
      leg,
      technique,
      legs,
      plan,
      footing,
      reach,
    );
  }

  /**
   * A hoof's goal while the horse scrambles: standing on its world foothold, or
   * swinging between two, raised clear of the face.
   *
   * @param windows The admitted scrambles.
   * @param fore Whether the hoof is a fore.
   * @param neutral The hoof's neutral point, model metres.
   * @param attachment The limb's attachment, model metres, whose height over
   *   the hoof is the limb's length.
   * @param footing The trajectory's prepared footing.
   * @returns The reader of the film second, the gait's goal for the hoof and the
   *   body's world placement: the goal, the gait's outside a scramble.
   */
  export function prepareGoal(
    windows: readonly IWindow[],
    fore: boolean,
    neutral: IAutoMovieVector3,
    attachment: IAutoMovieVector3,
    footing: AutoMovieArchetypeQuadrupedFooting.IPlan | undefined,
    fixedFooting: boolean | undefined = undefined,
  ): ReturnType<typeof prepareGoalEquineScrambleArchetype> {
    return prepareGoalEquineScrambleArchetype(
      windows,
      fore,
      neutral,
      attachment,
      footing,
      fixedFooting,
    );
  }
}
