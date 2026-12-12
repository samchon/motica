import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { FIELD_GOAL_KINDS } from "../internal/field-and-court/FIELD_GOAL_KINDS";
import { createFieldGoalArchetype } from "../internal/field-and-court/createFieldGoalArchetype";
import { type AutoMovieArchetypeGoal } from "./AutoMovieArchetypeGoal";

/** Public operations for Auto Movie Archetype Field Goal. */
export namespace AutoMovieArchetypeFieldGoal {
  /**
   * A rectangular field, court or ice goal with a scoring opening.
   *
   * Two posts and a crossbar stand in the XY plane. The field faces +Z, and
   * mouth marks the scoring aperture.
   *
   * @param params The optional identifier and dimensions fixed within their
   *   recorded bands.
   * @param seed The seed for free dimensions. The band midpoints apply without
   *   a seed.
   * @returns The admitted model or independent authored input findings.

   */
  export function create(
    params: AutoMovieArchetypeFieldGoal.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeFieldGoal.Affordance,
    AutoMovieArchetypeFieldGoal.Dimension
  > {
    return createFieldGoalArchetype(params, seed);
  }

  /**
   * The dimensions this producer draws or derives, in metres unless the draw
   * records kilograms.
   */
  export type Dimension = "bar" | "height" | "mass" | "width";

  /**
   * The affordance ids:
   *
   * - `crossbar`: the crossbar, a bar gripped in a power grip along its whole
   *   length, the mouth's `width` plus both posts. Its frame sits on the bar's
   *   axis above the mouth's middle, with `+X` along the bar and `+Y` along
   *   `+Z`, the field's side. An ice hockey or lacrosse pipe gives the same
   *   grasp at any turn; a square bar repeats it after half a turn.
   * - `leftPost`, `rightPost`: the posts on `+X` and `-X`, each a bar gripped in
   *   a power grip over its height from the ground to the crossbar's lower
   *   edge. Each frame sits on the post's axis halfway up it, with `+X` up the
   *   post and `+Y` along `+Z`; the hand wraps the post's section (`bar`).
   * - `mouth`: the scoring opening in the goal's plane `Z = 0`, an unrotated
   *   frame at the ground's middle between the posts. The opening is `width`
   *   along `X` and `height` up from the ground.
   */
  export type Affordance = "crossbar" | "leftPost" | "mouth" | "rightPost";

  /** Goals of the same rectangular frame family, in catalogue order. */
  export const KINDS: readonly Kind[] = FIELD_GOAL_KINDS;

  /**
   * The sport whose goal supplies the geometry and bands:
   *
   * - `footballGoal`: a football goal; the default.
   * - `fieldHockeyGoal`: a field hockey goal.
   * - `iceHockeyGoal`: an ice hockey goal, of round pipe.
   * - `lacrosseGoal`: a lacrosse goal, of round pipe.
   * - `handballGoal`: a handball goal.
   */
  export type Kind =
    | "footballGoal"
    | "fieldHockeyGoal"
    | "iceHockeyGoal"
    | "lacrosseGoal"
    | "handballGoal";

  /** The identifier and overrides that apply to this profile. */
  export interface IParams extends Pick<
    AutoMovieArchetypeGoal.IParams,
    "id" | "width" | "height" | "bar" | "mass"
  > {
    /** The sport profile. Omission selects the football goal. */
    kind?: Kind;
  }
}
