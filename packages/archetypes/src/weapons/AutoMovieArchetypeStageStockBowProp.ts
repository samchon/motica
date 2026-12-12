import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { createStageStockBowPropArchetype } from "../internal/stage-prop-geometry/createStageStockBowPropArchetype";
import { type AutoMovieArchetypeBow } from "./AutoMovieArchetypeBow";

/** Public operations for Auto Movie Archetype Stage Stock Bow Prop. */
export namespace AutoMovieArchetypeStageStockBowProp {
  /**
   * Stock-mounted bow silhouette for screen staging.
   *
   * A digital display model with a stock, visible spanning curve and posed
   * actor contact marks.
   *
   * @param params The scene identity and optional dimensions for the display
   *   silhouette.
   * @param seed Resolves omitted settings.
   * @returns The admitted screen prop or findings about the authored inputs.
   */
  export function create(
    params: AutoMovieArchetypeStageStockBowProp.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeStageStockBowProp.Affordance,
    AutoMovieArchetypeStageStockBowProp.Dimension
  > {
    return createStageStockBowPropArchetype(params, seed);
  }

  /**
   * The dimensions this producer draws or derives, in metres unless the draw
   * records kilograms.
   */
  export type Dimension = "brace" | "depth" | "length" | "mass";

  /**
   * The bows' shared affordance ids, documented on
   * `AutoMovieArchetypeBow.Affordance`, as a crossbow builds them:
   *
   * - `grip`: the stock contact beside the trigger, held by the shooting hand.
   * - `trigger`: the trigger under the stock.
   * - `foreEnd`: the supporting hand's contact under the fore-end.
   * - `butt`: the stock's end, set against the shoulder or cheek.
   * - `rail`: the fixed forward-facing presentation mark along the top.
   * - `stirrup`: the stirrup ahead of the fore-end, where a foot holds the bow
   *   down while it is spanned.
   * - `crank`: the cranequin's crank, which the string follows as it is wound.
   * - `string`, `nock`: the string's nocking point, drawn back along `+Z`, and
   *   the point on it where a bolt's nock sits, riding `string`.
   * - `rest`: where the bolt's shaft lies.
   * - `upperLimb`, `lowerLimb`: the bow halves toward `+X` and `-X`, turning
   *   about the bow's centre as the string is drawn.
   */
  export type Affordance =
    | "butt"
    | "crank"
    | "foreEnd"
    | "grip"
    | "lowerLimb"
    | "nock"
    | "rail"
    | "rest"
    | "stirrup"
    | "string"
    | "trigger"
    | "upperLimb";

  /**
   * The model's scene id and overrides of the bow's length, depth, brace and
   * mass.
   */
  export type IParams = Pick<
    AutoMovieArchetypeBow.IParams,
    "id" | "length" | "depth" | "brace" | "mass"
  >;
}
