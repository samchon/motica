import type {
  IAutoMovieModelPart,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { AutoMovieArchetypeTrajectory } from "../core/AutoMovieArchetypeTrajectory";
import { admitEquineBankArchetype } from "../internal/equine-body-placement/admitEquineBankArchetype";
import { preparePitchEquineBankArchetype } from "../internal/equine-body-placement/preparePitchEquineBankArchetype";
import { prepareShareEquineBankArchetype } from "../internal/equine-body-placement/prepareShareEquineBankArchetype";
import { tailEquineBankArchetype } from "../internal/equine-body-placement/tailEquineBankArchetype";
import type { IQuadrupedRidePoseGoal } from "../internal/quadruped-placement/IQuadrupedRidePoseGoal";
import { prepareGoalEquineBankArchetype } from "../internal/quadruped-placement/prepareGoalEquineBankArchetype";
import { prepareStepEquineBankArchetype } from "../internal/quadruped-placement/prepareStepEquineBankArchetype";
import type { AutoMovieArchetypeQuadruped } from "./AutoMovieArchetypeQuadruped";
import type { AutoMovieArchetypeQuadrupedFooting } from "./AutoMovieArchetypeQuadrupedFooting";
import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";

/**
 * A horse's slide down a steep bank on a supported route: on a face too steep
 * for its loaded hooves to hold, the horse sits back on its haunches, its hind
 * hooves planted under the body and sliding down the face, while its fore
 * hooves keep walking to steer, then rises onto the run-out at the foot.
 *
 * A loaded hoof holds on a face while the slope's tangent stays under the
 * hoof–surface friction coefficient; past it the hooves slide whatever the
 * horse does, which is when a rider asks the horse to sit and slide rather than
 * stumble (the technique's lower bound). The upper bound is an authored limit
 * past which a slide becomes a fall. The trunk pitches nose-up against the face
 * by `SIT`, about the root, and the hind hooves are brought `TUCK` of the hind
 * limb's length forward under the body; held there in the body's frame they
 * travel with it down the face, projected onto the face at every instant.
 */
export namespace AutoMovieArchetypeEquineBank {
  /**
   * The trunk's nose-up pitch against the face while the horse sits, degrees,
   * at most: authored, provisional; a rigid tail that would meet the face
   * bounds it lower (`sit`).
   */
  export const SIT: number = 20;

  /**
   * The clearance the rigid tail keeps over the face while the horse sits,
   * metres: authored, provisional.
   */
  export const CLEAR: number = 0.03;

  /** A rigid tail's lowest end in the neutral model and its radius. */
  export interface ITail {
    /** The lower end of the tail bar's axis, model metres. */
    end: IAutoMovieVector3;
    /** The bar's radius, metres. */
    radius: number;
  }

  /**
   * The share of the hind limb's length the sliding hind hooves come forward
   * under the body: authored, provisional.
   */
  export const TUCK: number = 0.25;

  /**
   * The sliding hind's hock fold beyond neutral while sat, degrees: authored,
   * provisional, the hocks flexed deep under the haunches.
   */
  export const HOCK: number = 40;

  /**
   * How far down the face the horse is before it sits, shares of its hind
   * hooves' distance behind the root: authored, provisional, so the
   * hindquarters and the tail are over the face, not the crest.
   */
  export const REAR: number = 1.5;

  /**
   * How much higher a fore swings while the horse slides, shares of its gait's
   * own lift and fold: authored, provisional, stepping down a steep face.
   */
  export const STEP: number = 1;

  /**
   * The steepest face a slide is admitted on, as rise over run: authored, 45
   * degrees, past which a slide becomes a fall.
   */
  export const STEEPEST: number = 1;

  /** A slide down the steep face a trajectory leg descends. */
  export interface ISlide {
    /** Selects this technique: a slide down a bank. */
    kind: "bank-slide";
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
     * Seconds the horse takes to sit onto its haunches at the top of the face,
     * positive.
     *
     * @exclusiveMinimum 0
     */
    entry: number;
    /**
     * Seconds the horse takes to rise off its haunches at the foot, positive.
     *
     * @exclusiveMinimum 0
     */
    exit: number;
  }

  /** An admitted slide on the film clock. */
  export interface IWindow {
    /** The film second the face begins. */
    from: number;
    /** The film second the face ends. */
    to: number;
    /** Seconds sitting down. */
    entry: number;
    /** Seconds rising. */
    exit: number;
    /** The nose-up pitch sat, degrees. */
    sit: number;
  }

  /**
   * Admit a slide on one trajectory leg.
   *
   * @param archetype The source archetype's identity.
   * @param index The leg's index.
   * @param leg The leg.
   * @param technique The slide.
   * @param legs The trajectory's leg count.
   * @param plan The trajectory plan.
   * @param footing The trajectory's authored footing.
   * @param behind The hind hooves' distance behind the root, metres.
   * @param tail The rigid tail, which bounds how far the horse sits.
   * @returns The window.
   * The failure reports these input findings. For a leg that is not a straight
   *   descent over footing with a run-out at its foot, a face its hooves hold
   *   or one steeper than `STEEPEST`, and overlapping blends.
   */
  export function admit(
    archetype: string,
    index: number,
    leg: AutoMovieArchetypeQuadruped.IRideLeg,
    technique: ISlide,
    legs: number,
    plan: AutoMovieArchetypeTrajectory.IPlan,
    footing: AutoMovieArchetypeQuadrupedFooting.IScene | undefined,
    behind: number,
    tail: ITail,
  ): AutoMovieArchetype.IAdmission<IWindow> {
    return admitEquineBankArchetype(
      archetype,
      index,
      leg,
      technique,
      legs,
      plan,
      footing,
      behind,
      tail,
    );
  }

  /**
   * How far the horse is sat back at a film second, from zero to one.
   *
   * @param windows The admitted slides.
   * @returns The reader of the film second: the share, by minimum jerk through
   *   each entry and exit.
   */
  export function prepareShare(
    windows: readonly IWindow[],
  ): (t: number) => number {
    return prepareShareEquineBankArchetype(windows);
  }

  /**
   * The trunk's pitch the slides add at a film second, degrees, positive
   * nose-down: the active slide's sit by its share.
   *
   * @param windows The admitted slides.
   * @returns The reader of the film second: the pitch, zero outside a slide.
   */
  export function preparePitch(
    windows: readonly IWindow[],
  ): (t: number) => number {
    return preparePitchEquineBankArchetype(windows);
  }

  /**
   * The rigid tail of a neutral model: its bar's lower end and its radius.
   *
   * @param parts The model's parts.
   * @returns The tail.
   * @throws {RangeError} When the model has no tail bar.
   */
  export function tail(parts: readonly IAutoMovieModelPart[]): ITail {
    return tailEquineBankArchetype(parts);
  }

  /**
   * A hind hoof's goal while the horse slides: held `TUCK` forward under the
   * body in its frame, so it travels with the body down the face, laid on the
   * face beneath it, its hock folded `HOCK` beyond neutral.
   *
   * @param windows The admitted slides.
   * @param neutral The hoof's neutral point, model metres.
   * @param attachment The limb's attachment, model metres, whose height over
   *   the hoof is the limb's length.
   * @param footing The trajectory's prepared footing.
   * @returns The reader of the film second, the gait's goal for the hoof and the
   *   body's world placement: the goal, the gait's outside a slide.
   */
  export function prepareGoal(
    windows: readonly IWindow[],
    neutral: IAutoMovieVector3,
    attachment: IAutoMovieVector3,
    footing: AutoMovieArchetypeQuadrupedFooting.IPlan | undefined,
  ): ReturnType<typeof prepareGoalEquineBankArchetype> {
    return prepareGoalEquineBankArchetype(
      windows,
      neutral,
      attachment,
      footing,
    );
  }

  /**
   * A fore hoof's goal while the horse slides: its gait's own step, swung
   * `STEP` higher and folded `STEP` more, stepping down the steep face to
   * steer.
   *
   * @param windows The admitted slides.
   * @returns The reader of the film second and the gait's goal for the hoof: the
   *   goal, the gait's outside a slide.
   */
  export function prepareStep(
    windows: readonly IWindow[],
  ): (t: number, goal: IQuadrupedRidePoseGoal) => IQuadrupedRidePoseGoal {
    return prepareStepEquineBankArchetype(windows);
  }
}
